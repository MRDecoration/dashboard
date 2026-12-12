// ويدجيت لوحة المتابعة — لتطبيق Scriptable (آيفون / آيباد، ويظهر أيضاً على سطح مكتب الماك)
// يدعم كل الأحجام: صغير، متوسط، كبير، وويدجيت شاشة القفل.
// icon-color: deep-blue; icon-glyph: chart-line;

const CFG = __CFG__;

const OZ = 31.1034768;
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), 'dashboard-widget-cache.json');
const PR = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
const WX = { 0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️', 51: '🌦️', 53: '🌦️', 55: '🌧️', 61: '🌦️', 63: '🌧️', 65: '🌧️', 71: '🌨️', 73: '❄️', 75: '❄️', 80: '🌦️', 81: '🌧️', 82: '⛈️', 95: '⛈️', 96: '⛈️', 99: '⛈️' };
const NAMES = { USD: 'الدولار', EUR: 'اليورو', GBP: 'الإسترليني', SAR: 'الريال السعودي', AED: 'الدرهم', KWD: 'الدينار الكويتي', QAR: 'الريال القطري', EGP: 'الجنيه', JOD: 'الدينار الأردني', TRY: 'الليرة', CNY: 'اليوان', BHD: 'الدينار البحريني', OMR: 'الريال العماني' };

const fmt = (v, d = 0) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d });
const smart = v => v == null ? '—' : fmt(v, v >= 1000 ? 0 : v >= 10 ? 2 : 4);
const t12 = hm => { let [h, m] = hm.slice(0, 5).split(':').map(Number); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };

async function json(url) { const r = new Request(url); r.timeoutInterval = 20; return await r.loadJSON(); }

async function load() {
  let old = {};
  try { if (fm.fileExists(cachePath)) old = JSON.parse(fm.readString(cachePath)); } catch (e) { }
  const D = { ...old };
  const d = new Date(), ds = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  const jobs = [
    json('https://open.er-api.com/v6/latest/USD').then(j => { if (j.rates) D.rates = j.rates; }),
    json('https://api.gold-api.com/price/XAU').then(j => { if (j.price) { if (D.xau && D.xauDay !== ds) D.xauPrev = D.xau; D.xau = j.price; D.xauDay = ds; } }),
    json(`https://api.open-meteo.com/v1/forecast?latitude=${CFG.lat}&longitude=${CFG.lon}&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`).then(j => { if (j.current) D.wx = j; }),
    json(`https://api.aladhan.com/v1/timings/${ds}?latitude=${CFG.lat}&longitude=${CFG.lon}&method=${CFG.method}`).then(j => { if (j.data) { D.pr = j.data.timings; D.prDay = ds; D.hijri = j.data.date.hijri; } }),
  ];
  if (CFG.materialsUrl) jobs.push((async () => {
    const r = new Request(CFG.materialsUrl); r.timeoutInterval = 20; const txt = await r.loadString();
    try { const j = JSON.parse(txt); const arr = Array.isArray(j) ? j : (j.items || []); const it = arr.filter(x => x.name && x.price != null).map(x => ({ name: x.name, unit: x.unit || '', price: Number(x.price) })); if (it.length) { D.mats = it; return; } } catch (e) { }
    const rows = txt.split(/\r?\n/).map(l => l.split(',').map(x => x.replace(/^"|"$/g, '').trim())).filter(r => r[0]);
    const num = s => { const n = parseFloat(String(s).replace(/[^\d.]/g, '')); return isNaN(n) ? null : n; };
    const items = rows.map(r => r.length >= 3 ? { name: r[0], unit: r[1], price: num(r.slice(2).join('')) } : { name: r[0], unit: '', price: num(r[1]) }).filter(x => x.price != null);
    if (items.length) D.mats = items;
  })());
  await Promise.allSettled(jobs);
  if (!D.mats) D.mats = CFG.materials || [];
  D.t = Date.now();
  try { fm.writeString(cachePath, JSON.stringify(D)); } catch (e) { }
  return D;
}

function nextPrayer(D) {
  if (!D.pr) return null;
  const now = new Date();
  for (const [k, n] of PR) { const [h, m] = D.pr[k].slice(0, 5).split(':').map(Number); const t = new Date(); t.setHours(h, m, 0, 0); if (t > now) return { n, t, hm: D.pr[k] }; }
  const [h, m] = D.pr.Fajr.slice(0, 5).split(':').map(Number); const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(h, m, 0, 0);
  return { n: 'الفجر', t, hm: D.pr.Fajr };
}

/* ---------- drawing helpers ---------- */
const TXT = new Color(CFG.theme === 'light' ? '#14213d' : '#ffffff');
const MUTED = new Color(CFG.theme === 'light' ? '#14213d' : '#ffffff', 0.65);
const ACC = new Color(CFG.accent);
const UP = new Color('#34d399'), DOWN = new Color('#f87171');

function text(st, s, size, opt = {}) {
  const t = st.addText(String(s));
  t.font = opt.bold ? Font.boldRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size);
  t.textColor = opt.color || TXT; t.lineLimit = 1; t.minimumScaleFactor = 0.5;
  if (opt.right) t.rightAlignText();
  return t;
}
function glass(st, pad = 8) {
  const g = st.addStack(); g.layoutVertically();
  g.backgroundColor = new Color('#ffffff', CFG.alpha + 0.04);
  g.borderColor = new Color('#ffffff', Math.min(1, CFG.alpha + 0.2)); g.borderWidth = 1;
  g.cornerRadius = Math.min(18, CFG.radius * 0.7); g.setPadding(pad, pad + 2, pad, pad + 2);
  return g;
}
// صف عربي: العنوان يمين والقيمة يسار
function row(st, label, value, size = 12, vColor) {
  const r = st.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  text(r, value, size, { bold: true, color: vColor }); r.addSpacer(); text(r, label, size - 1, { color: MUTED });
  return r;
}
function header(st, title, right) {
  const r = st.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  if (right) text(r, right, 10, { color: MUTED }); r.addSpacer(); text(r, title, 12, { bold: true, color: ACC });
}

/* ---------- build ---------- */
const D = await load();
const fam = config.widgetFamily || 'large';
const usdL = D.rates ? D.rates[CFG.currency] : null;
const g = k => D.xau && usdL ? D.xau / OZ * usdL * k / 24 * (1 + (CFG.goldPremium || 0) / 100) : null;
const rate = c => D.rates && D.rates[c] ? D.rates[CFG.currency] / D.rates[c] : null;
const np = nextPrayer(D);
const wx = D.wx && D.wx.current;
const goldChg = D.xau && D.xauPrev ? (D.xau - D.xauPrev) / D.xauPrev * 100 : null;
const chgStr = goldChg == null ? '' : `${goldChg >= 0 ? '▲' : '▼'} ${Math.abs(goldChg).toFixed(2)}%`;

const w = new ListWidget();
w.url = CFG.url;
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

if (fam.startsWith('accessory')) {
  // شاشة القفل
  if (fam === 'accessoryInline') {
    text(w, `🪙 ${fmt(g(21))} · ${np ? '🕌 ' + np.n + ' ' + t12(np.hm) : ''}`, 12);
  } else if (fam === 'accessoryCircular') {
    w.addSpacer(); text(w, np ? np.n : '—', 11, { bold: true }); text(w, np ? t12(np.hm) : '', 10); w.addSpacer();
  } else {
    text(w, `🪙 عيار 21: ${fmt(g(21))} ${CFG.currency}`, 13, { bold: true });
    text(w, `💵 ${NAMES[CFG.watch[0]] || CFG.watch[0]}: ${smart(rate(CFG.watch[0]))}`, 12);
    if (np) text(w, `🕌 ${np.n} ${t12(np.hm)}${wx ? '  ·  ' + Math.round(wx.temperature_2m) + '°' : ''}`, 12);
  }
  Script.setWidget(w); Script.complete();
} else {
  await drawMain();
}

async function drawMain() {

const grad = new LinearGradient();
grad.colors = CFG.bg.map(c => new Color(c)); grad.locations = [0, 0.55, 1];
grad.startPoint = new Point(0, 0); grad.endPoint = new Point(1, 1);
w.backgroundGradient = grad;
w.setPadding(12, 12, 12, 12);

function goldBox(st) {
  const b = glass(st);
  header(b, '🪙 الذهب', chgStr);
  b.addSpacer(2);
  const r = b.addStack(); r.layoutHorizontally(); r.addSpacer();
  text(r, fmt(g(21)), fam === 'small' ? 22 : 24, { bold: true });
  text(b, `${CFG.currency} / جرام عيار 21`, 9, { color: MUTED, right: true });
  if (fam !== 'small') { b.addSpacer(3); row(b, 'عيار 24', fmt(g(24)), 11); row(b, 'الأوقية', '$' + fmt(D.xau, 0), 11, goldChg == null ? null : goldChg >= 0 ? UP : DOWN); }
  return b;
}
function fxBox(st, n) {
  const b = glass(st);
  header(b, '💱 العملات', CFG.currency);
  b.addSpacer(2);
  CFG.watch.filter(c => c !== CFG.currency).slice(0, n).forEach(c => row(b, NAMES[c] || c, smart(rate(c)), 12));
  return b;
}
function prayBox(st, all) {
  const b = glass(st);
  header(b, '🕌 الصلاة', D.hijri ? `${D.hijri.day} ${D.hijri.month.ar}` : '');
  b.addSpacer(2);
  if (!np) { text(b, '—', 12); return b; }
  if (all) {
    PR.forEach(([k, n]) => row(b, n, t12(D.pr[k]), 12, n === np.n ? ACC : null));
  } else {
    const r = b.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    const d = r.addDate(np.t); d.applyTimerStyle(); d.font = Font.boldRoundedSystemFont(14); d.textColor = ACC; d.lineLimit = 1; d.minimumScaleFactor = .6;
    r.addSpacer(); text(r, np.n, 15, { bold: true });
    text(b, t12(np.hm), 10, { color: MUTED, right: true });
  }
  return b;
}
function wxBox(st) {
  const b = glass(st);
  header(b, '🌡️ ' + CFG.city, '');
  b.addSpacer(2);
  const r = b.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  text(r, wx ? Math.round(wx.temperature_2m) + '°' : '—', 22, { bold: true }); r.addSpacer();
  text(r, wx ? (wx.is_day === 0 && wx.weather_code <= 1 ? '🌙' : (WX[wx.weather_code] || '🌡️')) : '', 22);
  if (D.wx && D.wx.daily) text(b, `العظمى ${Math.round(D.wx.daily.temperature_2m_max[0])}° · الصغرى ${Math.round(D.wx.daily.temperature_2m_min[0])}°`, 9, { color: MUTED, right: true });
  return b;
}
function matBox(st, n) {
  const b = glass(st);
  header(b, '🏗️ مواد البناء', CFG.currency);
  b.addSpacer(2);
  const list = (D.mats || []).filter(m => m.price != null).slice(0, n);
  if (!list.length) text(b, 'أضف الأسعار من لوحة المتابعة', 11, { color: MUTED, right: true });
  list.forEach(m => row(b, `${m.name}${m.unit ? ' / ' + m.unit : ''}`, fmt(m.price, 2), 11));
  return b;
}

if (fam === 'small') {
  goldBox(w); w.addSpacer(6);
  const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  text(r, wx ? Math.round(wx.temperature_2m) + '°' : '', 13, { bold: true }); r.addSpacer();
  text(r, np ? `${np.n} ${t12(np.hm)}` : '', 12, { bold: true, color: ACC });
  const r2 = w.addStack(); r2.layoutHorizontally(); r2.addSpacer();
  text(r2, `${NAMES[CFG.watch[0]] || CFG.watch[0]}: ${smart(rate(CFG.watch[0]))}`, 11, { color: MUTED });
} else if (fam === 'medium') {
  const top = w.addStack(); top.layoutHorizontally(); top.spacing = 8;
  fxBox(top, 3); goldBox(top);
  w.addSpacer(8);
  const bot = w.addStack(); bot.layoutHorizontally(); bot.spacing = 8;
  wxBox(bot); prayBox(bot, false);
} else {
  const r1 = w.addStack(); r1.layoutHorizontally(); r1.spacing = 8; fxBox(r1, 4); goldBox(r1);
  w.addSpacer(8);
  const r2 = w.addStack(); r2.layoutHorizontally(); r2.spacing = 8; matBox(r2, 5); prayBox(r2, true);
  w.addSpacer(8);
  wxBox(w);
}
w.addSpacer();
const ft = w.addStack(); ft.layoutHorizontally(); ft.addSpacer();
const tm = new Date(D.t); text(ft, `تحديث ${tm.getHours()}:${String(tm.getMinutes()).padStart(2, '0')}`, 8, { color: MUTED });

if (config.runsInWidget) Script.setWidget(w);
else if (fam === 'small') await w.presentSmall(); else if (fam === 'medium') await w.presentMedium(); else await w.presentLarge();
Script.complete();
}
