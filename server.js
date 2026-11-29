const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

// ===== תיקון Payload Too Large - 50MB =====
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

let PRODUCTS = [];
let BRANCHES = new Set();

// ===== קטגוריות לפי שם - מתקן את ה"אחר" =====
function getRealCategory(name = "") {
  const n = name.toLowerCase();
  if (["בשר","עוף","שניצל","הודו","בקר","כבש","נקניק","המבורגר","סטייק"].some(x => n.includes(x))) return "בשר ודגים";
  if (["דג","סלמון","טונה","סרדין","נסיכה","מושט"].some(x => n.includes(x))) return "בשר ודגים";
  if (["חלב","גבינה","יוגורט","קוטג","שמנת","חמאה","לבן","אשל","מעדן"].some(x => n.includes(x))) return "חלב וגבינות";
  if (["לחם","חלה","פיתה","לחמניה","בייגל","מאפה","בורקס","עוגה","קרואסון"].some(x => n.includes(x))) return "לחם ומאפים";
  if (["קורנפלקס","דגני","גרנולה","שיבולת","קוואקר"].some(x => n.includes(x))) return "דגני בוקר";
  if (["קולה","סודה","מים","מיץ","משקה","בירה","יין","ספרייט","פאנטה","פריגת"].some(x => n.includes(x))) return "שתייה";
  if (["חטיף","במבה","ביסלי","שוקולד","סוכריה","מסטיק","ציפס","פופקורן","בייגלה","קרקר","עוגיה","וופל"].some(x => n.includes(x))) return "חטיפים";
  if (["פסטה","אורז","קמח","שמן","רוטב","קטשופ","מיונז","חומוס","שימורים","שעועית","רסק"].some(x => n.includes(x))) return "מזווה";
  if (["עגבניה","מלפפון","פלפל","בצל","תפוח","בננה","תפוז","ירק","פרי","גזר","חסה"].some(x => n.includes(x))) return "פירות וירקות";
  if (n.includes("ביצה")) return "ביצים";
  if (["גלידה","קפוא","ארטיק"].some(x => n.includes(x))) return "קפואים";
  if (["סבון","שמפו","ניקיון","אקונומיקה","חיתול","נייר","ניילון","מגבת","כביסה","מרכך"].some(x => n.includes(x))) return "ניקיון וטיפוח";
  if (["קפה","תה","נסקפה","קפסולה"].some(x => n.includes(x))) return "קפה ותה";
  return "אחר";
}

function fixProduct(p) {
  if (!p || typeof p !== 'object') return p;
  const name = p.name || p.product_name || "";
  let cat = p.category || "אחר";
  if (cat === "אחר" || !cat) p.category = getRealCategory(name);
  if (p.prices && typeof p.prices === 'object') {
    const vals = Object.values(p.prices).filter(v => typeof v === 'number');
    if (vals.length) {
      p.min = Math.min(...vals);
      p.max = Math.max(...vals);
      Object.keys(p.prices).forEach(b => BRANCHES.add(b));
    }
  }
  if (p.branch) BRANCHES.add(p.branch);
  return p;
}

app.get("/", (req, res) => res.json({ status: "ok", products: PRODUCTS.length }));

app.get("/api/products", (req, res) => {
  const limit = parseInt(req.query.limit) || 10000;
  res.json({ products: PRODUCTS.slice(0, limit), total: PRODUCTS.length });
});

app.post("/api/products", (req, res) => {
  const data = req.body || {};
  let newItems = data.products || data.data || [];
  if (data.clear) PRODUCTS = [];
  if (Array.isArray(data)) newItems = data;
  const fixed = newItems.map(fixProduct);
  PRODUCTS.push(...fixed);
  res.json({ ok: true, added: fixed.length, total: PRODUCTS.length });
});

app.post("/api/products/clear", (req, res) => {
  PRODUCTS = [];
  BRANCHES.clear();
  res.json({ ok: true, total: 0 });
});

app.get("/api/branches", (req, res) => res.json({ branches: [...BRANCHES].sort() }));
app.get("/api/categories", (req, res) => {
  const cats = [...new Set(PRODUCTS.map(p => p.category || "אחר"))].sort();
  res.json({ categories: cats });
});

// מגיש את index.html
app.use(express.static(path.join(__dirname)));
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log("Server on " + PORT));
