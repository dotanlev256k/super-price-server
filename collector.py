import israeli_prices as ilp
import requests

RENDER = "https://super-price-server.onrender.com"
DB = {}

CHAINS = [
    ("shufersal", "שופרסל דיל"),
    ("rami-levy", "רמי לוי"),
    ("yochananof", "יוחננוף"),
    ("victory", "ויקטורי"),
    ("osher-ad", "אושר עד"),
]

def get(d, *names):
    for n in names:
        if n in d and d[n] not in (None, ""):
            return d[n]
    return ""

for chain_id, chain_he in CHAINS:
    print(f"📡 {chain_he}...", flush=True)
    try:
        prices = ilp.get_prices(chain_id, store_id="001")
        print(f"   קיבלתי {len(prices.items)} מוצרים", flush=True)
        n = 0
        for item in prices.items:
            # לוקח את כל השדות איך שהם באמת נקראים בספרייה
            try:
                d = item.model_dump()
            except:
                d = vars(item)
            code = str(get(d, "item_code", "code", "itemCode", "barcode"))
            name = str(get(d, "item_name", "name", "itemName", "product_name"))
            manuf = str(get(d, "manufacturer_name", "manufacturer", "manufacturerName", "brand"))
            try:
                price = float(get(d, "price", "item_price", "itemPrice") or 0)
            except:
                price = 0
            if not code or not name or not price:
                continue
            if code not in DB:
                DB[code] = {"barcode": code, "name": name, "manufacturer": manuf, "prices": {}, "promos": [], "image": ""}
            DB[code]["prices"][chain_he] = price
            n += 1
        print(f"✅ {chain_he} - {n} מוצרים נשמרו", flush=True)
    except Exception as e:
        print(f"❌ {chain_he} - {e}", flush=True)

print(f"🚀 מעלה {len(DB)} מוצרים אמיתיים...", flush=True)
if len(DB) > 0:
    res = requests.post(f"{RENDER}/api/upload", json={"products": DB}, timeout=120)
    print(res.text[:500], flush=True)
else:
    print("אין מוצרים - לא מעלה", flush=True)
print("סיימתי!", flush=True)
