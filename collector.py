# pip install israeli-prices requests
import israeli_prices as ilp
import requests

RENDER = "https://super-price-server.onrender.com"
DB = {}

# רשימת רשתות - שמות כמו שהספרייה מכירה
CHAINS = [
    ("shufersal", "שופרסל דיל"),
    ("rami-levy", "רמי לוי"),
    ("yochananof", "יוחננוף"),
    ("victory", "ויקטורי"),
    ("osher-ad", "אושר עד"),
]

for chain_id, chain_he in CHAINS:
    print(f"📡 {chain_he}...", flush=True)
    try:
        # מושך מחירים של סניף 001 - זה הסניף הראשי
        prices = ilp.get_prices(chain_id, store_id="001")
        print(f"   קיבלתי {len(prices.items)} מוצרים", flush=True)
        n = 0
        for item in prices.items:
            code = str(item.item_code or "").strip()
            name = str(item.item_name or "").strip()
            try:
                price = float(item.price)
            except:
                price = 0
            if not code or not name or not price:
                continue
            if code not in DB:
                DB[code] = {"barcode": code, "name": name, "manufacturer": str(item.manufacturer_name or ""), "prices": {}, "promos": [], "image": ""}
            DB[code]["prices"][chain_he] = price
            n += 1
        print(f"✅ {chain_he} - {n} מוצרים", flush=True)
    except Exception as e:
        print(f"❌ {chain_he} - {e}", flush=True)

print(f"🚀 מעלה {len(DB)} מוצרים אמיתיים...", flush=True)
if len(DB) > 0:
    res = requests.post(f"{RENDER}/api/upload", json={"products": DB}, timeout=120)
    print(res.text[:500], flush=True)
else:
    print("אין מוצרים - לא מעלה", flush=True)
print("סיימתי!", flush=True)
