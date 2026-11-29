from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import json

app = Flask(__name__)
CORS(app)

# ===== תיקון Payload Too Large =====
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50MB

# אחסון בזיכרון
PRODUCTS = []
BRANCHES = set()

# ===== קטגוריות לפי שם - מתקן את ה"אחר" =====
def get_real_category(name=""):
    n = name.lower()
    if any(x in n for x in ["בשר","עוף","שניצל","הודו","בקר","כבש","נקניק","המבורגר","סטייק"]):
        return "בשר ודגים"
    if any(x in n for x in ["דג","סלמון","טונה","סרדין","נסיכה","מושט"]):
        return "בשר ודגים"
    if any(x in n for x in ["חלב","גבינה","יוגורט","קוטג","שמנת","חמאה","לבן","אשל","מעדן"]):
        return "חלב וגבינות"
    if any(x in n for x in ["לחם","חלה","פיתה","לחמניה","בייגל","מאפה","בורקס","עוגה","קרואסון"]):
        return "לחם ומאפים"
    if any(x in n for x in ["קורנפלקס","דגני","גרנולה","שיבולת","קוואקר"]):
        return "דגני בוקר"
    if any(x in n for x in ["קולה","סודה","מים","מיץ","משקה","בירה","יין","ספרייט","פאנטה","פריגת"]):
        return "שתייה"
    if any(x in n for x in ["חטיף","במבה","ביסלי","שוקולד","סוכריה","מסטיק","ציפס","פופקורן","בייגלה","קרקר","עוגיה","וופל"]):
        return "חטיפים"
    if any(x in n for x in ["פסטה","אורז","קמח","שמן","רוטב","קטשופ","מיונז","חומוס","שימורים","שעועית","רסק"]):
        return "מזווה"
    if any(x in n for x in ["עגבניה","מלפפון","פלפל","בצל","תפוח","בננה","תפוז","ירק","פרי","גזר","חסה"]):
        return "פירות וירקות"
    if "ביצה" in n:
        return "ביצים"
    if any(x in n for x in ["גלידה","קפוא","ארטיק"]):
        return "קפואים"
    if any(x in n for x in ["סבון","שמפו","ניקיון","אקונומיקה","חיתול","נייר","ניילון","מגבת","כביסה","מרכך"]):
        return "ניקיון וטיפוח"
    if any(x in n for x in ["קפה","תה","נסקפה","קפסולה"]):
        return "קפה ותה"
    return "אחר"

def fix_product(p):
    if not isinstance(p, dict):
        return p
    name = p.get("name") or p.get("product_name") or ""
    # תיקון קטגוריה
    cat = p.get("category") or "אחר"
    if cat == "אחר" or not cat:
        p["category"] = get_real_category(name)
    # תיקון min/max מתוך prices
    prices = p.get("prices")
    if isinstance(prices, dict) and prices:
        vals = [v for v in prices.values() if isinstance(v, (int, float))]
        if vals:
            p["min"] = min(vals)
            p["max"] = max(vals)
            for b in prices.keys():
                BRANCHES.add(b)
    if p.get("branch"):
        BRANCHES.add(p["branch"])
    return p

@app.route("/")
def home():
    return jsonify({"status": "ok", "products": len(PRODUCTS)})

@app.route("/api/products", methods=["GET"])
def get_products():
    limit = request.args.get("limit", 10000, type=int)
    # לא מסננים פה לפי category/branch - האינדקס מסנן מקומית
    # כדי לא להחזיר 0 מוצרים בטעות
    return jsonify({"products": PRODUCTS[:limit], "total": len(PRODUCTS)})

@app.route("/api/products", methods=["POST"])
def add_products():
    global PRODUCTS
    try:
        data = request.get_json(force=True)
    except Exception as e:
        return jsonify({"error": "invalid json", "details": str(e)}), 400

    if isinstance(data, dict):
        new_items = data.get("products") or data.get("data") or []
        # אם שולחים clear=true - מוחק הכל קודם
        if data.get("clear"):
            PRODUCTS = []
    elif isinstance(data, list):
        new_items = data
    else:
        return jsonify({"error": "no products"}), 400

    fixed = [fix_product(p) for p in new_items]
    PRODUCTS.extend(fixed)
    return jsonify({"ok": True, "added": len(fixed), "total": len(PRODUCTS)}), 200

@app.route("/api/products/clear", methods=["POST"])
def clear_products():
    global PRODUCTS
    PRODUCTS = []
    BRANCHES.clear()
    return jsonify({"ok": True, "total": 0})

@app.route("/api/branches", methods=["GET"])
def get_branches():
    return jsonify({"branches": sorted(list(BRANCHES))})

@app.route("/api/categories", methods=["GET"])
def get_categories():
    cats = sorted(set(p.get("category", "אחר") for p in PRODUCTS))
    return jsonify({"categories": cats})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
