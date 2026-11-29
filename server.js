// server.js - כמו שהיה טוב - לא לגעת
const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.static(path.join(__dirname)));

let products = [];
try {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'products.json'), 'utf8'));
  products = Array.isArray(data) ? data : (data.products || []);
  console.log('Loaded ' + products.length);
} catch(e) { console.log('no products.json'); }

app.get('/api/products', (req, res) => {
  const limit = parseInt(req.query.limit) || 100000;
  const search = (req.query.search || '').trim().toLowerCase();
  let list = products;
  if (search) {
    if (/^[0-9]+$/.test(search)) list = list.filter(p => String(p.barcode || '').includes(search));
    else list = list.filter(p => String(p.name || '').toLowerCase().includes(search));
  }
  res.json(list.slice(0, limit));
});

app.get('/api/health', (req, res) => res.json({ ok: true, products: products.length }));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.listen(PORT, () => console.log('Running ' + PORT));
