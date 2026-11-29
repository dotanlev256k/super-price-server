# -*- coding: utf-8 -*-
import time, requests
import israeli_prices as ilp
SERVER = "https://super-price-server.onrender.com/api/upload"
print("מביא קבצים משופרסל...")
refs = ilp.list_files("shufersal", file_type=ilp.FileType.PRICE_FULL, limit=1)
print(refs[0])
payload = ilp.download(refs[0])
price_file = ilp.parse(payload)
print(f"נמצאו {len(price_file.items)} מוצרים")
products = []
for item in price_file.items:
    if item.name and item.price:
        products.append({"name": item.name, "price": float(item.price), "barcode": str(item.code) if item.code else "", "manufacturer": item.manufacturer or "", "store": "שופרסל דיל", "chain": "שופרסל דיל"})
print(f"תקינים: {len(products)}")
if products:
    print(products[0])
CHUNK = 200
for i in range(0, len(products), CHUNK):
    chunk = products[i:i+CHUNK]
    try:
        resp = requests.post(SERVER, json={"products": chunk}, timeout=60)
        print(f"Chunk {i//CHUNK+1} - {resp.status_code} - {resp.text[:200]}")
    except Exception as e:
        print(f"Chunk {i//CHUNK+1} - שגיאה: {e}")
    time.sleep(0.3)
print("Done!")
