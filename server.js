const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname)));

let products = [];

function loadProducts() {
  try {
    const p = path.join(__dirname, 'products.json');
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      products = Array.isArray(data) ? data : (data.products || []);
      console.log(`Loaded ${products.length} products`);
    } else {
      products = [];
      console.log('No products.json - starting empty');
    }
  } catch (e) {
    console.log('load error:', e.message);
    products = [];
  }
}
loadProducts();

// השרת מושך - זה מה שהאינדקס שואל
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
        return words.every(w => name.includes(w));
      });
    }
  }
  res.json(list.slice(0, limit));
});

// הקולקטור מעלה לפה
app.post('/api/upload', (req, res) => {
  try {
    const list = req.body.products || req.body;
    if (!Array.isArray(list)) return res.status(400).json({ ok: false });
    products = list;
    fs.writeFileSync(path.join(__dirname, 'products.json'), JSON.stringify(products));
    console.log(`Upload: ${products.length} products`);
    res.json({ ok: true, count: products.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, products: products.length });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => console.log(`Running on ${PORT}, products: ${products.length}`));
