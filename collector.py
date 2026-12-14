import json
import time
import logging
from concurrent.futures import ThreadPoolExecutor, as_completed
from israeli_prices import get_stores, get_prices

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(message)s')
log = logging.getLogger(__name__)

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
    "יינות ביתן":   {"slugs": ["yeinot-bitan"], "code": "7290055700007"},
    "מגה בעיר":      {"slugs": ["mega"], "code": "7290055700007"},
    "ניצת הדובדבן": {"slugs": ["nitzat-haduvdevan"], "code": "7290001016360"},
    "עדן טבע מרקט": {"slugs": ["eden-teva-market"], "code": "7290001006616"},
    "אניס":          {"slugs": ["anis"], "code": "7290001000000"},
    "טבע קסטל":     {"slugs": ["teva-castel"], "code": "7290001010000"},
    "שוק מהדרין":   {"slugs": ["shuk-mehadrin"], "code": "7290001020000"},
    "מרכז המזון":    {"slugs": ["merkaz-hamazon"], "code": "7290001030000"},
    "סופר דוש":     {"slugs": ["super-dosh"], "code": "7290001040000"},
    "היפר כהן":      {"slugs": ["hyper-cohen"], "code": "7290001050000"},
    "מעדני מניה":    {"slugs": ["maadanei-mania"], "code": "7290001060000"},
    "מחסני מזון":    {"slugs": ["mahsanei-mazon"], "code": "7290001070000"},
    "חביב":          {"slugs": ["haviv"], "code": "7290001080000"},
    "בום":           {"slugs": ["boom"], "code": "7290001090000"},
    "פרי חדש":       {"slugs": ["pri-chadash"], "code": "7290001100000"},
}

def _get(obj, *names):
    for n in names:
        if isinstance(obj, dict) and n in obj:
            return obj[n]
        if hasattr(obj, n):
            return getattr(obj, n)
    return None

def _to_list(x):
    if x is None:
        return []
    if isinstance(x, list):
        return x
    for attr in ("stores", "items", "data"):
        v = getattr(x, attr, None)
        if isinstance(v, list):
            return v
    try:
        return list(x)
    except Exception:
        return []

def fetch_chain(name, info):
    # 1. סניפים - נסה slug ואז code
    stores = []
    used_chain = None
    for cand in info["slugs"] + [info["code"]]:
        try:
            s = _to_list(get_stores(cand))
            if s:
                stores = s
                used_chain = cand
                break
        except Exception as e:
            log.warning(f"{name} get_stores({cand}) failed: {e}")
    if not stores:
        log.warning(f"❌ {name}: 0 סניפים")
        return name, []

    store = stores[0]
    store_id = str(_get(store, "store_id", "StoreId", "storeId", "id") or "001")
    store_name = str(_get(store, "name", "StoreName", "store_name") or "")

    # 2. מחירים - עם store_id, לא store=
    prices = []
    try:
        prices = _to_list(get_prices(used_chain, store_id=store_id))
    except Exception as e:
        log.warning(f"❌ {name}: prices failed: {e}")
        return name, []

    items = []
    for p in prices:
        try:
            barcode = str(_get(p, "item_code", "ItemCode", "barcode", "gtin") or "").strip()
            price = _get(p, "price", "ItemPrice", "item_price")
            pname = str(_get(p, "item_name", "ItemName", "name") or "").strip()
            if not barcode or price is None:
                continue
            items.append({
                "barcode": barcode,
                "name": pname,
                "price": float(price),
                "chain": name,
                "store": store_name,
            })
        except Exception:
            continue

    log.info(f"✅ {name}: {len(items)} מוצרים מ-{len(stores)} סניפים (סניף {store_id})")
    return name, items

def main():
    start = time.time()
    all_items = []
    results = {}
    with ThreadPoolExecutor(max_workers=5) as ex:
        futures = {ex.submit(fetch_chain, name, info): name for name, info in CHAINS.items()}
        for fut in as_completed(futures):
            try:
                name, items = fut.result()
            except Exception as e:
                log.warning(f"❌ {futures[fut]} קרס: {e}")
                results[futures[fut]] = 0
                continue
            results[name] = len(items)
            all_items.extend(items)

    best = {}
    for it in all_items:
        key = (it["barcode"], it["chain"])
        if key not in best or it["price"] < best[key]["price"]:
            best[key] = it

    final = list(best.values())
    log.info(f"סה״כ אחרי ניקוי: {len(final)} מוצרים")
    final.sort(key=lambda x: x["barcode"])
    n = len(final)
    chunk = (n + 3) // 4
    for i in range(4):
        part = final[i*chunk:(i+1)*chunk]
        with open(f"products{i+1}.json", "w", encoding="utf-8") as f:
            json.dump(part, f, ensure_ascii=False)
        log.info(f"products{i+1}.json: {len(part)} מוצרים")

    with open("meta.json", "w", encoding="utf-8") as f:
        json.dump({"updated": time.strftime("%Y-%m-%d %H:%M"), "total": len(final), "chains": results}, f, ensure_ascii=False, indent=2)

    log.info(f"סיום ב-{int(time.time()-start)} שניות")

if __name__ == "__main__":
    main()
