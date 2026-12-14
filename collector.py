"""
collector.py - מלא - 26 סופרים
תיקון סופי: שומר תמיד ליד הקובץ עצמו, לא לפי תיקיית ה-CMD
הרצה: python collector.py
מתוקן ל-v30 - עובד גם באוטומציה (GitHub Actions)
"""
import json
import os
import sys
import tempfile
import time
import traceback
from datetime import date
from collections import Counter

# === התיקון החשוב - שומר ליד הקובץ עצמו ===
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# אם הרצת מ-System32, זה עדיין ישמור ליד collector.py על הדסקטופ
print(f"תיקיית הקובץ: {BASE_DIR}", flush=True)

CHAINS = {
    "אושר עד":     {"slugs": ["osher-ad"], "code": "7290103152017"},
    "חצי חינם":   {"slugs": ["hatzi-hinam"], "code": "7290700100008"},
    "רמי לוי":     {"slugs": ["rami-levy"], "code": "7290058140886"},
    "שופרסל":     {"slugs": ["shufersal"], "code": "7290027600007"},
    "ויקטורי":     {"slugs": ["victory"], "code": "7290696200003"},
    "יוחננוף":     {"slugs": ["yochananof"], "code": "7290803800003"},
    "טיב טעם":     {"slugs": ["tiv-taam"], "code": "7290873255550"},
    "AM:PM":       {"slugs": ["dor-alon"], "code": "7290492000005"},
    "קינג סטור":   {"slugs": ["king-store"], "code": "7290058108879"},
    "מחסני השוק":  {"slugs": ["mahsanei-hashuk"], "code": "7290661400001"},
    "ברקת":        {"slugs": ["super-bareket"], "code": "7290875100001"},
    "פרש מרקט":   {"slugs": ["fresh-market"], "code": "7290876100000"},
    "קרפור":          {"slugs": ["carrefour"], "code": "7290055700007"},
    "קשת טעמים":     {"slugs": ["keshet-teamim"], "code": "7290785400000"},
    "ח. כהן":         {"slugs": ["het-cohen"], "code": "7290455000004"},
    "סטופ מרקט":     {"slugs": ["stop-market"], "code": "7290639000004"},
    "סאלח דבאח":     {"slugs": ["salach-dabach"], "code": "7290526500006"},
    "סופר יודה":     {"slugs": ["super-yuda"], "code": "7290058177776"},
    "מעיין 2000":    {"slugs": ["maayan-2000"], "code": "7290058159628"},
    "שפע ברכת השם":  {"slugs": ["shefa-birkat-hashem"], "code": "7290058134977"},
    "שוק העיר":      {"slugs": ["shuk-hayir"], "code": "7290058148776"},
    "סופר ספיר":     {"slugs": ["super-sapir"], "code": "7290058156016"},
    "זול ובגדול":    {"slugs": ["zol-vebegadol"], "code": "7290058173198"},
    "סיטי מרקט":     {"slugs": ["city-market"], "code": "7290058266241"},
    "משנת יוסף":     {"slugs": ["meshnat-yosef"], "code": "7290058289400"},
    "פוליצר":        {"slugs": ["politzer"], "code": "7291059100008"},
}

STORE_IDS_TO_TRY = [
    "001", "002", "003", "004", "005", "006", "007", "008", "009", "010",
    "011", "012", "013", "014", "015", "016", "017", "018", "019", "020",
    "021", "022", "023", "024", "025", "026", "027", "028", "029", "030",
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12",
    "101", "102", "103", "104", "105", "106", "107", "108", "109", "110",
    "1001", "1002", "0001", "0002", "0011", "0012", "501", "502",
]

def log(msg):
    print(msg, flush=True)

def write_json_safe(filename, data):
    # תמיד שומר ליד collector.py - לא ב-System32
    full_path = os.path.join(BASE_DIR, filename)
    for attempt in range(3):
        try:
            fd, tmp_path = tempfile.mkstemp(dir=BASE_DIR, prefix=filename + ".", suffix=".tmp")
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
            except Exception:
                try: os.remove(tmp_path)
                except: pass
                raise
            os.replace(tmp_path, full_path)
            try:
                size_mb = os.path.getsize(full_path) / 1024 / 1024
                log(f"נשמר {filename} ✅ ({len(data)} מוצרים, {size_mb:.1f} מגה) -> {full_path}")
            except:
                log(f"נשמר {filename} ✅ ({len(data)} מוצרים)")
            return True
        except PermissionError as e:
            log(f"  ⚠️ ניסיון {attempt+1}/3 - הקובץ נעול: {e}")
            time.sleep(1)
            if attempt == 2:
                alt = os.path.join(BASE_DIR, filename.replace(".json", "_new.json"))
                try:
                    with open(alt, "w", encoding="utf-8") as f:
                        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
                    log(f"נשמר לקובץ חלופי: {alt}")
                    return True
                except Exception as e2:
                    log(f"  ❌ גם קובץ חלופי נכשל: {e2}")
                    return False
        except Exception as e:
            log(f"  ❌ שגיאה בכתיבת {filename}: {e}")
            return False
    return False

def get_store_ids(ilp, slug):
    try:
        stores = ilp.get_stores(slug)
        items = getattr(stores, "stores", None) or getattr(stores, "items", None) or stores
        ids = []
        if items:
            for it in items:
                if isinstance(it, dict):
                    sid = it.get("store_id") or it.get("store_code") or it.get("id")
                else:
                    sid = getattr(it, "store_id", None) or getattr(it, "store_code", None)
                if sid:
                    ids.append(str(sid))
        if ids:
            log(f"  נמצאו {len(ids)} חנויות: {ids[:10]}...")
            return ids + STORE_IDS_TO_TRY
    except Exception as e:
        log(f"  get_stores נכשל ({e}) - מנסה חנויות ידניות")
    return STORE_IDS_TO_TRY

def extract_products(price_file, chain_name, chain_code, store_id, today):
    out = []
    items = getattr(price_file, "items", None) or price_file
    if isinstance(items, dict):
        items = items.get("items", [])
    for it in items:
        def g(obj, *names):
            for n in names:
                if isinstance(obj, dict) and n in obj:
                    return obj.get(n)
                if hasattr(obj, n):
                    return getattr(obj, n)
            return None
        barcode = g(it, "item_code", "barcode", "gtin", "ItemCode")
        name = g(it, "item_name", "name", "ItemName")
        price = g(it, "price", "item_price", "ItemPrice")
        if not barcode or price is None:
            continue
        try:
            pf = float(price)
        except:
            continue
        if pf <= 0:
            continue
        out.append({
            "barcode": str(barcode).strip(),
            "name": str(name or "").strip(),
            "price": pf,
            "chain": chain_name,
            "chain_code": chain_code,
            "store_id": str(store_id),
            "updated": today,
        })
    return out

def main():
    log("בונה products...")
    log(f"תיקיית הקובץ (שם ישמרו 4 הקבצים): {BASE_DIR}")
    log(f"תיקיית ה-CMD (מתעלמים ממנה): {os.getcwd()}")
    import israeli_prices as ilp
    today = str(date.today())
    all_products = []
    for chain_name, info in CHAINS.items():
        log(f"\nמוריד {chain_name}...")
        slug = info["slugs"][0]
        store_ids = get_store_ids(ilp, slug)
        got = False
        tried = 0
        for store_id in store_ids:
            tried += 1
            if tried > 40:
                break
            try:
                pf = ilp.get_prices(slug, store_id=store_id)
                prods = extract_products(pf, chain_name, info["code"], store_id, today)
                if prods:
                    log(f"  ✅ {chain_name} - חנות {store_id} עובדת! +{len(prods)} מוצרים")
                    all_products.extend(prods)
                    got = True
                    break
            except Exception as e:
                err = str(e)
                if "no PriceFull" in err or "no Price" in err:
                    continue
                else:
                    log(f"  חנות {store_id}: {err}")
                    continue
        if not got:
            log(f"  ❌ {chain_name}: לא נמצאה חנות עובדת")
    if not all_products:
        log("\nERROR: לא נמצא מידע")
        return
    seen = set()
    deduped = []
    for p in all_products:
        k = f"{p['barcode']}|{p['chain']}|{p['store_id']}"
        if k in seen:
            continue
        seen.add(k)
        deduped.append(p)
    counts = Counter(p["chain"] for p in deduped)
    log("\n=== סיכום לפי רשת ===")
    for chain_name in CHAINS.keys():
        n = counts.get(chain_name, 0)
        log(f"{chain_name}: {n} מוצרים {'✅' if n>0 else '❌ חסר!'}")
    log(f"סה\"כ: {len(deduped)} מוצרים")
    NUM_FILES = 4
    total = len(deduped)
    chunk = (total + NUM_FILES - 1) // NUM_FILES
    log(f"\n✂️ מפצל ל-{NUM_FILES} קבצים של ~{chunk} מוצרים...")
    for old in ["products.json", "products1.json", "products2.json", "products3.json", "products4.json"]:
        p = os.path.join(BASE_DIR, old)
        if os.path.exists(p):
            try: os.remove(p)
            except: pass
    for i in range(NUM_FILES):
        part = deduped[i*chunk:(i+1)*chunk]
        if not part:
            continue
        write_json_safe(f"products{i+1}.json", part)
    log("הכל נשמר ✅ - תעלה את products1.json + products2.json + products3.json + products4.json ל-GitHub")

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("\n❌ שגיאה:", flush=True)
        print(e, flush=True)
        traceback.print_exc()
        try:
            with open(os.path.join(BASE_DIR, "error_log.txt"), "w", encoding="utf-8") as f:
                f.write(str(e) + "\n")
                traceback.print_exc(file=f)
        except:
            pass
    print("\n--- סיים ---", flush=True)
    # === תיקון לאוטומציה ===
    # במחשב רגיל - מבקש Enter כמו קודם
    # ב-GitHub Actions - אין מי שילחץ Enter, אז מדלגים ולא נתקעים
    is_auto = os.environ.get("CI") == "true" or os.environ.get("GITHUB_ACTIONS") == "true"
    if not is_auto:
        try:
            # רק אם יש טרמינל אינטראקטיבי באמת
            if sys.stdin.isatty():
                input("לחץ Enter כדי לסגור...")
        except:
            pass