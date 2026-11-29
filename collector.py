import requests, gzip, xml.etree.ElementTree as ET, time

SERVER = "https://super-price-server.onrender.com/api/upload"
URL = "https://prices.shufersal.co.il/File.aspx?FileName=PriceFull&Type=1&StoreId=0"

print("מוריד...")
r = requests.get(URL, timeout=120)
print("גודל קובץ:", len(r.content))
try:
    data = gzip.decompress(r.content)
    print("אחרי פתיחת gzip:", len(data))
except:
    data = r.content
    print("לא היה gzip")

print("ראש הקובץ:", data[:500])

root = ET.fromstring(data)
items = root.findall(".//Item")
print(f"נמצאו {len(items)} Item ב-XML")

products = []
for item in items:
    try:
        def get(*names):
            for n in names:
                el = item.find(n)
                if el is not None and el.text:
                    return el.text.strip()
            return ""
        name = get("ItemNm", "ItemName", "Name")
        price = get("ItemPrice", "Price")
        barcode = get("ItemCode", "Barcode", "Item_Code")
        manuf = get("ManufacturerName", "Manufacturer")
        if name and price:
            products.append({"name": name, "price": float(price), "barcode": barcode, "manufacturer": manuf, "store": "שופרסל דיל", "chain": "שופרסל דיל"})
    except:
        pass

print(f"סה״כ מוצרים תקינים: {len(products)}")
if products:
    print("דוגמה:", products[0])
else:
    print("!!! 0 מוצרים - תצלם לי את 'ראש הקובץ'")
    exit()

print(f"מעלה {len(products)} מוצרים...")
for i in range(0, len(products), 500):
    chunk = products[i:i+500]
    resp = requests.post(SERVER, json={"products": chunk}, timeout=60)
    print(f"Chunk {i//500+1} - {resp.status_code} - {resp.text[:200]}")
    time.sleep(0.3)
print("Done!")
