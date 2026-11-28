from flask import Flask, jsonify
from flask_cors import CORS
import threading, time

try:
    import israeli_prices as ilp
    HAS_LIB = True
except:
    HAS_LIB = False

app = Flask(__name__)
CORS(app)

products = []
per_store = {}
last_collect = None

CHAINS = ["shufersal", "rami-levy", "yochananof", "osher-ad", "victory", "hatzi-hinam", "tiv-taam", "carrefour"]

def collect():
    global products, per_store, last_collect
    print("מתחיל איסוף אמיתי...")
    all_products = []
    per_store = {}
    if not HAS_LIB:
        print("אין ספרייה - ממתין")
        return
    for chain in CHAINS:
        try:
            print(f"מושך {chain}...")
            # מושך סניף אחד לדוגמה לכל רשת - כל סניף זה PriceFull מלא
            stores = ilp.get_stores(chain)
            if not stores:
                continue
            # לוקח 3 סניפים ראשונים כדי לא להעמיס
            for s in stores[:3]:
                try:
                    pf = ilp.get_prices(chain, store_id=s.store_id)
                    for item in pf.items[:2000]:
                        all_products.append({
                            "name": str(item.name),
                            "price": float(item.price),
                            "store": chain,
                            "branch": str(s.name) if hasattr(s, 'name') else str(s.store_id),
                            "city": str(getattr(s, 'city', '')),
                            "barcode": str(item.barcode),
                            "promo": ""
                        })
                    print(f"{chain} - {s.store_id} - {len(pf.items)} מוצרים")
                    break
                except Exception as e:
                    print(f"שגיאה בסניף {chain}: {e}")
                    continue
            per_store[chain] = len([p for p in all_products if p['store']==chain])
        except Exception as e:
            print(f"שגיאה ברשת {chain}: {e}")
            per_store[chain] = 0
    if len(all_products) > 0:
        products = all_products
        last_collect = time.strftime("%Y-%m-%dT%H:%M:%S")
        print(f"סהכ נאספו {len(products)} מוצרים אמיתיים!")

@app.route('/')
def home():
    return jsonify({
        "ok": True,
        "lastCollect": last_collect,
        "total": len(products),
        "totalPromos": 0,
        "status": "done - REAL" if len(products)>0 else "collecting - real data",
        "message": "מחירים אמיתיים מקבצי PriceFull" if len(products)>0 else "אוסף נתונים אמיתיים מהסופרים... תרענן בעוד דקה",
        "perStore": per_store,
        "stores": CHAINS,
        "products": products[:500]
    })

@app.route('/prices')
def prices():
    page = int(__import__('flask').request.args.get('page', 1))
    per = 100
    return jsonify({"total": len(products), "page": page, "products": products[(page-1)*per:page*per]})

@app.route('/collect')
def trigger():
    threading.Thread(target=collect, daemon=True).start()
    return jsonify({"ok": True, "message": "איסוף התחיל"})

def loop():
    while True:
        collect()
        time.sleep(3600)

if __name__ == '__main__':
    threading.Thread(target=loop, daemon=True).start()
    import os
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 10000)))