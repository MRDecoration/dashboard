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

def main():
    for _id, url, day in latest_articles():
        items = parse(text_of(get(url)))
        if len(items) >= 3:
            break
    else:
        raise SystemExit("تعذر استخراج الأسعار من التقارير الأخيرة")
    cairo = datetime.now(timezone(timedelta(hours=2)))
    data = {
        "source": "بوابة الأسعار المحلية والعالمية — مركز المعلومات ودعم اتخاذ القرار بمجلس الوزراء",
        "via": "مصراوي",
        "url": url,
        "date": day,
        "updated": cairo.isoformat(timespec="minutes"),
        "items": items,
    }
    try:
        old = json.load(open(OUT, encoding="utf-8"))
        if old.get("items") == items and old.get("date") == day:
            print("لا تغيير في الأسعار"); return
    except Exception:
        pass
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"تم التحديث ({day}): " + ", ".join(f"{i['name']}={i['price']}" for i in items))

if __name__ == "__main__":
    main()
