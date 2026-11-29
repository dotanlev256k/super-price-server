const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json({ limit: '100mb' }));

let products = [];
let lastCollect = 'עדיין לא';

// --- API ---

app.post('/api/upload', (req, res) => {
  const chunk = req.body.products || req.body || [];
  if (Array.isArray(chunk)) products.push(...chunk);
  lastCollect = new Date().toLocaleString('he-IL');
  res.json({ ok: true, total: products.length });
});

app.get('/api/products', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  const chain = req.query.chain || '';
  const cat = req.query.cat || '';
  const limit = parseInt(req.query.limit || '100');
  const offset = parseInt(req.query.offset || '0');
  let list = products;
  if (q) list = list.filter(p => (p.name || '').toLowerCase().includes(q));
  if (chain) list = list.filter(p => (p.store || p.chain || '').includes(chain));
  if (cat && cat !== 'הכל') list = list.filter(p => matchCat(p.name, cat));
  const grouped = groupByBarcode(list);
  res.json({
    products: grouped.slice(offset, offset + limit),
    meta: { total: grouped.length, status: 'live', lastCollect }
  });
});

app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (q.length < 2) return res.json([]);
  const list = products.filter(p => (p.name || '').toLowerCase().includes(q));
  res.json(groupByBarcode(list).slice(0, 10));
});

// --- מבצעים - הגרסה המתוקנת ---
app.get('/api/deals', (req, res) => {
  const grouped = groupByBarcode(products);
  // 1. מבצעים אמיתיים - פער בין סופרים מעל 10%
  let deals = grouped.filter(p => {
    const vals = Object.values(p.prices || {});
    if (vals.length < 2) return false;
    const mn = Math.min(...vals), mx = Math.max(...vals);
    return mx > 0 && (mx - mn) / mx > 0.10;
  }).map(p => {
    const vals = Object.values(p.prices);
    return { ...p, min: Math.min(...vals), max: Math.max(...vals), save: Math.max(...vals) - Math.min(...vals) };
  });
  deals.sort((a, b) => b.save - a.save);
  // 2. אם אין השוואה בין סופרים (יש רק רשת אחת) - תציג את 100 המוצרים הכי זולים כמבצעים
  if (deals.length < 10) {
    const cheapest = [...grouped].map(p => {
      const vals = Object.values(p.prices || {});
      return { ...p, min: vals.length ? Math.min(...vals) : 999, max: vals.length ? Math.max(...vals) : 999, save: 0 };
    }).filter(p => p.min < 15).sort((a, b) => a.min - b.min).slice(0, 100);
    deals = cheapest;
  }
  res.json(deals.slice(0, 100));
});

app.get('/api/categories', (req, res) => {
  const counts = {};
  products.forEach(p => {
    const c = getCat(p.name);
    counts[c] = (counts[c] || 0) + 1;
  });
  res.json(counts);
});

app.get('/api/stats', (req, res) => {
  res.json({ total: products.length, lastCollect });
});

// --- פונקציות עזר ---
function groupByBarcode(list) {
  const map = {};
  list.forEach(p => {
    const key = p.barcode || p.name;
    if (!map[key]) {
      map[key] = { name: p.name, barcode: p.barcode, manufacturer: p.manufacturer || '', prices: {}, promos: p.promos || [] };
    }
    const store = p.store || p.chain || 'סופר';
    if (p.price) map[key].prices[store] = Number(p.price);
  });
  return Object.values(map);
}
function getCat(name = '') {
  const n = name.toLowerCase();
  if (/לחם|פיתה|לחמנ|חלה|בורקס/.test(n)) return 'לחם ומאפים';
  if (/חלב|גבינה|קוטג|יוגורט|שמנת|חמאה|ביצים/.test(n)) return 'חלב וגבינות';
  if (/בשר|עוף|שניצל|קבב|המבורגר/.test(n)) return 'בשר ועוף';
  if (/דג|סלמון|טונה/.test(n)) return 'דגים';
  if (/עגבנ|מלפפון|פלפל|בצל|גזר|חסה|כרוב|ירק|תפוח אדמה/.test(n)) return 'ירקות';
  if (/תפוח|בננה|תפוז|ענב|פרי|מנגו|אבטיח/.test(n)) return 'פירות';
  if (/קולה|מים|מיץ|סודה|משקה|בירה|יין/.test(n)) return 'שתייה';
  if (/חטיף|שוקולד|עוג|ביסלי|במבה|ממתק/.test(n)) return 'חטיפים ומתוקים';
  if (/פסטה|אורז|ספגטי|אטריות|קוסקוס/.test(n)) return 'פסטה ואורז';
  if (/קפה|תה|נסקפה/.test(n)) return 'קפה ותה';
  if (/ניקוי|סבון כביסה|מרכך|אקונומיקה/.test(n)) return 'ניקיון';
  if (/שמפו|סבון|קרם|משחת שיניים|דאודורנט/.test(n)) return 'טיפוח';
  return 'אחר';
}
function matchCat(name, cat) { return getCat(name) === cat; }

app.use(express.static('.'));
app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => console.log('Server live on port ' + PORT));
