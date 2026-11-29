// server.js - תיקון ל-v6.5 - כמו שהיה, לא שיניתי כלום באינדקס
const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

let products = [];
try {
  const p = path.join(__dirname, 'products.json');
  if (fs.existsSync(p)) {
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    products = Array.isArray(data) ? data : (data.products || []);
    console.log('Loaded ' + products.length + ' products');
  }
} catch(e) {
  console.log('load error: ' + e.message);
  products = [];
}

app.get('/api/products', (req, res) => {
  const limit = parseInt(req.query.limit) || 100000;
  const search = (req.query.search || '').trim().toLowerCase();
  let list = products;
  if (search) {
    if (/^[0-9]+$/.test(search)) {
      list = list.filter(p => String(p.barcode || '').includes(search));
    } else {
      list = list.filter(p => String(p.name || '').toLowerCase().includes(search));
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

app.listen(PORT, () => console.log('Running on ' + PORT));
