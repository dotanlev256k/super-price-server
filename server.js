// ============================================================
// SUPER PRICE - server.js - v6 מהיר
// Cache בזיכרון + gzip + Cache-Control + limit/offset
// ============================================================
const express = require('express');
const compression = require('compression');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 10000;

// ★ 1. דחיסה - מקטין את הנתונים ב-70%
app.use(compression({ level: 6, threshold: 1024 }));
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ★ 2. סטטי - index.html נשמר בדפדפן לשעה, לא מוריד כל פעם
app.use(express.static(path.join(__dirname, '.'), {
  maxAge: '1h',
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      // index.html - לא שומרים יותר מדי, שיעדכן כשאתה מעלה גרסה חדשה
      res.setHeader('Cache-Control', 'public, max-age=60');
    } else {
      // css/js/תמונות - שומרים שעה
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
  }
}));

// ============================================================
// ★★★ מקור הנתונים ★★★
// מנסה בסדר הזה:
// 1. products.json באותה תיקייה (אם יש לך)
// 2. data/products.json
// 3. משתנה סביבה PRODUCTS_JSON
// 4. רשימה ריקה - השרת עדיין עולה
// ============================================================
let PRODUCTS_FROM_FILE = [];
function loadProductsFromFile() {
  const candidates = [
    path.join(__dirname, 'products.json'),
    path.join(__dirname, 'data', 'products.json'),
    path.join(__dirname, 'data.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8');
        const parsed = JSON.parse(raw);
        const arr = Array.isArray(parsed) ? parsed : (parsed.products || parsed.data || []);
        if (arr.length > 0) {
          console.log(`✅ טען ${arr.length} מוצרים מ-${p}`);
          return arr;
        }
      }
    } catch (e) {
      console.log(`⚠️ לא הצלחתי לקרוא ${p}:`, e.message);
    }
  }
  if (process.env.PRODUCTS_JSON) {
    try {
      const arr = JSON.parse(process.env.PRODUCTS_JSON);
      if (Array.isArray(arr)) return arr;
    } catch (e) {}
  }
  console.log('⚠️ לא נמצא קובץ מוצרים - מחזיר רשימה ריקה, חבר את ה-Collector שלך');
  return [];
}
PRODUCTS_FROM_FILE = loadProductsFromFile();

// אם יש לך Collector שכותב לזיכרון - הוא יכול לקרוא לפונקציה הזו
// דוגמה: global.setProducts([...])
global.setProducts = (arr) => {
  if (Array.isArray(arr)) {
    PRODUCTS_FROM_FILE = arr;
    // מאפס Cache - שיטען מחדש בפעם הבאה
    cachedProducts = null;
    cachedTime = 0;
    console.log(`🔄 עודכנו ${arr.length} מוצרים בזיכרון`);
  }
};
global.getProducts = () => PRODUCTS_FROM_FILE;

// ============================================================
// ★★★ Cache בזיכרון - הלב של המהירות ★★★
// ============================================================
let cachedProducts = null;      // המוצרים המנוקים והמוכנים
let cachedTime = 0;             // מתי נוצר ה-Cache
let cachedRawCount = 0;
const CACHE_TTL = 1000 * 60 * 5; // 5 דקות

// ניקוי בסיסי בצד שרת - מוריד מוצרים שבורים לפני ששולחים לדפדפן
// זה חוסך 30-50% מהגודל - הדפדפן לא צריך לסנן זבל
function cleanProductsForClient(list) {
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!p) continue;
    const barcode = String(p.barcode || p.Barcode || '').trim();
    const name = String(p.name || p.Name || p.productName || '').trim();
    const price = Number(p.price || p.Price || p.price_value);
    const chain = String(p.chain || p.store || p.Store || p.StoreName || '').trim();
    if (!/^\d{12,13}$/.test(barcode)) continue;
    if (/^7290000000/.test(barcode) || /^0+$/.test(barcode)) continue;
    if (!name || name.length < 3) continue;
    if (!price || price <= 0 || price > 500) continue;
    if (!chain) continue;
    const key = barcode + '|' + chain;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, barcode, price, chain });
  }
  return out;
}

function getCachedProducts() {
  const now = Date.now();
  // אם יש Cache טרי - מחזיר מיד, בלי לעבוד
  if (cachedProducts && (now - cachedTime < CACHE_TTL)) {
    return cachedProducts;
  }
  // בונה Cache מחדש
  const cleaned = cleanProductsForClient(PRODUCTS_FROM_FILE);
  cachedProducts = cleaned;
  cachedTime = now;
  cachedRawCount = PRODUCTS_FROM_FILE.length;
  console.log(`🧹 Cache נבנה מחדש: ${PRODUCTS_FROM_FILE.length} גולמי -> ${cleaned.length} נקי`);
  return cachedProducts;
}

// מאפס Cache ידנית - כשה-Collector מעדכן מוצרים
function invalidateCache() {
  cachedProducts = null;
  cachedTime = 0;
}
global.invalidateCache = invalidateCache;

// ============================================================
// ★★★ API - /api/products ★★★
// תומך ב:
//   ?limit=2000&offset=0   - עמוד ראשון מהיר
//   ?limit=100000          - הכל (ברקע)
//   ?chain=שופרסל         - סינון לפי רשת בצד שרת (מהיר יותר)
//   ?search=שוקולד        - חיפוש בצד שרת
// ============================================================
app.get('/api/products', (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 2000, 100000);
    const offset = parseInt(req.query.offset) || 0;
    const chainFilter = (req.query.chain || '').trim();
    const searchFilter = (req.query.search || '').trim().toLowerCase();

    let all = getCachedProducts();

    // סינון בצד שרת - שולח פחות נתונים לדפדפן
    if (chainFilter && chainFilter !== 'הכל') {
      all = all.filter(p => p.chain === chainFilter);
    }
    if (searchFilter) {
      if (/^[0-9]+$/.test(searchFilter)) {
        all = all.filter(p => p.barcode.includes(searchFilter));
      } else {
        const words = searchFilter.split(/\s+/).filter(Boolean);
        all = all.filter(p => {
          const nl = p.name.toLowerCase();
          return words.every(w => nl.includes(w) || nl.includes(w.slice(0, 3)));
        });
      }
    }

    const total = all.length;
    const sliced = all.slice(offset, offset + limit);

    // ★ Cache-Control ל-API - הדפדפן יכול להשתמש ב-Cache ל-60 שניות
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.setHeader('X-Total-Count', String(total));
    res.setHeader('X-Cached-At', new Date(cachedTime).toISOString());

    // מחזיר מערך ישיר - כמו שה-frontend מצפה
    // אם ביקשו limit קטן - מחזיר רק אותו, לא את הכל
    return res.json(sliced);
  } catch (e) {
    console.error('❌ /api/products error:', e);
    return res.status(500).json({ error: 'server error', message: e.message });
  }
});

// ספירת מוצרים מהירה - בלי להוריד את כל המוצרים
app.get('/api/count', (req, res) => {
  const all = getCachedProducts();
  const byChain = {};
  all.forEach(p => { byChain[p.chain] = (byChain[p.chain] || 0) + 1; });
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({ total: all.length, byChain, cachedAt: new Date(cachedTime).toISOString() });
});

// רשימת רשתות - בשביל הטאבים
app.get('/api/chains', (req, res) => {
  const all = getCachedProducts();
  const chains = [...new Set(all.map(p => p.chain))].sort();
  res.json(chains);
});

// Health check - Render בודק שהשרת חי
app.get('/health', (req, res) => {
  res.json({ ok: true, total: getCachedProducts().length, uptime: process.uptime() });
});

// איפוס Cache ידני - אחרי שה-Collector מעדכן
// קריאה: POST /api/invalidate  או  GET /api/invalidate?key=...
app.get('/api/invalidate', (req, res) => {
  invalidateCache();
  // טוען מחדש מהקובץ אם השתנה
  PRODUCTS_FROM_FILE = loadProductsFromFile();
  res.json({ ok: true, total: getCachedProducts().length });
});
app.post('/api/invalidate', (req, res) => {
  invalidateCache();
  PRODUCTS_FROM_FILE = loadProductsFromFile();
  res.json({ ok: true, total: getCachedProducts().length });
});

// קבלת מוצרים חדשים מה-Collector - בלי להפעיל מחדש את השרת
// POST /api/products  body: [{name, barcode, price, chain}, ...]
app.post('/api/products', (req, res) => {
  try {
    const incoming = req.body;
    const arr = Array.isArray(incoming) ? incoming : (incoming.products || incoming.data || []);
    if (!Array.isArray(arr) || arr.length === 0) {
      return res.status(400).json({ error: 'expected array of products' });
    }
    // מוסיף / מחליף - אם ה-Collector שולח הכל, מחליף הכל
    if (req.query.replace === 'true' || arr.length > 1000) {
      PRODUCTS_FROM_FILE = arr;
    } else {
      PRODUCTS_FROM_FILE = [...PRODUCTS_FROM_FILE, ...arr];
    }
    invalidateCache();
    // שומר לקובץ - שישרוד הפעלה מחדש
    try {
      fs.writeFileSync(path.join(__dirname, 'products.json'), JSON.stringify(PRODUCTS_FROM_FILE));
    } catch (e) {
      console.log('⚠️ לא הצלחתי לשמור products.json:', e.message);
    }
    res.json({ ok: true, total: getCachedProducts().length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// דף הבית - index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});
app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'not found', path: req.path });
});

// שגיאות
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

// ★ Warm-up - בונה Cache מיד בעלייה, לא מחכה לבקשה הראשונה
// ככה הבקשה הראשונה כבר מהירה
getCachedProducts();

app.listen(PORT, () => {
  console.log(`🚀 SUPER PRICE running on port ${PORT}`);
  console.log(`📦 ${getCachedProducts().length} מוצרים נקיים מוכנים`);
  console.log(`🌐 http://localhost:${PORT}/`);
  console.log(`🔗 https://super-price-server.onrender.com/index.html`);
});

// כיבוי נקי
process.on('SIGTERM', () => {
  console.log('👋 SIGTERM - closing');
  process.exit(0);
});
