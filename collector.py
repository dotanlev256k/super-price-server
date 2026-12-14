import json
import os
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
    # --- חדשות ---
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

def _to_list(stores):
    """ממיר כל סוג חזרה של get_stores לרשימה רגילה"""
    if stores is None:
        return []
    if isinstance(stores, list):
        return stores
    if hasattr(stores, "stores"):
        try:
            return list(stores.stores)
        except Exception:
            pass
    if hasattr(stores, "data"):
        try:
            return list(stores.data)
        except Exception:
            pass
    try:
        return list(stores)
    except Exception:
        return []

def _to_list_prices(prices):
    """ממיר כל סוג חזרה של get_prices לרשימה"""
    if prices is None:
        return []
    if isinstance(prices, list):
        return prices
    if hasattr(prices, "prices"):
        try:
            return list(prices.prices)
        except Exception:
            pass
    if hasattr(prices, "data"):
        try:
            return list(prices.data)
        except Exception:
            pass
    try:
        return list(prices)
    except Exception:
        return []

def fetch_chain(name, info):
    """מוריד מחירים לרשת אחת - מנסה slug ואז code"""
    stores = []
    for slug in info["slugs"]:
        try:
            s = _to_list(get_stores(chain=slug))
            if s:
                stores = s
                break
        except Exception as e:
            log.warning(f"{name} slug {slug} failed: {e}")
    if not stores:
        try:
            stores = _to_list(get_stores(chain=info["code"]))
        except Exception as e:
            log.warning(f"{name} code failed: {e}")

    if not stores:
        log.warning(f"❌ {name}: 0 סניפים")
        return name, []

    store = stores[0]
    prices = []
    try:
        prices = _to_list_prices(get_prices(chain=info["slugs"][0], store=store))
    except Exception:
        try:
            prices = _to_list_prices(get_prices(chain=info["code"], store=store))
        except Exception as e:
            log.warning(f"❌ {name}: prices failed: {e}")
            return name, []

    items = []
    for p in prices:
        try:
            # p יכול להיות dict או אובייקט
            if isinstance(p, dict):
                barcode = str(p.get("ItemCode") or p.get("item_code") or p.get("barcode") or "").strip()
                price = p.get("ItemPrice") or p.get("item_price") or p.get("price")
                pname = str(p.get("ItemName") or p.get("item_name") or "").strip()
            else:
                barcode = str(getattr(p, "ItemCode", "") or getattr(p, "item_code", "") or getattr(p, "barcode", "") or "").strip()
                price = getattr(p, "ItemPrice", None) or getattr(p, "item_price", None) or getattr(p, "price", None)
                pname = str(getattr(p, "ItemName", "") or getattr(p, "item_name", "") or "").strip()
            if not barcode or price is None:
                continue
            items.append({
                "barcode": barcode,
                "name": pname,
                "price": float(price),
                "chain": name,
                "store": str(getattr(store, "name", "") or ""),
            })
        except Exception:
            continue

    log.info(f"✅ {name}: {len(items)} מוצרים מ-{len(stores)} סניפים")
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
        json.dump({
            "updated": time.strftime("%Y-%m-%d %H:%M"),
            "total": len(final),
            "chains": results,
        }, f, ensure_ascii=False, indent=2)

    log.info(f"סיום ב-{int(time.time()-start)} שניות")

if __name__ == "__main__":
    main()
