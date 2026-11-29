// SUPER PRICE - Server - שלב 2
// חוק אחד: רק מוצר עם ברקוד + מחיר נכנס לשרת
// בלי קופונים, בלי 1+1, בלי מבצעים פייר

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// משרת את index.html
app.use(express.static(path.join(__dirname, ".")));

// ===== אחסון בזיכרון =====
let products = []; // רק מוצרים עם ברקוד + מחיר

// ===== ★★★ שלב 2 - הסינון של השרת ★★★ =====
function isValidProduct(p){
  if(!p) return false;
  const name = (p.name || "").trim();
  const barcode = p.barcode ? String(p.barcode).trim() : "";
  const price = Number(p.price);
  const chain = (p.chain || p.store || "").trim();

  if(name.length < 2) return false;
  if(!barcode || barcode.length < 5) return false; // חייב ברקוד!
  if(!price || price <= 0 || price > 500) return false; // חייב מחיר!
  if(!chain) return false;

  const low = name.toLowerCase();
  // חסימה מוחלטת של זבל
  if(low.includes("קופון")) return false;
  if(low.includes("שובר")) return false;
  if(low.includes("גיפט")) return false;
  if(low.includes("תלוש")) return false;
  if(low.includes("דולצה")) return false;
  if(low.includes("1+1")) return false;
  if(low.includes("1 + 1")) return false;
  if(low.includes("השני")) return false;
  if(low.includes("שני ב-")) return false;

  return true;
}

function cleanAndDedup(list){
  const seen = new Set();
  const out = [];
  (list || []).forEach(p => {
    if(!isValidProduct(p)) return;
    const name = p.name.trim();
    const barcode = String(p.barcode).trim();
    const chain = (p.chain || p.store).trim();
    const price = Number(p.price);
    const key = barcode + "|" + chain + "|" + name;
    if(seen.has(key)) return;
    seen.add(key);
    out.push({ name, barcode, chain, price, store: chain });
  });
  return out;
}

// ===== API - מוצרים בלבד =====

// קבלת מוצרים - עם סינון לפי חיפוש / סניף / ברקוד
app.get("/api/products", (req, res) => {
  let list = products;
  const q = (req.query.q || "").trim().toLowerCase();
  const chain = (req.query.chain || "").trim();
  const barcode = (req.query.barcode || "").trim();

  if(q) list = list.filter(p => p.name.toLowerCase().includes(q));
  if(chain && chain !== "הכל") list = list.filter(p => p.chain === chain);
  if(barcode) list = list.filter(p => p.barcode === barcode);

  const limit = parseInt(req.query.limit) || 100000;
  res.json(list.slice(0, limit));
});

// קבלת מוצר אחד לפי ברקוד - כל המחירים שלו בכל הסניפים
app.get("/api/products/:barcode", (req, res) => {
  const bc = req.params.barcode;
  const list = products.filter(p => p.barcode === bc);
  if(list.length === 0) return res.status(404).json({ ok:false, error:"barcode not found" });
  // מסדר מהזול ליקר
  list.sort((a,b) => a.price - b.price);
  res.json({ ok:true, barcode:bc, name:list[0].name, cheapest:list[0], prices:list });
});

// הכנסת מוצרים - מסנן לפני שמירה!
app.post("/api/products", (req, res) => {
  const incoming = Array.isArray(req.body) ? req.body : (req.body.products || []);
  const clean = cleanAndDedup(incoming);
  // מונע כפילויות מול מה שכבר בשרת
  const existingKeys = new Set(products.map(p => p.barcode + "|" + p.chain + "|" + p.name));
  const toAdd = clean.filter(p => !existingKeys.has(p.barcode + "|" + p.chain + "|" + p.name));
  products.push(...toAdd);
  console.log(`POST /api/products: קיבל ${incoming.length}, שמר ${toAdd.length}, דחה ${incoming.length - toAdd.length}, סה"כ בשרת: ${products.length}`);
  res.json({ ok:true, received:incoming.length, saved:toAdd.length, rejected:incoming.length - toAdd.length, total:products.length });
});

// ניקוי כל המוצרים - להרצה מחדש
app.delete("/api/products", (req, res) => {
  const before = products.length;
  products = [];
  res.json({ ok:true, cleared:before });
});

// סטטיסטיקה - כמה מוצרים יש, לפי סניף
app.get("/api/stats", (req, res) => {
  const byChain = {};
  products.forEach(p => { byChain[p.chain] = (byChain[p.chain]||0)+1; });
  // כמה ברקודים ייחודיים
  const barcodes = new Set(products.map(p => p.barcode)).size;
  res.json({ ok:true, totalProducts:products.length, uniqueBarcodes:barcodes, byChain });
});

// בריאות - לבדוק שהשרת חי
app.get("/api/health", (req, res) => {
  res.json({ ok:true, products:products.length, time:new Date().toISOString() });
});

// דף הבית - מחזיר את index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ★ חסימה: מי שמנסה לשלוח מבצעים / קופונים מקבל שגיאה ברורה
app.post("/api/promotions", (req, res) => {
  res.status(400).json({ ok:false, error:"promotions disabled - only products with barcode + price. Use POST /api/products" });
});
app.get("/api/promotions", (req, res) => {
  res.json([]);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SUPER PRICE server running on port ${PORT}`);
  console.log(`חוק: רק מוצר עם ברקוד + מחיר`);
});
