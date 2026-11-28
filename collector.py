import requests, gzip, xml.etree.ElementTree as ET

RENDER = "https://super-price-server.onrender.com"

CHAINS = [
    ("רמי לוי", "https://prices.rami-levy.co.il/PriceFull.xml"),
    ("שופרסל דיל", "https://prices.shufersal.co.il/File/PriceFull?StoreId=001"),
    ("יוחננוף", "https://prices.yochananof.co.il/PriceFull.xml"),
    ("ויקטורי", "https://prices.victory.co.il/PriceFull.xml"),
]

DB = {}

for chain, url in CHAINS:
    print(f"📡 {chain}...", flush=True)
    try:
        r = requests.get(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0'}, timeout=120)
        print(f"   סטטוס: {r.status_code} גודל: {len(r.content)}", flush=True)
        if r.status_code != 200:
            continue
        data = gzip.decompress(r.content) if r.content[:2] == b'\x1f\x8b' else r.content
        root = ET.fromstring(data)
        n = 0
        for item in root.findall(".//Item"):
            code = (item.findtext("ItemCode") or "").strip()
            name = (item.findtext("ItemName") or "").strip()
            try:
                price = float(item.findtext("ItemPrice") or 0)
            except:
                price = 0
            if not code or not name or not price:
                continue
            if code not in DB:
                DB[code] = {"barcode": code, "name": name, "manufacturer": (item.findtext("ManufacturerName") or "").strip(), "prices": {}, "promos": [], "image": ""}
            DB[code]["prices"][chain] = price
            n += 1
        print(f"✅ {chain} - {n} מוצרים", flush=True)
    except Exception as e:
        print(f"❌ {chain} - {e}", flush=True)

print(f"🚀 מעלה {len(DB)} מוצרים אמיתיים ל-Render...", flush=True)
res = requests.post(f"{RENDER}/api/upload", json={"products": DB}, timeout=120)
print(res.json(), flush=True)
print("סיימתי!", flush=True)
