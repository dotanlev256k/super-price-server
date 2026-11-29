const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname)));

let products = [];
let promotions = [];

// ===== דף בית - סטטיסטיקה =====
app.get('/api', (req, res) => {
  res.json({ products: products.length, promotions: promotions.length, ok: true });
});
app.get('/', (req, res) => {
  res.json({ products: products.length, promotions: promotions.length, ok: true });
});

// ===== מוצרים =====
app.get('/api/products', (req, res) => {
  let list = products;
  const { search, q, query, barcode, chain, store, limit } = req.query;
  const term = search || q || query;
  if (barcode) list = list.filter(p => String(p.barcode || '') === String(barcode) || String(p.barcode || '').includes(String(barcode)));
  if (term) {
    const t = term.toLowerCase();
    list = list.filter(p => (p.name || '').toLowerCase().includes(t) || String(p.barcode || '').includes(term));
  }
  if (chain || store) list = list.filter(p => (p.chain || p.store) === (chain || store));
  const lim = parseInt(limit) || 200;
  res.json({ products: list.slice(0, lim), total: list.length });
});

app.post('/api/products', (req, res) => {
  const arr = req.body.products || req.body || [];
  const list = Array.isArray(arr) ? arr : [];
  products.push(...list);
  res.json({ ok: true, added: list.length, total: products.length });
});

app.post('/api/products/clear', (req, res) => {
  products = [];
  res.json({ ok: true, total: 0 });
});

// ===== מבצעים - זה מה שהיה חסר! =====
app.get('/api/promotions', (req, res) => {
  let list = promotions;
  const { search, q, query, barcode, chain, store, limit } = req.query;
  const term = search || q || query;
  if (barcode) list = list.filter(p => String(p.barcode || '') === String(barcode) || String(p.barcode || '').includes(String(barcode)));
  if (term) {
    const t = term.toLowerCase();
    list = list.filter(p => ((p.name || '') + ' ' + (p.description || '') + ' ' + (p.discount || '')).toLowerCase().includes(t) || String(p.barcode || '').includes(term));
  }
  if (chain || store) list = list.filter(p => (p.chain || p.store) === (chain || store));
  const lim = parseInt(limit) || 500;
  res.json({ promotions: list.slice(0, lim), total: list.length });
});

app.post('/api/promotions', (req, res) => {
  const arr = req.body.promotions || req.body || [];
  const list = Array.isArray(arr) ? arr : [];
  promotions.push(...list);
  res.json({ ok: true, added: list.length, total: promotions.length });
});

app.post('/api/promotions/clear', (req, res) => {
  promotions = [];
  res.json({ ok: true, total: 0 });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server running on ' + PORT));
