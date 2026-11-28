import express from "express";
import cors from "cors";
import cron from "node-cron";
import fs from "fs";
import { XMLParser } from "fast-xml-parser";

const app = express();
app.use(cors());
app.use(express.json());

// ===== כל הרשתות - כל המוצרים =====
const SOURCES = [
  { chain: "רמי לוי", priceUrl: "https://prices.rami-levy.co.il/PriceFull.xml", promoUrl: "https://prices.rami-levy.co.il/PromoFull.xml" },
  { chain: "שופרסל דיל", priceUrl: "https://prices.shufersal.co.il/PriceFull.xml", promoUrl: "https://prices.shufersal.co.il/PromoFull.xml" },
  { chain: "יוחננוף", priceUrl: "https://prices.yochananof.co.il/PriceFull.xml", promoUrl: "https://prices.yochananof.co.il/PromoFull.xml" },
  { chain: "ויקטורי", priceUrl: "https://prices.victory.co.il/PriceFull.xml", promoUrl: "https://prices.victory.co.il/PromoFull.xml" },
  { chain: "אושר עד", priceUrl: "https://prices.osher-ad.co.il/PriceFull.xml", promoUrl: "https://prices.osher-ad.co.il/PromoFull.xml" },
  { chain: "קרפור", priceUrl: "https://prices.carrefour.co.il/PriceFull.xml", promoUrl: "https://prices.carrefour.co.il/PromoFull.xml" },
  { chain: "חצי חינם", priceUrl: "https://prices.hetzi-hinam.co.il/PriceFull.xml", promoUrl: "https://prices.hetzi-hinam.co.il/PromoFull.xml" },
  { chain: "טיב טעם", priceUrl: "https://prices.tivtaam.co.il/PriceFull.xml", promoUrl: "https://prices.tivtaam.co.il/PromoFull.xml" },
];

// DB בזיכרון + בקובץ: barcode -> {barcode, name, manufacturer, prices:{}, promos:[], image}
let DB = {};
let META = { lastCollect: null, total: 0, totalPromos: 0, status: "not-collected" };
if (fs.existsSync("db.json")) {
  try { DB = JSON.parse(fs.readFileSync("db.json", "utf8")); } catch {}
}
if (fs.existsSync("meta.json")) {
  try { META = JSON.parse(fs.readFileSync("meta.json", "utf8")); } catch {}
}

function save() {
  fs.writeFileSync("db.json", JSON.stringify(DB));
  fs.writeFileSync("meta.json", JSON.stringify(META));
}

// תמונה לפי ברקוד - מ-Open Food Facts, אם אין - תמונת ברירת מחדל
async function getImage(barcode) {
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, { signal: AbortSignal.timeout(3000) });
    const j = await res.json();
    if (j.product?.image_url) return j.product.image_url;
  } catch {}
  return `https://picsum.photos/seed/${barcode}/400/300`;
}

async function collectAll() {
  console.log("🚀 מתחיל איסוף - כל הרשתות - כל המוצרים");
  META.status = "collecting";
  save();
  const parser = new XMLParser({ ignoreAttributes: false });
  let totalPromos = 0;

  for (const src of SOURCES) {
    try {
      console.log(`📡 ${src.chain} - PriceFull.xml...`);
      const res = await fetch(src.priceUrl, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) { console.log(`❌ ${src.chain} - ${res.status}`); continue; }
      const xml = await res.text();
      const parsed = parser.parse(xml);
      // PriceFull מבנה: Root > Items > Item
      let items = parsed?.Root?.Items?.Item || parsed?.root?.Items?.Item || parsed?.Items?.Item || [];
      if (!Array.isArray(items)) items = [items];
      console.log(`✅ ${src.chain} - ${items.length} מוצרים`);
      for (const it of items) {
        const code = String(it.ItemCode || it.Code || "").trim();
        const name = String(it.ItemName || it.Name || "").trim();
        const price = parseFloat(it.ItemPrice || it.Price || 0);
        const manufacturer = String(it.ManufacturerName || it.Manufacturer || "").trim();
        if (!code || !name || !price) continue;
        if (!DB[code]) {
          DB[code] = { barcode: code, name, manufacturer, prices: {}, promos: [], image: `https://picsum.photos/seed/${code}/400/300` };
        }
        DB[code].prices[src.chain] = price;
        DB[code].name = name;
      }
      // מבצעים
      try {
        console.log(`🔥 ${src.chain} - PromoFull.xml...`);
        const pres = await fetch(src.promoUrl, { signal: AbortSignal.timeout(60000) });
        if (pres.ok) {
          const pxml = await pres.text();
          const pparsed = parser.parse(pxml);
          let promos = pparsed?.Root?.Promotions?.Promotion || pparsed?.Promotions?.Promotion || [];
          if (!Array.isArray(promos)) promos = [promos];
          for (const pr of promos) {
            const desc = pr.PromotionDescription || pr.Description || "מבצע";
            let pItems = pr.PromotionItems?.Item || pr.Items?.Item || [];
            if (!Array.isArray(pItems)) pItems = [pItems];
            for (const pi of pItems) {
              const code = String(pi.ItemCode || "").trim();
              if (!code) continue;
              if (!DB[code]) DB[code] = { barcode: code, name: "", manufacturer: "", prices: {}, promos: [], image: `https://picsum.photos/seed/${code}/400/300` };
              const full = `${desc} (${src.chain})`;
              if (!DB[code].promos.includes(full)) DB[code].promos.push(full);
            }
          }
          totalPromos += promos.length;
          console.log(`✅ ${src.chain} - ${promos.length} מבצעים`);
        }
      } catch (e) { console.log(`⚠️ ${src.chain} מבצעים - ${e.message}`); }
      save();
    } catch (e) { console.log(`❌ ${src.chain} - ${e.message}`); }
  }

  META.lastCollect = new Date().toISOString();
  META.total = Object.keys(DB).length;
  META.totalPromos = totalPromos;
  META.status = "done";
  save();
  console.log(`🎉 סיים! ${META.total} מוצרים - כולם!`);
}

// ===== API שהאתר ישתמש בו =====
app.get("/", (req, res) => res.json({ ok: true, ...META, message: "שרת מחירים אמיתיים - כל המוצרים" }));

// כל המוצרים - עם חיפוש ודפדוף
app.get("/api/products", (req, res) => {
  const q = (req.query.q || "").toLowerCase();
  const chain = req.query.chain || "";
  const limit = Math.min(parseInt(req.query.limit || "100"), 500);
  const offset = parseInt(req.query.offset || "0");
  let all = Object.values(DB).filter(p => p.name);
  if (q) all = all.filter(p => p.name.toLowerCase().includes(q) || p.barcode.includes(q) || (p.manufacturer || "").toLowerCase().includes(q));
  if (chain) all = all.filter(p => p.prices[chain]);
  // מבצעים קודם, אחר כך הכי זול
  all.sort((a, b) => {
    const ap = a.promos.length ? 0 : 1; const bp = b.promos.length ? 0 : 1;
    if (ap !== bp) return ap - bp;
    return Math.min(...Object.values(a.prices)) - Math.min(...Object.values(b.prices));
  });
  res.json({ total: all.length, products: all.slice(offset, offset + limit), meta: META });
});

// מוצר אחד + תמונה אמיתית
app.get("/api/product/:barcode", async (req, res) => {
  const p = DB[req.params.barcode];
  if (!p) return res.status(404).json({ error: "not found" });
  // מנסה להביא תמונה אמיתית אם עדיין אין
  if (p.image.includes("picsum")) {
    p.image = await getImage(p.barcode);
    save();
  }
  res.json(p);
});

// מבצעים בלבד
app.get("/api/deals", (req, res) => {
  const deals = Object.values(DB).filter(p => p.name && p.promos.length).slice(0, 100);
  res.json({ total: deals.length, deals });
});

// הפעלת איסוף ידני
app.post("/api/collect", async (req, res) => {
  collectAll();
  res.json({ ok: true, message: "איסוף התחיל ברקע" });
});

// איסוף אוטומטי כל יום ב-04:00
cron.schedule("0 4 * * *", () => {
  console.log("⏰ 04:00 - איסוף אוטומטי");
  collectAll();
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ שרת רץ על פורט ${PORT}`);
  if (!META.lastCollect) {
    console.log("אין נתונים - מריץ איסוף ראשוני...");
    collectAll();
  }
});