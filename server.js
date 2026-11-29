const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json({ limit: '50mb' }));

// משרת את index.html כקובץ סטטי
app.use(express.static(path.join(__dirname)));

let products = [];
let lastLoad = 0;

function loadProducts() {
  try {
    const files = ['products.json', 'data.json', 'all_products.json'];
    for (const f of files) {
      const p = path.join(__dirname, f);
      if (fs.existsSync(p)) {
        const data = JSON.parse(fs.readFileSync(p, 'utf8'));
        products = Array.isArray(data) ? data : (data.products || data.data || []);
        console.log(`Loaded ${products.length} products from ${f}`);
        return;
      }
    }
    console.log('No products file found, starting empty');
    products = [];
  } catch (e) {
    console.error('loadProducts error:', e.message);
    products = [];
  }
}
loadProducts();

app.get('/api/products', (req, res) => {
  const limit = parseInt(req.query.limit) || 100000;
  const search = (req.query.search || '').trim().toLowerCase();
  let list = products;
  if (search) {
    if (/^[0-9]+$/.test(search)) {
      list = list.filter(p => String(p.barcode || '').includes(search));
    } else {
      const words = search.split(/[\s,\-]+/).filter(w => w.length > 0);
      list = list.filter(p => {
        const name = String(p.name || '').toLowerCase();
        return words.every(w => name.includes(w) || name.includes(w.slice(0, 3)));
      });
    }
  }
  res.json(list.slice(0, limit));
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, products: products.length });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}, products: ${products.length}`);
});
