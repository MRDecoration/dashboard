// ويدجيت «لوحتي» — لتطبيق Scriptable (آيفون / آيباد، ويظهر أيضاً على سطح مكتب الماك)
// نفس تصميم ويدجيت الأندرويد: زجاج، رسم بياني، جدول الصلوات، توقعات، مواد البناء.
// يدعم: صغير، متوسط، كبير، وويدجيت شاشة القفل.
// icon-color: deep-blue; icon-glyph: chart-line;

const CFG = __CFG__;

const OZ = 31.1034768;
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'dashboard-widget-cache.json');
const PR = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
const WX = { 0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️', 51: '🌦️', 53: '🌦️', 55: '🌧️', 61: '🌦️', 63: '🌧️', 65: '🌧️', 71: '🌨️', 73: '❄️', 75: '❄️', 80: '🌦️', 81: '🌧️', 82: '⛈️', 95: '⛈️', 96: '⛈️', 99: '⛈️' };
const wxDesc = c => c === 0 ? 'صافٍ' : c === 1 ? 'صافٍ غالباً' : c === 2 ? 'غائم جزئياً' : c === 3 ? 'غائم' : c === 45 || c === 48 ? 'ضباب' : c >= 51 && c <= 57 ? 'رذاذ' : c >= 61 && c <= 67 ? 'أمطار' : c >= 71 && c <= 77 ? 'ثلوج' : c >= 80 && c <= 82 ? 'زخات مطر' : c >= 95 ? 'عواصف رعدية' : '';
const NAMES = { USD: 'الدولار', EUR: 'اليورو', GBP: 'الإسترليني', SAR: 'الريال السعودي', AED: 'الدرهم', KWD: 'الدينار الكويتي', QAR: 'الريال القطري', EGP: 'الجنيه', JOD: 'الدينار الأردني', TRY: 'الليرة', CNY: 'اليوان', BHD: 'الدينار البحريني', OMR: 'الريال العماني' };
const FLAGS = { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', SAR: '🇸🇦', AED: '🇦🇪', KWD: '🇰🇼', QAR: '🇶🇦', EGP: '🇪🇬', JOD: '🇯🇴', TRY: '🇹🇷', CNY: '🇨🇳', BHD: '🇧🇭', OMR: '🇴🇲' };

const dg = s => CFG.digits === 'arab' ? String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(s);
const fmt = (v, d = 0) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d });
const smart = v => v == null || isNaN(v) ? '—' : fmt(v, v >= 1000 ? 0 : v >= 10 ? 2 : 4);
const t12 = (hm, ap = true) => { let [h, m] = hm.slice(0, 5).split(':').map(Number); const a = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')}${ap ? ' ' + a : ''}`; };

async function json(url) { const r = new Request(url); r.timeoutInterval = 20; return await r.loadJSON(); }

async function load() {
  let old = {};
  try { if (fm.fileExists(cachePath)) old = JSON.parse(fm.readString(cachePath)); } catch (e) { }
  const D = { ...old };
  const d = new Date(), ds = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  const jobs = [
    json('https://open.er-api.com/v6/latest/USD').then(j => { if (j.rates) D.rates = j.rates; }),
    json('https://api.gold-api.com/price/XAU').then(j => { if (j.price) { if (D.xau && D.xauDay !== ds) D.xauPrev = D.xau; D.xau = j.price; D.xauDay = ds; } }),
    json(`https://api.open-meteo.com/v1/forecast?latitude=${CFG.lat}&longitude=${CFG.lon}&current=temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=4`).then(j => { if (j.current) D.wx = j; }),
    json(`https://api.aladhan.com/v1/timings/${ds}?latitude=${CFG.lat}&longitude=${CFG.lon}&method=${CFG.method}`).then(j => { if (j.data) { D.pr = j.data.timings; D.prDay = ds; D.hijri = j.data.date.hijri; } }),
  ];
  if (CFG.materialsUrl) jobs.push((async () => {
    const r = new Request(CFG.materialsUrl); r.timeoutInterval = 20; const txt = await r.loadString();
    try { const j = JSON.parse(txt); const arr = Array.isArray(j) ? j : (j.items || []); const it = arr.filter(x => x.name && x.price != null).map(x => ({ name: x.name, unit: x.unit || '', price: Number(x.price), src: x.src || '' })); if (it.length) { D.mats = it; return; } } catch (e) { }
    const rows = txt.split(/\r?\n/).map(l => l.split(',').map(x => x.replace(/^"|"$/g, '').trim())).filter(r => r[0]);
    const num = s => { const n = parseFloat(String(s).replace(/[^\d.]/g, '')); return isNaN(n) ? null : n; };
    const items = rows.map(r => r.length >= 3 ? { name: r[0], unit: r[1], price: num(r.slice(2).join('')) } : { name: r[0], unit: '', price: num(r[1]) }).filter(x => x.price != null);
    if (items.length) D.mats = items;
  })());
  await Promise.allSettled(jobs);
  if (!D.mats) D.mats = CFG.materials || [];
  // سجل يومي للذهب والعملة الرئيسية (للرسم البياني ونسبة التغير)
  const key = CFG.currency + '/' + CFG.watch[0];
  if (!D.hist || D.hist.key !== key) D.hist = { key, g: [], f: [] };
  const usdL = D.rates && D.rates[CFG.currency];
  const push = (k, v) => { if (v == null || !isFinite(v)) return; const a = D.hist[k].filter(x => x.d !== ds); a.push({ d: ds, v }); D.hist[k] = a.slice(-14); };
  if (usdL && D.xau) push('g', D.xau / OZ * usdL * 21 / 24 * (1 + (CFG.goldPremium || 0) / 100));
  if (usdL && D.rates[CFG.watch[0]]) push('f', usdL / D.rates[CFG.watch[0]]);
  D.t = Date.now();
  try { fm.writeString(cachePath, JSON.stringify(D)); } catch (e) { }
  return D;
}

function nextPrayer(D) {
  if (!D.pr) return null;
  const now = new Date();
  for (const [k, n] of PR) { const [h, m] = D.pr[k].slice(0, 5).split(':').map(Number); const t = new Date(); t.setHours(h, m, 0, 0); if (t > now) return { k, n, t, hm: D.pr[k] }; }
  const [h, m] = D.pr.Fajr.slice(0, 5).split(':').map(Number); const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(h, m, 0, 0);
  return { k: 'Fajr', n: 'الفجر', t, hm: D.pr.Fajr };
}

/* ---------- الألوان ---------- */
const LIGHT = CFG.theme === 'light';
const TXT = new Color(LIGHT ? '#14213d' : '#ffffff');
const MUTED = new Color(LIGHT ? '#14213d' : '#ffffff', LIGHT ? 0.62 : 0.7);
const ACC = new Color(CFG.accent);
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return 0.299 * r + 0.587 * g + 0.114 * b; };
const ON_ACC = new Color(lum(CFG.accent) > 0.62 ? '#111111' : '#ffffff');
const UP = new Color('#34d399'), DOWN = new Color('#f87171');
const TILE_A = CFG.alpha == null ? 0.14 : CFG.alpha;
const TILE = LIGHT ? new Color('#ffffff', Math.min(0.85, TILE_A * 2.4 + 0.18)) : new Color('#ffffff', TILE_A * 0.75 + 0.03);
const STROKE = new Color('#ffffff', LIGHT ? 0.7 : Math.min(0.45, TILE_A + 0.12));
const RAD = Math.max(8, (CFG.radius || 22) * 0.62);

/* ---------- أدوات البناء ---------- */
function text(st, s, size, o = {}) {
  const t = st.addText(dg(s));
  t.font = o.bold ? Font.boldRoundedSystemFont(size) : o.semi ? Font.semiboldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);
  t.textColor = o.color || TXT; t.lineLimit = o.lines || 1; t.minimumScaleFactor = o.scale || 0.6;
  if (o.center) t.centerAlignText(); else if (o.left) t.leftAlignText(); else t.rightAlignText();
  return t;
}
const H = st => { const r = st.addStack(); r.layoutHorizontally(); r.centerAlignContent(); return r; };
const V = st => { const r = st.addStack(); r.layoutVertically(); return r; };
// سطر محاذي لليمين (عربي)
function rline(st, s, size, o) { const r = H(st); r.addSpacer(); text(r, s, size, o); return r; }
function tile(st, pad = 8) {
  const g = V(st);
  g.backgroundColor = TILE; g.borderColor = STROKE; g.borderWidth = 1;
  g.cornerRadius = RAD; g.setPadding(pad, pad + 2, pad, pad + 2);
  return g;
}
function chip(st, pct, size = 9) {
  if (pct == null || !isFinite(pct)) return null;
  const up = pct >= 0, c = up ? UP : DOWN;
  const s = st.addStack(); s.backgroundColor = new Color(up ? '#34d399' : '#f87171', 0.2); s.cornerRadius = size; s.setPadding(2, 6, 2, 6);
  text(s, `${up ? '▲' : '▼'} ${Math.abs(pct).toFixed(2)}%`, size, { bold: true, color: c, left: true });
  return s;
}
function spark(vals, w, h) {
  if (!vals || vals.length < 2) return null;
  const dc = new DrawContext(); dc.size = new Size(w * 2, h * 2); dc.opaque = false; dc.respectScreenScale = false;
  const lo = Math.min(...vals), hi = Math.max(...vals), rg = hi - lo || 1;
  const pts = vals.map((v, i) => new Point(4 + (w * 2 - 8) * i / (vals.length - 1), 4 + (h * 2 - 8) * (1 - (v - lo) / rg)));
  const area = new Path(); area.move(new Point(pts[0].x, h * 2)); pts.forEach(p => area.addLine(p)); area.addLine(new Point(pts[pts.length - 1].x, h * 2)); area.closeSubpath();
  dc.addPath(area); dc.setFillColor(new Color(CFG.accent, 0.22)); dc.fillPath();
  const line = new Path(); line.move(pts[0]); pts.slice(1).forEach(p => line.addLine(p));
  dc.addPath(line); dc.setStrokeColor(ACC); dc.setLineWidth(3.2); dc.strokePath();
  const l = pts[pts.length - 1]; dc.setFillColor(ACC); dc.fillEllipse(new Rect(l.x - 4, l.y - 4, 8, 8));
  return dc.getImage();
}
function addSpark(st, vals, w, h) { const im = spark(vals, w, h); if (!im) return; const i = st.addImage(im); i.imageSize = new Size(w, h); }

// الخلفية: تدرّج / تدرّج ناعم متعدد / لون واحد + توهّج اللون الرئيسي
function background(W, Hh) {
  const k = 2, dc = new DrawContext(); dc.size = new Size(W * k, Hh * k); dc.respectScreenScale = false;
  const blob = (x, y, r, hex, a) => { for (let i = 24; i > 0; i--) { const rr = r * i / 24; dc.setFillColor(new Color(hex, a / 24 * 1.6 * (1 - i / 26))); dc.fillEllipse(new Rect(x - rr, y - rr, rr * 2, rr * 2)); } };
  if (CFG.style === 'solid') { dc.setFillColor(new Color(CFG.bg[0])); dc.fillRect(new Rect(0, 0, W * k, Hh * k)); }
  else {
    // تدرّج قطري مرسوم شرائح
    const n = 60, mix = (a, b, t) => Math.round(a + (b - a) * t);
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const cs = CFG.bg.map(hex);
    const D2 = (W + Hh) * k, sw = D2 / n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), seg = t < 0.55 ? [cs[0], cs[1], t / 0.55] : [cs[1], cs[2], (t - 0.55) / 0.45];
      const col = seg[0].map((v, j) => mix(v, seg[1][j], seg[2]));
      dc.setFillColor(new Color('#' + col.map(v => v.toString(16).padStart(2, '0')).join('')));
      const x0 = (CFG.style === 'mesh' ? (n - 1 - i) : i) * sw - Hh * k;
      const p = new Path(); p.move(new Point(x0, 0)); p.addLine(new Point(x0 + sw + 2, 0)); p.addLine(new Point(x0 + sw + 2 + Hh * k, Hh * k)); p.addLine(new Point(x0 + Hh * k, Hh * k)); p.closeSubpath();
      dc.addPath(p); dc.fillPath();
    }
    if (CFG.style === 'mesh') { blob(W * k * 0.85, Hh * k * 0.15, W * k * 0.6, CFG.bg[2], 0.8); blob(W * k * 0.15, Hh * k * 0.9, W * k * 0.6, CFG.bg[1], 0.8); }
  }
  if (CFG.glow !== false) { blob(W * k * 0.08, 0, Math.max(W, Hh) * k * 0.55, CFG.accent, 0.38); blob(W * k * 0.95, Hh * k, Math.max(W, Hh) * k * 0.44, CFG.accent, 0.16); }
  return dc.getImage();
}

/* ---------- البيانات ---------- */
const D = await load();
const fam = config.widgetFamily || 'large';
const usdL = D.rates ? D.rates[CFG.currency] : null;
const g = k => D.xau && usdL ? D.xau / OZ * usdL * k / 24 * (1 + (CFG.goldPremium || 0) / 100) : null;
const rate = c => D.rates && D.rates[c] ? D.rates[CFG.currency] / D.rates[c] : null;
const np = nextPrayer(D);
const wx = D.wx && D.wx.current, daily = D.wx && D.wx.daily;
const wIcon = wx ? (wx.is_day === 0 && wx.weather_code <= 1 ? '🌙' : (WX[wx.weather_code] || '🌡️')) : '🌡️';
const ser = k => ((D.hist && D.hist[k]) || []).map(x => x.v);
const chg = k => { const l = ser(k); return l.length >= 2 ? (l[l.length - 1] - l[l.length - 2]) / l[l.length - 2] * 100 : null; };
const gChg = chg('g') != null ? chg('g') : (D.xau && D.xauPrev ? (D.xau - D.xauPrev) / D.xauPrev * 100 : null);
const c0 = CFG.watch[0];
const dayStr = new Date().toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const hijri = D.hijri ? `${String(D.hijri.day).replace(/^0/, '')} ${D.hijri.month.ar} ${D.hijri.year}` : '';

const w = new ListWidget();
w.url = CFG.url;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (fam.startsWith('accessory')) {
  // شاشة القفل
  if (fam === 'accessoryInline') {
    text(w, `🪙 ${fmt(g(21))} · ${np ? '🕌 ' + np.n + ' ' + t12(np.hm) : ''}`, 12);
  } else if (fam === 'accessoryCircular') {
    w.addSpacer(); text(w, np ? np.n : '—', 11, { bold: true, center: true });
    if (np) { const d = w.addDate(np.t); d.applyTimerStyle(); d.font = Font.boldRoundedSystemFont(10); d.centerAlignText(); d.minimumScaleFactor = .5; }
    w.addSpacer();
  } else {
    text(w, `🪙 عيار 21: ${fmt(g(21))} ${CFG.currency}`, 13, { bold: true });
    text(w, `💵 ${NAMES[c0] || c0}: ${smart(rate(c0))}`, 12);
    if (np) text(w, `🕌 ${np.n} ${t12(np.hm)}${wx ? '  ·  ' + Math.round(wx.temperature_2m) + '°' : ''}`, 12);
  }
  Script.setWidget(w); Script.complete();
} else {
  await drawMain();
}

async function drawMain() {
  const SZ = { small: [170, 170], medium: [364, 170], large: [364, 382], extraLarge: [715, 382] }[fam] || [364, 382];
  w.backgroundImage = background(SZ[0], SZ[1]);
  w.setPadding(10, 10, 10, 10);
  const IW = SZ[0] - 20;

  // كبسولة الصلاة القادمة بعدّاد حي
  function pill(st, compact) {
    if (!np) return;
    const p = H(st); p.backgroundColor = ACC; p.cornerRadius = 12; p.setPadding(4, 9, 4, 9);
    const d = p.addDate(np.t); d.applyTimerStyle(); d.font = Font.boldRoundedSystemFont(compact ? 10 : 11); d.textColor = ON_ACC; d.lineLimit = 1; d.minimumScaleFactor = .6; d.leftAlignText();
    p.addSpacer(4);
    text(p, compact ? `${np.n} · بعد` : `${np.n} ${t12(np.hm)} · بعد`, compact ? 10 : 11, { bold: true, color: ON_ACC, scale: .7 });
  }
  function header(st, compact) {
    const r = H(st);
    pill(r, compact);
    r.addSpacer(6);
    const t = V(r);
    rline(t, compact ? dayStr.split('،')[0] : dayStr, compact ? 11 : 12.5, { bold: true });
    if (!compact) rline(t, [hijri, CFG.city].filter(Boolean).join(' · '), 9.5, { color: MUTED });
    return r;
  }
  function miniTile(st, icon, label, value, sub, pct, vals, tw) {
    const b = tile(st, 7);
    b.size = new Size(tw, 0);
    rline(b, `${icon} ${label}`, 9.5, { color: MUTED });
    b.addSpacer(2);
    const vr = H(b);
    if (vals && vals.length >= 2) addSpark(vr, vals, Math.min(36, tw * .32), 16);
    vr.addSpacer(); text(vr, value, 19, { bold: true, scale: .5 });
    b.addSpacer(3);
    const r = H(b);
    if (pct != null) chip(r, pct, 8.5); r.addSpacer();
    if (pct == null && sub) text(r, sub, 8.5, { color: MUTED });
    b.addSpacer();
    return b;
  }
  function prayerStrip(st, h) {
    const b = tile(st, 4); b.size = new Size(IW, h);
    const r = H(b);
    // من اليسار لليمين: العشاء ← الفجر (لتظهر بالترتيب العربي)
    [...PR].reverse().forEach(([k, n], i) => {
      if (i) r.addSpacer();
      const on = np && np.k === k;
      const c = V(r); c.setPadding(3, 6, 3, 6); c.cornerRadius = 9;
      if (on) c.backgroundColor = ACC;
      const a = H(c); a.addSpacer(); text(a, n, 9, { semi: true, color: on ? ON_ACC : MUTED, center: true }); a.addSpacer();
      const v = H(c); v.addSpacer(); text(v, D.pr ? t12(D.pr[k], false) : '—', 12, { bold: true, color: on ? ON_ACC : TXT, center: true }); v.addSpacer();
    });
  }

  if (fam === 'small') {
    header(w, true);
    w.addSpacer(6);
    const b = tile(w, 8); b.size = new Size(IW, 0);
    rline(b, '🪙 ذهب عيار 21', 9.5, { color: MUTED });
    rline(b, fmt(g(21)), 22, { bold: true, scale: .5 });
    const r = H(b); chip(r, gChg, 8.5); r.addSpacer(); text(r, CFG.currency + '/جم', 8.5, { color: MUTED });
    b.addSpacer();
    addSpark(b, ser('g'), IW - 20, 16);
    w.addSpacer(6);
    const r2 = H(w);
    text(r2, `${FLAGS[c0] || '💵'} ${smart(rate(c0))}`, 11, { bold: true, left: true });
    r2.addSpacer();
    text(r2, `${wIcon} ${wx ? Math.round(wx.temperature_2m) + '°' : '—'}`, 11, { bold: true });
  } else if (fam === 'medium') {
    header(w, false);
    w.addSpacer(6);
    const row = H(w); row.spacing = 6;
    const tw = (IW - 12) / 3;
    // يسار ← يمين: الطقس، العملة، الذهب
    miniTile(row, wIcon, CFG.city, wx ? Math.round(wx.temperature_2m) + '°' : '—', daily ? `${Math.round(daily.temperature_2m_max[0])}° / ${Math.round(daily.temperature_2m_min[0])}°` : '', null, null, tw);
    miniTile(row, FLAGS[c0] || '💵', NAMES[c0] || c0, smart(rate(c0)), CFG.currency, chg('f'), ser('f'), tw);
    miniTile(row, '🪙', 'ذهب 21', fmt(g(21)), CFG.currency + '/جم', gChg, ser('g'), tw);
    w.addSpacer(6);
    prayerStrip(w, 40);
  } else {
    const big = fam === 'extraLarge';
    header(w, false);
    w.addSpacer(7);
    // البطل: الذهب (يسار) + الطقس (يمين)
    const hero = H(w); hero.spacing = 7;
    const hw = (IW - 7) / 2;
    const gb = tile(hero, 9); gb.size = new Size(hw, 112);
    rline(gb, '🪙 ذهب عيار 21', 10, { color: MUTED });
    const gr = H(gb); chip(gr, gChg, 9); gr.addSpacer(); text(gr, fmt(g(21)), 24, { bold: true, scale: .5 });
    rline(gb, `24: ${fmt(g(24))} · 18: ${fmt(g(18))} ${CFG.currency}/جم`, 9, { color: MUTED });
    gb.addSpacer();
    if (ser('g').length >= 2) addSpark(gb, ser('g'), hw - 22, 24);
    else rline(gb, 'الرسم البياني يظهر بعد يومين من التحديث', 8.5, { color: MUTED, lines: 2 });

    const wb = tile(hero, 9); wb.size = new Size(hw, 112);
    const wt = H(wb); text(wt, wIcon, 26, { left: true }); wt.addSpacer(); const wv = V(wt);
    rline(wv, '🌡️ ' + CFG.city, 10, { color: MUTED });
    rline(wv, wx ? Math.round(wx.temperature_2m) + '°' : '—', 26, { bold: true });
    if (wx) rline(wb, `${wxDesc(wx.weather_code)}${daily ? ` · ↑${Math.round(daily.temperature_2m_max[0])}° ↓${Math.round(daily.temperature_2m_min[0])}°` : ''}`, 9.5, { color: MUTED });
    if (wx && wx.apparent_temperature != null) rline(wb, `💧${wx.relative_humidity_2m}%  💨${Math.round(wx.wind_speed_10m)} كم/س · محسوسة ${Math.round(wx.apparent_temperature)}°`, 8.5, { color: MUTED });
    wb.addSpacer();
    if (daily && daily.weather_code && daily.time) {
      const fr = H(wb);
      for (let i = Math.min(3, daily.time.length - 1); i >= 1; i--) {
        const c = V(fr);
        const n = H(c); n.addSpacer(); text(n, new Date(daily.time[i] + 'T12:00').toLocaleDateString('ar-EG', { weekday: 'short' }), 8.5, { color: MUTED, center: true }); n.addSpacer();
        const v = H(c); v.addSpacer(); text(v, `${WX[daily.weather_code[i]] || '🌡️'} ${Math.round(daily.temperature_2m_max[i])}°`, 10, { semi: true, center: true }); v.addSpacer();
        if (i > 1) fr.addSpacer();
      }
    }
    w.addSpacer(7);
    prayerStrip(w, 44);
    w.addSpacer(7);

    // شريط العملات
    const fb = tile(w, 6); fb.size = new Size(IW, 40);
    const fr = H(fb);
    const list = CFG.watch.slice(0, big ? 5 : 3).reverse();
    list.forEach((c, i) => {
      if (i) { fr.addSpacer(); const sep = fr.addStack(); sep.size = new Size(1, 24); sep.backgroundColor = new Color(LIGHT ? '#14213d' : '#ffffff', .15); fr.addSpacer(); }
      const col = V(fr);
      rline(col, `${FLAGS[c] || ''} ${NAMES[c] || c}`, 9, { color: MUTED });
      const vr = H(col);
      if (c === c0) { chip(vr, chg('f'), 8); vr.addSpacer(4); } else vr.addSpacer();
      text(vr, smart(rate(c)), 13, { bold: true });
    });
    w.addSpacer(7);

    // مواد البناء
    if (CFG.mats !== false) {
      const rank = m => m.src === 'daily' && /متوسط|أسمنت/.test(m.name) ? 0 : m.src === 'bulletin' ? 1 : m.src === 'daily' ? 2 : 3;
      const mats = (D.mats || []).filter(m => m.price != null).sort((a, b) => rank(a) - rank(b));
      const mb = tile(w, 8); mb.size = new Size(IW, 0);
      rline(mb, '🏗️ مواد البناء' + (mats.some(m => m.src) ? ' · أسعار رسمية' : ''), 10.5, { bold: true, color: ACC });
      mb.addSpacer(3);
      if (!mats.length) rline(mb, 'أضف أسعار المواد من لوحة المتابعة ✎', 10, { color: MUTED });
      mats.slice(0, big ? 8 : 4).forEach((m, i) => {
        const r = H(mb); r.setPadding(2, 4, 2, 4); r.cornerRadius = 6;
        if (i % 2 === 0) r.backgroundColor = new Color(LIGHT ? '#14213d' : '#ffffff', .05);
        text(r, `${fmt(m.price, m.price >= 1000 ? 0 : 2)} ${CFG.currency}`, 10, { bold: true, left: true });
        r.addSpacer(8);
        const dot = m.src === 'bulletin' ? '◆ ' : m.src === 'daily' ? '● ' : '';
        text(r, `${dot}${m.name}${m.unit ? ' / ' + m.unit : ''}`, 10, { scale: .75 });
      });
      mb.addSpacer();
    }
  }

  w.addSpacer();
  if (config.runsInWidget) Script.setWidget(w);
  else if (fam === 'small') await w.presentSmall(); else if (fam === 'medium') await w.presentMedium(); else await w.presentLarge();
  Script.complete();
}
