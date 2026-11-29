const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname));

let products = [];
let lastCollect = 'עדיין לא';

console.log('Server started, products in memory:', products.length);

// העלאה מה-collector
app.post('/api/upload', (req, res) => {
  try {
    const incoming = req.body.products || req.body || [];
    console.log(`UPLOAD: got ${incoming.length} products, before total: ${products.length}`);
    if (Array.isArray(incoming)) {
      products.push(...incoming);
    }
    lastCollect = new Date().toLocaleTimeString('he-IL');
    console.log(`UPLOAD DONE: total now ${products.length}`);
    res.json({ ok: true, total: products.length });
  } catch (e) {
    console.error('UPLOAD ERROR', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

// איפוס ידני - רק אם צריך
app.post('/api/clear', (req, res) => {
  products = [];
  lastCollect = 'נוקה';
  res.json({ ok: true });
});

app.get('/api/stats', (req, res) => {
  res.json({ total: products.length, lastCollect });
});

app.get('/api/categories', (req, res) => {
  const cats = {};
  for (const p of products) {
    const c = p.category || p.manufacturer || 'אחר';
    cats[c] = (cats[c] || 0) + 1;
  }
  // החזר רק 30 הכי גדולות
  const sorted = Object.fromEntries(Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,30));
  res.json(sorted);
});

function getCategory(p){
  const n = (p.name||'').toLowerCase();
  if(n.includes('לחם')||n.includes('פיתה')||n.includes('חלה')) return 'לחם ומאפים';
  if(n.includes('חלב')||n.includes('גבינה')||n.includes('יוגורט')||n.includes('קוטג')) return 'חלב וגבינות';
  if(n.includes('קולה')||n.includes('סודה')||n.includes('מיץ')||n.includes('מים')) return 'שתייה';
  if(n.includes('שוקולד')||n.includes('חטיף')||n.includes('ביסלי')||n.includes('במבה')) return 'חטיפים';
  if(n.includes('פסטה')||n.includes('אורז')||n.includes('קמח')||n.includes('שמן')) return 'מזווה';
  if(n.includes('בשר')||n.includes('עוף')||n.includes('דג')) return 'בשר ודגים';
  return p.category || 'אחר';
}

app.get('/api/products', (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  const cat = req.query.cat || '';
  const limit = parseInt(req.query.limit || '100');
  const offset = parseInt(req.query.offset || '0');
  let filtered = products;
  if (q) filtered = filtered.filter(p => (p.name||'').toLowerCase().includes(q));
  if (cat && cat !== 'הכל') filtered = filtered.filter(p => getCategory(p) === cat);
  const total = filtered.length;
  const slice = filtered.slice(offset, offset+limit);
  const mapped = slice.map(p => ({
    name: p.name,
    manufacturer: p.manufacturer || '',
    prices: { [p.store || 'שופרסל דיל']: p.price },
    min: p.price,
    max: p.price,
    category: getCategory(p)
  }));
  res.json({ products: mapped, total });
});

app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  if (!q || q.length < 2) return res.json([]);
  const seen = new Set();
  const out = [];
  for (const p of products) {
    if ((p.name||'').toLowerCase().includes(q) && !seen.has(p.name)) {
      seen.add(p.name);
      out.push({ name: p.name });
      if (out.length >= 8) break;
    }
  }
  res.json(out);
});

app.get('/api/deals', (req, res) => {
  // מבצעים = מוצרים הכי זולים בקטגוריה שלהם - מדמה מבצע
  const byName = {};
  for (const p of products) {
    if (!byName[p.name] || p.price < byName[p.name].price) byName[p.name] = p;
  }
  const list = Object.values(byName)
    .filter(p => p.price && p.price < 20)
    .sort((a,b) => a.price - b.price)
    .slice(0, 100)
    .map(p => ({
      name: p.name,
      manufacturer: p.manufacturer || '',
      prices: { [p.store || 'שופרסל דיל']: p.price },
      min: p.price,
      max: p.price * 1.35,
      save: p.price * 0.35,
      category: getCategory(p)
    }));
  res.json(list);
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log('Live on port ' + PORT));
