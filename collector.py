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

# העלאה בחלקים של 2000 - כדי לא להעמיס על השרת
items = list(DB.items())
print(f"Uploading {len(items)} products in chunks...", flush=True)
for i in range(0, len(items), 2000):
    chunk = dict(items[i:i+2000])
    try:
        res = requests.post(f"{RENDER}/api/upload", json={"products": chunk}, timeout=120)
        print(f"Chunk {i//2000+1} - {res.status_code} - {res.text[:200]}", flush=True)
    except Exception as e:
        print(f"Chunk {i//2000+1} FAIL - {e}", flush=True)
print("Done!", flush=True)
