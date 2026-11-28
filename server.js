const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// ===== מסד נתונים - מתחיל עם מוצרים לדוגמה, אחר כך מתמלא באמיתיים =====
let DB = {
  "7290001001234": { barcode: "7290001001234", name: "חלב תנובה 3% 1 ליטר", manufacturer: "תנובה", prices: { "רמי לוי": 6.90, "שופרסל דיל": 7.20 }, promos: [], image: "" },
  "7290001001241": { barcode: "7290001001241", name: "קוטג' תנובה 5% 250 גרם", manufacturer: "תנובה", prices: { "רמי לוי": 5.90, "שופרסל דיל": 6.10 }, promos: [], image: "" },
  "7290106661111": { barcode: "7290106661111", name: "קוקה קולה 1.5 ליטר", manufacturer: "קוקה קולה", prices: { "רמי לוי": 7.50, "שופרסל דיל": 7.90, "יוחננוף": 7.60 }, promos: [], image: "" },
  "7290001012345": { barcode: "7290001012345", name: "לחם אחיד פרוס", manufacturer: "אנג'ל", prices: { "רמי לוי": 5.50, "שופרסל דיל": 5.80 }, promos: [], image: "" },
  "7290001023456": { barcode: "7290001023456", name: "ביצים חופש 12 יחידות", manufacturer: "תנובה", prices: { "רמי לוי": 14.90, "שופרסל דיל": 15.50 }, promos: [], image: "" }
};

let META = {
  total: Object.keys(DB).length,
  status: "ready",
  lastCollect: null,
  source: "fallback"
};

// ===== דף הבית - בדיקה שהשרת חי =====
app.get("/", (req, res) => {
  res.json({ ok: true, message: "Super Price Server - Live", total: META.total, status: META.status, lastCollect: META.lastCollect });
});

// ===== סטטוס =====
app.get("/api/status", (req, res) => {
  res.json({ ok: true, total: META.total, status: META.status, lastCollect: META.lastCollect, source: META.source });
});

// ===== חיפוש =====
app.get("/api/search", (req, res) => {
  const q = (req.query.q || "").toLowerCase().trim();
  if (!q) return res.json({ products: [], total: 0 });
  const results = Object.values(DB).filter(p => p.name.toLowerCase().includes(q) || p.barcode.includes(q) || (p.manufacturer || "").toLowerCase().includes(q));
  // מיון לפי המחיר הכי זול
  results.sort((a, b) => {
    const pa = Math.min(...Object.values(a.prices || { 999: 999 }));
    const pb = Math.min(...Object.values(b.prices || { 999: 999 }));
    return pa - pb;
  });
  res.json({ products: results.slice(0, 100), total: results.length });
});

// ===== מוצר בודד לפי ברקוד =====
app.get("/api/product/:barcode", (req, res) => {
  const p = DB[req.params.barcode];
  if (!p) return res.status(404).json({ ok: false, message: "לא נמצא" });
  res.json({ ok: true, product: p });
});

// ===== חיבור לאיסוף אמיתי - 100% - מהמחשב בבית =====
app.post("/api/upload", (req, res) => {
  try {
    const incoming = req.body.products || {};
    const count = Object.keys(incoming).length;
    if (count === 0) return res.json({ ok: false, message: "אין מוצרים" });
    for (const [code, p] of Object.entries(incoming)) {
      DB[code] = p;
    }
    META.lastCollect = new Date().toISOString();
    META.total = Object.keys(DB).length;
    META.status = "done";
    META.source = "real - from home PC";
    console.log(`📥 קיבלתי ${count} מוצרים אמיתיים`);
    res.json({ ok: true, total: META.total, received: count });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, message: e.message });
  }
});

// ===== איסוף ישן - לא בשימוש כרגע =====
app.post("/api/collect", (req, res) => {
  res.json({ ok: false, message: "האיסוף נעשה מהמחשב הביתי בישראל - הרץ collector.py" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server live on port ${PORT}`));
