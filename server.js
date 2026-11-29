// server.js - תפור לאינדקס v6.5 שבגיטהב - לא לגעת באינדקס
const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

let products = [];
let loadTime = null;

function loadProducts() {
  try {
    const p = path.join(__dirname, 'products.json');
    if (!fs.existsSync(p)) { products = []; return; }
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    const raw = Array.isArray(data) ? data : (data.products || data.data || []);
    // רק מה שהאינדקס יכול לקלוט ב-normalizeProduct:
    // name, barcode 12-13, price 0-500, chain
    products = raw.map(x => ({
      name: String(x.name || x.ItemName || '').trim(),
      barcode: String(x.barcode || x.ItemCode || '').trim(),
      price: Number(x.price ?? x.ItemPrice ?? 0),
      chain: String(x.chain || x.store || '').trim()
    })).filter(x => {
      if (!x.name || !x.barcode || !x.chain) return false;
      if (!/^\d{12,13}$/.test(x.barcode)) return false;
      if (!x.price || x.price <= 0 || x.price > 500) return false;
      return true;
    });
    loadTime = new Date().toISOString();
    console.log('Loaded ' + products.length + ' products');
  } catch (e) { console.log('load error: ' + e.message); products = []; }
}
loadProducts();

app.get('/api/reload', (req, res) => { loadProducts(); res.json({ ok: true, products: products.length }); });
app.get('/api/health', (req, res) => { res.json({ ok: true, products: products.length, loadedAt: loadTime }); });

app.get('/api/products', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 100000, 200000);
  const searchRaw = (req.query.search || '').trim();
  const search = searchRaw.toLowerCase();
  let list = products;

  if (search) {
    // בדיוק כמו matchesSearch באינדקס שלך
    if (/^[0-9]+$/.test(search)) {
      list = list.filter(p => String(p.barcode).includes(search));
    } else {
      const words = search.split(/[\s,\-]+/).filter(w => w.length > 0);
      list = list.filter(p => {
        const nameLow = String(p.name).toLowerCase();
        return words.every(w => {
          if (w === '3%' || w === '%') return nameLow.includes('3%') || nameLow.includes('3 %');
          if (nameLow.includes(w)) return true;
          if (w === 'מ"ל' && (nameLow.includes('מל') || nameLow.includes('מ"ל'))) return true;
          if (/^\d+$/.test(w) && (nameLow.includes(' ' + w) || nameLow.includes(w + ' '))) return true;
          if (w.length >= 3 && nameLow.includes(w.slice(0, 3))) return true;
          return false;
        });
      });
    }
  }
  res.json(list.slice(0, limit));
});

app.get('/', (req, res) => { res.sendFile(path.join(__dirname, 'index.html')); });
app.listen(PORT, () => console.log('SUPER PRICE running on ' + PORT));
