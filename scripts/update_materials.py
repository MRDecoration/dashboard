#!/usr/bin/env python3
"""
يجمع أسعار مواد البناء الرسمية يومياً ويحفظها في materials.json
المصدر: بوابة الأسعار المحلية والعالمية التابعة لمركز المعلومات ودعم اتخاذ القرار بمجلس الوزراء،
كما ينشرها موقع مصراوي يومياً في تقرير «أسعار الحديد والأسمنت اليوم ... (موقع رسمي)».
"""
import html, json, re, sys, urllib.parse, urllib.request
from datetime import datetime, timezone, timedelta

BASE = "https://www.masrawy.com"
TAG = BASE + "/tag/135514/" + urllib.parse.quote("أسعار-الحديد")
OUT = sys.argv[1] if len(sys.argv) > 1 else "materials.json"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Accept-Language": "ar,en;q=0.8"}

AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩٫٬", "0123456789.,")

def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read().decode("utf-8", "ignore")

def text_of(page):
    page = re.sub(r"(?is)<(script|style).*?</\1>", " ", page)
    page = re.sub(r"(?i)<br\s*/?>|</p>|</li>|</div>", "\n", page)
    t = html.unescape(re.sub(r"<[^>]+>", " ", page))
    return re.sub(r"[ \t ]+", " ", t).translate(AR_DIGITS)

def latest_articles(n=4):
    page = get(TAG)
    found = []
    for m in re.finditer(r'href="(/news/news_economy/details/(\d{4})/(\d{1,2})/(\d{1,2})/(\d+)/([^"#]*))', page, re.I):
        slug = urllib.parse.unquote(m.group(6))
        if "الحديد" in slug and "الأسمنت" in slug and "رسمي" in slug:
            found.append((int(m.group(5)), BASE + m.group(1), f"{m.group(2)}-{int(m.group(3)):02d}-{int(m.group(4)):02d}"))
    uniq = sorted(set(found), reverse=True)
    if not uniq:
        raise SystemExit("لم يتم العثور على تقرير الأسعار الرسمي")
    return uniq[:n]

LINE = re.compile(r"(?:سعر\s+)?(?:طن\s+)?(الحديد\s+الاستثماري|حديد\s+[ء-ي]+(?:\s+[ء-ي]+)?|الأسمنت\s+[ء-ي]+)\s*:\s*([\d.,]+)\s*جنيه")

def parse(t):
    items, seen = [], set()
    for m in LINE.finditer(t):
        name = re.sub(r"\s+", " ", m.group(1)).strip()
        if name.startswith("الحديد الاستثماري"):
            name = "حديد استثماري (متوسط)"
        elif name.startswith("الأسمنت"):
            w = name.split(" ", 1)[1]
            name = "أسمنت " + (w[2:] if w.startswith("ال") else w)
        price = float(m.group(2).replace(",", ""))
        if name in seen or not (1000 <= price <= 500000):
            continue
        seen.add(name)
        items.append({"name": name, "unit": "طن", "price": round(price, 2)})
    return items

def daily():
    for _id, url, day in latest_articles():
        items = parse(text_of(get(url)))
        if len(items) >= 3:
            for it in items: it["src"] = "daily"
            return {"source": "بوابة الأسعار المحلية والعالمية — مركز المعلومات ودعم اتخاذ القرار بمجلس الوزراء",
                    "via": "مصراوي", "url": url, "date": day, "items": items}
    raise RuntimeError("تعذر استخراج الأسعار من التقارير الأخيرة")


def main():
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        old = {}
    errors = []
    # 1) الأسعار اليومية (حديد وأسمنت) — بوابة الأسعار بمجلس الوزراء
    try:
        d = daily()
    except Exception as e:
        errors.append(f"اليومي: {e}")
        d = {k: old.get(k) for k in ("source", "via", "url", "date")}
        d["items"] = [i for i in old.get("items", []) if i.get("src", "daily") == "daily"]
    # 2) النشرة الشهرية (طوب، بلوك، رمل، زلط، جبس) — وزارة الإسكان
    try:
        import os, sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import housing_bulletin
        b = housing_bulletin.fetch(old.get("bulletin"))
    except Exception as e:
        errors.append(f"النشرة: {e}")
        b = old.get("bulletin")
    items = d["items"] + (b["items"] if b else [])
    if not items:
        raise SystemExit("لا توجد بيانات: " + " | ".join(errors))
    cairo = datetime.now(timezone(timedelta(hours=2)))
    data = {**d, "items": items, "bulletin": b, "updated": cairo.isoformat(timespec="minutes")}
    if b:
        data["sources"] = [
            {"name": d.get("source"), "via": d.get("via"), "url": d.get("url"), "date": d.get("date"), "covers": "الحديد والأسمنت — يومياً"},
            {"name": "وزارة الإسكان — الإدارة المركزية لمواد البناء", "url": b["url"], "date": f"نشرة شهر {b.get('month') or ''}", "covers": "الطوب والبلوك والرمل والزلط والجبس — شهرياً"},
        ]
    for e in errors: print("⚠️", e)
    if old.get("items") == items and old.get("date") == data.get("date") and (old.get("bulletin") or {}).get("url") == (b or {}).get("url"):
        print("لا تغيير في الأسعار"); return
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"تم التحديث: " + ", ".join(f"{i['name']}={i['price']}" for i in items))


if __name__ == "__main__":
    main()
