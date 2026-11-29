// server.js - מותאם ל-index.html SUPER PRICE v6.5
// שרת מחירים + שרת מבצעים (מבצעים מחושבים מהמחירים)
const http = require('http');
const fs = require('fs');
const path = require('path');

let products = [];
const FILE = path.join(__dirname, 'products.json');

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    // תומך גם ב- {products:[...]} וגם ב- [...]
    const arr = Array.isArray(raw) ? raw : (raw.products || raw.data || []);
    products = arr.map(p => ({
      barcode: String(p.barcode || p.ItemCode || p.code || '').trim(),
      name: String(p.name || p.ItemName || p.product_name || '').trim(),
      price: Number(p.price || p.ItemPrice || 0),
      chain: String(p.chain || p.store || p.chain_name || '').trim(),
      store: String(p.store || p.chain || '').trim()
    })).filter(p => p.barcode && p.name && p.price > 0 && p.chain);
    console.log('✅ נטענו ' + products.length + ' מוצרים מ-products.json');
  } catch(e) {
    console.log('❌ לא מצאתי products.json - ' + e.message);
    products = [];
  }
}
load();
// טען מחדש כל 60 שניות אם collector עדכן את הקובץ
setInterval(load, 60 * 1000);

function filterProducts(url) {
  const u = new URL(url, 'http://localhost');
  const search = (u.searchParams.get('search') || '').trim().toLowerCase();
  const chain = u.searchParams.get('chain') || '';
  const limit = parseInt(u.searchParams.get('limit') || '100000', 10);

  let list = products;

  if (chain && chain !== 'הכל') list = list.filter(p => p.chain === chain);

  if (search) {
    if (/^[0-9]+$/.test(search)) {
      list = list.filter(p => p.barcode.includes(search));
    } else {
      const words = search.split(/[\s,\-]+/).filter(w => w.length > 0);
      list = list.filter(p => {
        const n = p.name.toLowerCase();
        return words.every(w => n.includes(w) || (w.length >= 3 && n.includes(w.slice(0,3))));
      });
    }
  }
  return list.slice(0, limit);
}

function promosFrom(list) {
  // מקבץ לפי ברקוד - הכי זול מול הכי יקר = מבצע
  const map = {};
  list.forEach(p => {
    if (!map[p.barcode]) map[p.barcode] = { barcode: p.barcode, name: p.name, prices: [] };
    const ex = map[p.barcode].prices.find(x => x.chain === p.chain);
    if (ex) { if (p.price < ex.price) ex.price = p.price; }
    else map[p.barcode].prices.push({ chain: p.chain, price: p.price });
  });
  return Object.values(map).map(g => {
    g.prices.sort((a,b) => a.price - b.price);
    const cheapest = g.prices[0];
    const expensive = g.prices[g.prices.length - 1];
    const save = g.prices.length > 1 ? expensive.price - cheapest.price : 0;
    const savePercent = g.prices.length > 1 ? Math.round(save / expensive.price * 100) : 0;
    return { ...g, cheapest, expensive, save, savePercent };
  }).filter(g => g.prices.length >= 2 && g.save >= 0.5 && g.savePercent >= 5 && g.savePercent <= 50)
    .sort((a,b) => b.savePercent - a.savePercent);
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // 1. שרת מחירים - זה מה שהאינדקס שלך קורא
  if (req.url.startsWith('/api/products')) {
    const list = filterProducts(req.url);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(list));
    return;
  }

  // 2. שרת מבצעים - אותו דבר, אבל רק מה שיש בו חיסכון
  if (req.url.startsWith('/api/promos')) {
    const list = filterProducts(req.url.replace('/api/promos', '/api/products'));
    const promos = promosFrom(list);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(promos));
    return;
  }

  // 3. סטטוס - לבדיקה
  if (req.url === '/api/status') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ total: products.length, chains: [...new Set(products.map(p => p.chain))] }));
    return;
  }

  // 4. האתר עצמו
  let file = req.url === '/' ? 'index.html' : req.url.slice(1).split('?')[0];
  file = path.join(__dirname, file);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8');
    res.end(fs.readFileSync(file));
  } else {
    res.statusCode = 404;
    res.end('לא נמצא');
  }
});

server.listen(10000, () => {
  console.log('שרת רץ - http://localhost:10000');
  console.log('מחירים: http://localhost:10000/api/products?limit=10');
  console.log('מבצעים: http://localhost:10000/api/promos?limit=10');
});
