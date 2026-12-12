#!/usr/bin/env python3
"""
يقرأ أحدث «نشرة أسعار مواد البناء» الشهرية من موقع وزارة الإسكان المصرية (الإدارة المركزية لمواد البناء)
ويستخرج متوسط أسعار: الطوب، البلوك، الرمل، الزلط، الجبس — لأحدث شهر في النشرة.
يحتاج أداة pdftotext (حزمة poppler-utils).
"""
import json, re, subprocess, tempfile, urllib.request

API = "https://api.mhuc.gov.eg/api/"
UA = {"User-Agent": "Mozilla/5.0", "Content-Type": "application/json"}
MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]

# (نمط اسم البند في النشرة، كلمة يجب أن تظهر في الصفحة، الاسم المعروض، الوحدة)
TARGETS = [
    (r"^اسمنتي مصمت", "الف طوبة", "طوب أسمنتي مصمت 25×12×6 سم", "ألف طوبة"),
    (r"^اسمنتي مفرغ.*20×20×40", "الف طوبة", "بلوك أسمنتي مفرغ 40×20×20 سم", "ألف بلوكة"),
    (r"^اسمنتي مفرغ.*12×20×40", "الف طوبة", "بلوك أسمنتي مفرغ 40×20×12 سم", "ألف بلوكة"),
    (r"^مقاسات قياسية", "الف طوبة", "طوب طفلي 25×12×13 سم", "ألف طوبة"),
    (r"^مقاسات خاصة.*6×11×24", "الف طوبة", "طوب طفلي 24×11×6 سم", "ألف طوبة"),
    (r"^حرش$", "حرش", "رمل حرش", "م³"),
    (r"^ناعم$", "حرش", "رمل ناعم", "م³"),
    (r"^عادة$", "مخصوص", "زلط عادة", "م³"),
    (r"^مخصوص$", "مخصوص", "زلط مخصوص", "م³"),
    (r"^فينو$", "مخصوص", "زلط فينو", "م³"),
    (r"^جبس فاخر", "مكلسن", "جبس فاخر", "طن"),
    (r"^مكلسن", "مكلسن", "جبس مكلسن", "طن"),
]
UNITS = re.compile(r"^(?:الف طوبة|ألف طوبة|م3|م٣|طن|كجم|م2|لتر)\s*")
BIDI = re.compile("[‎‏‪-‮⁦-⁩﻿]")
NUM = r"\d+(?:\.\d+)?"


def api(path, body):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode(), headers=UA, method="POST")
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


def latest_bulletin():
    """يرجع (العنوان، رابط PDF) لأحدث نشرة شهرية من صفحة «نشرة أسعار مواد البناء»"""
    page = api("PgPage/GetPageByUniqueUrl", {"langId": 1, "term": "نشرة_أسعار_مواد_البناء"})["data"][0]
    secs = api("PgSection/GetAllBy", {"pageNumber": 0, "pageSize": 0, "numberOfPages": 0, "isPaging": False, "langId": 1,
                                       "isSearch": False, "searchFilter": {"langId": 1, "term": "string"}, "pageId": page["id"]})
    s = json.dumps(secs, ensure_ascii=False)
    for m in re.finditer(r'"toLinkUrl": "([^"]+\.pdf)"', s):
        titles = re.findall(r'"(?:title|name)": "([^"]{3,150})"', s[m.end():m.end() + 1200])
        t = titles[0].strip() if titles else ""
        if re.match(r"^نشرة\s+أسعار\s+مواد\s+البناء\s+عن\s+شهر", t):
            return t, m.group(1)
    raise RuntimeError("لم يتم العثور على رابط النشرة الشهرية")


def clean(line):
    return re.sub(r"[ \t]+", " ", BIDI.sub("", line)).strip()


def parse_rows(text):
    """يرجع قائمة (اسم البند، [الأرقام من الأحدث للأقدم]، نص الصفحة)"""
    rows = []
    for page in text.split("\f"):
        lines = [clean(l) for l in page.split("\n")]
        pending = None
        for l in lines:
            m = re.match(rf"^((?:{NUM} ){{0,}}{NUM})(?:\s+(.*))?$", l)
            if m:
                nums = [float(x) for x in m.group(1).split()]
                label = UNITS.sub("", (m.group(2) or "").strip()).strip()
                if label:
                    rows.append((label, nums, page)); pending = None
                else:
                    pending = [nums, 0]
                continue
            if pending:
                pending[1] += 1
                label = UNITS.sub("", l).strip()
                if label and not re.match(r"^\d", label):
                    rows.append((label, pending[0], page)); pending = None
                elif pending[1] >= 3:
                    pending = None
    return rows


def extract(pdf_path):
    text = subprocess.run(["pdftotext", "-layout", pdf_path, "-"], capture_output=True, check=True).stdout.decode("utf-8", "ignore")
    rows = parse_rows(text)
    items, month = [], None
    for pat, page_kw, name, unit in TARGETS:
        for label, nums, page in rows:
            if re.search(pat, label) and page_kw in page:
                if not 1 <= len(nums) <= 12:
                    continue
                price = nums[0]
                if not 10 <= price <= 1_000_000:
                    continue
                month = max(month or 0, len(nums))
                items.append({"name": name, "unit": unit, "price": price, "src": "bulletin"})
                break
    return items, (MONTHS[month - 1] if month else None)


def fetch(cache=None):
    """يرجع dict فيه العنوان والرابط والشهر والبنود. يعيد استخدام الكاش لو الرابط لم يتغير."""
    title, url = latest_bulletin()
    if cache and cache.get("url") == url and cache.get("items"):
        return cache
    with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=180) as r:
            f.write(r.read())
        f.flush()
        items, month = extract(f.name)
    if len(items) < 5:
        raise RuntimeError(f"تم استخراج {len(items)} بنود فقط من النشرة")
    return {"title": title, "url": url, "month": month, "items": items}


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        items, month = extract(sys.argv[1])
        print(month); print(json.dumps(items, ensure_ascii=False, indent=1))
    else:
        print(json.dumps(fetch(), ensure_ascii=False, indent=1))
