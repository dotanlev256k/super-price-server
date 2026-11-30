// server.js - מותאם ל-index v6.5 - לא לגעת ב-index
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 10000;

function loadProducts() {
  try {
    const p = path.join(__dirname, 'products.json');
    if (!fs.existsSync(p)) return [];
    const data = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return Array.isArray(data) ? data : (data.products || data.data || []);
  } catch (e) {
    console.log('products.json עדיין לא קיים / שגיאה:', e.message);
    return [];
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  
  // CORS - כדי שהדפדפן לא יחסום
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. ה-API שה-index מבקש
  if (url.pathname === '/api/products') {
    let list = loadProducts();
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const limit = parseInt(url.searchParams.get('limit') || '100000', 10);

    if (search) {
      if (/^[0-9]+$/.test(search)) {
        list = list.filter(p => String(p.barcode || '').includes(search));
      } else {
        const words = search.split(/[\s,\-]+/).filter(Boolean);
        list = list.filter(p => {
          const name = String(p.name || '').toLowerCase();
          return words.every(w => name.includes(w) || name.includes(w.slice(0, 3)));
        });
      }
    }
    list = list.slice(0, limit);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(list));
    return;
  }

  // 2. דף הבית - index.html
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const file = path.join(__dirname, 'index.html');
    if (!fs.existsSync(file)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('index.html לא נמצא על שולחן העבודה');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(fs.readFileSync(file));
    return;
  }

  // 3. products.json ישיר - למקרה שצריך
  if (url.pathname === '/products.json') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(loadProducts()));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`✅ SUPER PRICE רץ על http://localhost:${PORT}`);
  console.log(`📁 תיקייה: ${__dirname}`);
  console.log(`📦 מוצרים כרגע: ${loadProducts().length} - אם 0, הרץ קודם collector.py`);
});
