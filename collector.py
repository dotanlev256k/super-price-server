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
    print(f"Chain {chain_he}...", flush=True)
    try:
        prices = ilp.get_prices(chain_id, store_id="001")
        print(f"Got {len(prices.items)} items", flush=True)
        n = 0
        for item in prices.items:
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
        print(f"OK {chain_he} - {n} saved", flush=True)
    except Exception as e:
        print(f"FAIL {chain_he} - {e}", flush=True)

print(f"Uploading {len(DB)} products...", flush=True)
if len(DB) > 0:
    res = requests.post(f"{RENDER}/api/upload", json={"products": DB}, timeout=120)
    print(res.text[:500], flush=True)
else:
    print("No products", flush=True)
print("Done!", flush=True)
