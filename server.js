// SUPER PRICE - server.js - מותאם לאינדקס v6.5
// האינדקס קורא: /api/products?limit=...&search=...
// ומצפה למערך [{name, barcode, price, chain}]
const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

// טוען פעם אחת לזיכרון - האינדקס מבקש 100000 מוצרים
let products = [];
let loadTime = null;

function loadProducts() {
  try {
    const p = path.join(__dirname, 'products.json');
    if (fs.existsSync(p)) {
      const raw = fs.readFileSync(p, 'utf8');
      const data = JSON.parse(raw);
      products = Array.isArray(data) ? data : (data.products || data.data || []);
      // רק מוצרים תקינים - אותו תנאי של האינדקס
      products = products.filter(x => {
        if (!x || !x.barcode || !x.name || !x.chain) return false;
        if (!/^\d{12,13}$/.test(String(x.barcode).trim())) return false;
        const price = Number(x.price);
        if (!price || price <= 0 || price > 500) return false;
        if (String(x.name).trim().length < 3) return false;
        return true;
      });
      loadTime = new Date().toISOString();
      console.log('Loaded ' + products.length + ' products');
    } else {
      console.log('products.json not found');
      products = [];
    }
  } catch (e) {
    console.log('load error: ' + e.message);
    products = [];
  }
}
loadProducts();

// רענון ידני בלי Deploy מחדש - אם העלית products.json חדש
app.get('/api/reload', (req, res) => {
  loadProducts();
  res.json({ ok: true, products: products.length });
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, products: products.length, loadedAt: loadTime });
});

app.get('/api/products', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 100000, 200000);
  const searchRaw = (req.query.search || '').trim();
  const search = searchRaw.toLowerCase();

  let list = products;

  if (search) {
    // בדיוק כמו שהאינדקס שולח:
    // ברקוד = מספרים בלבד -> חיפוש בברקוד
    // שם = חיפוש כל המילים בשם
    if (/^[0-9]+$/.test(search)) {
      list = list.filter(p => String(p.barcode || '').includes(search));
    } else {
      const words = search.split(/[\s,\-]+/).filter(w => w.length > 0);
      list = list.filter(p => {
        const nameLow = String(p.name || '').toLowerCase();
        // כל המילים חייבות להופיע - כמו matchesSearch באינדקס
        return words.every(w => {
          if (nameLow.includes(w)) return true;
          if (w.length >= 3 && nameLow.includes(w.slice(0, 3))) return true;
          return false;
        });
      });
    }
  }

  res.json(list.slice(0, limit));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => console.log('SUPER PRICE running on ' + PORT));
