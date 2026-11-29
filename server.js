// SUPER PRICE - שרת מסודר לפי סניפים וקטגוריות
const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ===== 1. מילון קטגוריות אמיתי בעברית =====
function getRealCategory(name = '') {
  const n = name.toLowerCase();
  if (/בשר|עוף|שניצל|הודו|בקר|כבש|נקניק|נקניקיה|המבורגר|סטייק/.test(n)) return 'בשר ודגים';
  if (/דג|סלמון|טונה|סרדין|נסיכה|מושט|בורי/.test(n)) return 'בשר ודגים';
  if (/חלב|גבינה|יוגורט|קוטג|שמנת|חמאה|לבן|אשל|גיל|מעדן|ריון/.test(n)) return 'חלב וגבינות';
  if (/לחם|חלה|פיתה|לחמניה|בייגל|מאפה|בורקס|עוגה|קרואסון/.test(n)) return 'לחם ומאפים';
  if (/קורנפלקס|דגני|גרנולה|שיבולת|קוואקר/.test(n)) return 'דגני בוקר';
  if (/קולה|סודה|מים|מיץ|משקה|בירה|יין|ספרייט|פאנטה|פריגת/.test(n)) return 'שתייה';
  if (/חטיף|במבה|ביסלי|שוקולד|סוכריה|מסטיק|ציפס|פופקורן|בייגלה|קרקר|עוגיה|וופל/.test(n)) return 'חטיפים';
  if (/פסטה|אורז|קמח|שמן|רוטב|קטשופ|מיונז|חומוס|שימורים|שעועית|טונה|רסק/.test(n)) return 'מזווה';
  if (/עגבניה|מלפפון|פלפל|בצל|תפוח|בננה|תפוז|ירק|פרי|גזר|חסה|תפו"א|תפוח אדמה/.test(n)) return 'פירות וירקות';
  if (/ביצה/.test(n)) return 'ביצים';
  if (/גלידה|קפוא|ארטיק/.test(n)) return 'קפואים';
  if (/סבון|שמפו|ניקיון|אקונומיקה|חיתול|נייר|ניילון|מגבת|אבקת כביסה|מרכך/.test(n)) return 'ניקיון וטיפוח';
  if (/קפה|תה|נסקפה|קפסולה/.test(n)) return 'קפה ותה';
  return 'אחר';
}

// ===== 2. הנתונים שלך - כאן השרת שומר לפי סניף =====
// המבנה החדש: כל מוצר = { name, manufacturer, category (אמיתית), branch, store, prices, min, max }
// אם יש לך כבר מערך PRODUCTS מהקוד הישן, הוא יעבור תיקון אוטומטי פה:
let RAW_PRODUCTS = global.PRODUCTS || []; // אם הקוד הישן שלך טוען לפה

// פונקציה שמתקנת את כל המוצרים הישנים
function fixProducts(list) {
  return list.map(p => {
    let realCat = getRealCategory(p.name);
    // אם הקטגוריה הישנה הייתה "אחר" - מחליפים באמיתית
    let cat = (p.category === 'אחר' || !p.category) ? realCat : p.category;
    // מפרקים את prices לסניפים נפרדים
    let branch = p.branch || p.store || '';
    let store = p.store || p.chain || '';
    // אם יש prices עם כמה חנויות - לוקחים את הראשונה כסניף הראשי
    if (p.prices && typeof p.prices === 'object') {
      let keys = Object.keys(p.prices);
      if (keys.length && !branch) branch = keys[0];
      if (keys.length && !store) store = keys[0];
    }
    return {
      ...p,
      category: cat,
      realCategory: realCat,
      branch: branch || 'שופרסל דיל',
      store: store || 'שופרסל דיל',
      // שומרים את כל הסניפים שהמוצר נמצא בהם
      branches: p.prices ? Object.keys(p.prices) : [branch]
    };
  });
}

// ===== 3. API - מסודר =====
app.get('/api/products', (req, res) => {
  let list = fixProducts(RAW_PRODUCTS);
  let { category, branch, search, limit = 10000 } = req.query;

  if (category && category !== 'הכל') {
    list = list.filter(p => p.category === category || p.realCategory === category);
  }
  if (branch && branch !== 'כל הסניפים') {
    list = list.filter(p => p.branch === branch || (p.branches && p.branches.includes(branch)));
  }
  if (search) {
    let q = search.toLowerCase();
    list = list.filter(p => (p.name || '').toLowerCase().includes(q));
  }
  res.json({ products: list.slice(0, parseInt(limit)), total: list.length });
});

app.get('/api/categories', (req, res) => {
  let list = fixProducts(RAW_PRODUCTS);
  let cats = [...new Set(list.map(p => p.category))].sort();
  res.json({ categories: cats });
});

app.get('/api/branches', (req, res) => {
  let list = fixProducts(RAW_PRODUCTS);
  let branches = new Set();
  list.forEach(p => { if (p.branches) p.branches.forEach(b => branches.add(b)); });
  res.json({ branches: [...branches].sort(), total: branches.size });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('SUPER PRICE running on', PORT));
