'use strict';
/* =========================================================
   لوحة المتابعة — مواد البناء، العملات، الذهب، الطقس، الصلاة
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('dash_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('dash_' + k, JSON.stringify(v)); } catch { } }
};
const uid = () => Math.random().toString(36).slice(2, 9);
const OZ = 31.1034768;
const toNum = s => {
  if (typeof s === 'number') return s;
  s = String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.').replace(/[٬,\s]/g, '').replace(/[^\d.\-]/g, '');
  const n = parseFloat(s); return isNaN(n) ? null : n;
};

/* ---------- defaults by timezone ---------- */
const TZ = {
  'Africa/Cairo': ['EGP', 5, 'القاهرة', 30.0444, 31.2357],
  'Asia/Riyadh': ['SAR', 4, 'الرياض', 24.7136, 46.6753],
  'Asia/Dubai': ['AED', 16, 'دبي', 25.2048, 55.2708],
  'Asia/Kuwait': ['KWD', 9, 'الكويت', 29.3759, 47.9774],
  'Asia/Qatar': ['QAR', 10, 'الدوحة', 25.2854, 51.531],
  'Asia/Bahrain': ['BHD', 8, 'المنامة', 26.2285, 50.586],
  'Asia/Muscat': ['OMR', 8, 'مسقط', 23.588, 58.3829],
  'Asia/Amman': ['JOD', 23, 'عمّان', 31.9454, 35.9284],
  'Asia/Baghdad': ['IQD', 3, 'بغداد', 33.3152, 44.3661],
  'Africa/Casablanca': ['MAD', 21, 'الدار البيضاء', 33.5731, -7.5898],
  'Africa/Algiers': ['DZD', 19, 'الجزائر', 36.7538, 3.0588],
  'Africa/Tunis': ['TND', 18, 'تونس', 36.8065, 10.1815],
  'Africa/Tripoli': ['LYD', 3, 'طرابلس', 32.8872, 13.1913],
  'Africa/Khartoum': ['SDG', 5, 'الخرطوم', 15.5007, 32.5599],
  'Europe/Istanbul': ['TRY', 13, 'إسطنبول', 41.0082, 28.9784],
};
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const Z = TZ[zone] || TZ['Africa/Cairo'];

const CUR = {
  USD: ['دولار أمريكي', '🇺🇸'], EUR: ['يورو', '🇪🇺'], GBP: ['جنيه إسترليني', '🇬🇧'], SAR: ['ريال سعودي', '🇸🇦'],
  AED: ['درهم إماراتي', '🇦🇪'], KWD: ['دينار كويتي', '🇰🇼'], QAR: ['ريال قطري', '🇶🇦'], BHD: ['دينار بحريني', '🇧🇭'],
  OMR: ['ريال عماني', '🇴🇲'], JOD: ['دينار أردني', '🇯🇴'], EGP: ['جنيه مصري', '🇪🇬'], IQD: ['دينار عراقي', '🇮🇶'],
  MAD: ['درهم مغربي', '🇲🇦'], DZD: ['دينار جزائري', '🇩🇿'], TND: ['دينار تونسي', '🇹🇳'], LYD: ['دينار ليبي', '🇱🇾'],
  SDG: ['جنيه سوداني', '🇸🇩'], TRY: ['ليرة تركية', '🇹🇷'], CNY: ['يوان صيني', '🇨🇳'], JPY: ['ين ياباني', '🇯🇵'],
  CHF: ['فرنك سويسري', '🇨🇭'], CAD: ['دولار كندي', '🇨🇦'], AUD: ['دولار أسترالي', '🇦🇺'], INR: ['روبية هندية', '🇮🇳'],
  RUB: ['روبل روسي', '🇷🇺'], PKR: ['روبية باكستانية', '🇵🇰'],
};
const METHODS = { 5: 'الهيئة المصرية العامة للمساحة', 4: 'أم القرى (مكة)', 3: 'رابطة العالم الإسلامي', 8: 'منطقة الخليج', 16: 'دبي', 9: 'الكويت', 10: 'قطر', 23: 'الأردن', 21: 'المغرب', 19: 'الجزائر', 18: 'تونس', 13: 'تركيا', 1: 'كراتشي', 2: 'أمريكا الشمالية (ISNA)' };
const PRAYERS = [['Fajr', 'الفجر'], ['Sunrise', 'الشروق'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
const PNAME = Object.fromEntries(PRAYERS);
const PRESETS = [
  { n: 'ليلي', theme: 'dark', bg: ['#0f2027', '#203a43', '#2c5364'], accent: '#38bdf8' },
  { n: 'بنفسجي', theme: 'dark', bg: ['#140a2e', '#36176e', '#6d28d9'], accent: '#c084fc' },
  { n: 'غروب', theme: 'dark', bg: ['#3a1c71', '#b24a6b', '#f08a5d'], accent: '#ffd166' },
  { n: 'زمردي', theme: 'dark', bg: ['#052e2b', '#0b5345', '#138d75'], accent: '#5eead4' },
  { n: 'ذهبي', theme: 'dark', bg: ['#141414', '#2e2416', '#6b5225'], accent: '#f5c542' },
  { n: 'وردي', theme: 'dark', bg: ['#2b0f2e', '#6b1d4f', '#c2185b'], accent: '#ff8fab' },
  { n: 'فاتح', theme: 'light', bg: ['#dbeafe', '#e0e7ff', '#fce7f3'], accent: '#4f46e5' },
  { n: 'رملي', theme: 'light', bg: ['#fef3c7', '#fde68a', '#fed7aa'], accent: '#d97706' },
];

const OFFICIAL_MATS = 'materials.json'; // أسعار رسمية يومية من بوابة الأسعار بمجلس الوزراء (يحدّثها GitHub تلقائياً)
const DEF = {
  theme: 'dark', bg: PRESETS[0].bg, accent: PRESETS[0].accent, alpha: .14, blur: 20, radius: 22, digits: 'latn',
  currency: Z[0], watch: ['USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD'].filter(c => c !== Z[0]),
  city: { name: Z[2], lat: Z[3], lon: Z[4] }, method: Z[1], goldPremium: 0,
  refreshMin: 15, materialsUrl: Z[0] === 'EGP' ? OFFICIAL_MATS : '',
  notif: false, ntfy: '', ntfyServer: 'https://ntfy.sh',
  ejs: { service: '', template: '', key: '', to: '' }, emailAlerts: false,
  dailyOn: false, dailyTime: '08:00', dailyEmail: true, dailyNtfy: true,
  prayerRemind: true, prayerBefore: 10, prayerAdhan: true,
  wg: { same: true, bg: [...PRESETS[0].bg], accent: PRESETS[0].accent, theme: 'dark', opacity: 1, tile: .14, radius: 22, style: 'gradient', glow: true, mats: true },
};
let S = { ...DEF, ...store.get('settings', {}) };
S.ejs = { ...DEF.ejs, ...(S.ejs || {}) };
S.wg = { ...DEF.wg, ...(S.wg || {}) };
if (S.currency === 'EGP' && !S.materialsUrl && !store.get('officialMigrated')) { S.materialsUrl = OFFICIAL_MATS; store.set('officialMigrated', 1); store.set('settings', S); }
const saveS = () => { store.set('settings', S); clearTimeout(saveS.t); saveS.t = setTimeout(() => { try { window.LawhatiApp && LawhatiApp.sync(); } catch (e) { } }, 400); };
// ألوان الويدجيت الفعلية (مستقلة أو نفس اللوحة)
const wgEff = () => S.wg.same ? { ...S.wg, bg: S.bg, accent: S.accent, theme: S.theme, radius: S.radius, tile: S.alpha } : S.wg;

let D = store.get('data', {});           // fx, gold, weather, prayer, prev, last, hist
const saveD = () => store.set('data', D);
let M = store.get('materials', null) || defaultMaterials();
const saveM = () => store.set('materials', M);
let R = store.get('rules', null) || [
  { id: uid(), metric: 'g24', op: 'chg', value: 1, on: true },
  { id: uid(), metric: 'fx:USD', op: 'chg', value: 0.5, on: true },
];
const saveR = () => store.set('rules', R);
let LOG = store.get('log', []);

function defaultMaterials() {
  const egp = Z[0] === 'EGP';
  const list = [
    ['حديد تسليح', 'طن', 39000], ['أسمنت بورتلاندي', 'طن', 3900], ['طوب أحمر', 'ألف طوبة', 2600],
    ['بلوك أسمنتي', 'قطعة', 9], ['رمل', 'م³', 350], ['زلط / حصى', 'م³', 550],
    ['جبس', 'شيكارة', 160], ['سيراميك أرضيات', 'م²', 250], ['خشب موسكي', 'م³', 26000],
  ];
  return list.map(([name, unit, p]) => ({ id: uid(), name, unit, price: egp ? p : null, prev: null, hist: [], demo: true, src: 'demo', t: Date.now() }));
}

/* ---------- formatting ---------- */
const LOC = () => S.digits === 'arab' ? 'ar-EG' : 'ar-EG-u-nu-latn';
const nf = (v, d = 2) => v == null || isNaN(v) ? '—' : new Intl.NumberFormat(LOC(), { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(v);
const smart = v => v == null ? '—' : nf(v, Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 2 : 4);
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const timeAgo = t => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'الآن'; if (m < 60) return `منذ ${nf(m, 0)} د`;
  const h = Math.round(m / 60); return h < 24 ? `منذ ${nf(h, 0)} س` : new Date(t).toLocaleDateString(LOC());
};
const t12 = hm => {
  if (!hm) return '—';
  let [h, m] = hm.slice(0, 5).split(':').map(Number);
  const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12;
  return `${nf(h, 0)}:${S.digits === 'arab' ? nf(m, 0).padStart(2, '٠') : String(m).padStart(2, '0')} ${ap}`;
};
function chg(cur, prev, invert) {
  if (cur == null || prev == null || !prev) return '';
  const p = (cur - prev) / prev * 100;
  if (Math.abs(p) < 0.005) return `<span class="chg flat">0%</span>`;
  const up = p > 0;
  return `<span class="chg ${up !== !!invert ? 'up' : 'down'}"><span class="num">${up ? '▲' : '▼'} ${nf(Math.abs(p), 2)}%</span></span>`;
}
let sparkN = 0;
function spark(arr, cls = 'spark', w = 300, h = 64) {
  if (!arr || arr.length < 2) return cls === 'spark' ? '<div class="spark-empty">سيظهر الرسم البياني بعد عدة تحديثات</div>' : '';
  const vs = arr.map(p => p.v), mn = Math.min(...vs), mx = Math.max(...vs), r = mx - mn || 1;
  const pts = vs.map((v, i) => `${(i / (vs.length - 1) * w).toFixed(1)},${(h - 4 - (v - mn) / r * (h - 8)).toFixed(1)}`);
  const id = 'sg' + (++sparkN), d = 'M' + pts.join(' L');
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".45"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w},${h} L0,${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}
function pushHist(key, v, minGapMin = 10) {
  D.hist = D.hist || {}; const a = D.hist[key] = D.hist[key] || [];
  const last = a[a.length - 1];
  if (last && Date.now() - last.t < minGapMin * 60000) { last.v = v; return; }
  a.push({ t: Date.now(), v }); if (a.length > 120) a.splice(0, a.length - 120);
}

/* ---------- derived values ---------- */
const usdLocal = () => D.fx?.rates?.[S.currency] ?? null;
const rate = c => { const r = D.fx?.rates; return r && r[c] && r[S.currency] ? r[S.currency] / r[c] : null; };
const goldGram = (k = 24, xau = D.gold?.xau) => xau && usdLocal() ? xau / OZ * usdLocal() * k / 24 * (1 + (+S.goldPremium || 0) / 100) : null;
function mval(k) {
  if (k === 'g24') return goldGram(24); if (k === 'g21') return goldGram(21); if (k === 'g18') return goldGram(18);
  if (k === 'xau') return D.gold?.xau ?? null; if (k === 'xag') return D.gold?.xag ?? null;
  if (k === 'temp') return D.weather?.current?.temperature_2m ?? null;
  if (k.startsWith('fx:')) return rate(k.slice(3));
  if (k.startsWith('mat:')) return M.find(m => m.id === k.slice(4))?.price ?? null;
  return null;
}
function metrics() {
  const l = [['g24', 'ذهب عيار 24 (جرام)'], ['g21', 'ذهب عيار 21 (جرام)'], ['g18', 'ذهب عيار 18 (جرام)'], ['xau', 'أوقية الذهب ($)'], ['xag', 'أوقية الفضة ($)'], ['temp', 'درجة الحرارة']];
  S.watch.forEach(c => l.push(['fx:' + c, `${CUR[c]?.[0] || c}`]));
  M.forEach(m => l.push(['mat:' + m.id, m.name]));
  return l;
}
const mlabel = k => metrics().find(x => x[0] === k)?.[1] || k;

/* ---------- data loaders ---------- */
async function getJSON(url, opt) { const r = await fetch(url, opt); if (!r.ok) throw new Error(r.status); return r.json(); }
async function loadFx() {
  const j = await getJSON('https://open.er-api.com/v6/latest/USD');
  if (j.result !== 'success') throw new Error('fx');
  D.fx = { rates: j.rates, t: j.time_last_update_unix * 1000 };
}
async function loadGold() {
  const [g, s] = await Promise.all([getJSON('https://api.gold-api.com/price/XAU'), getJSON('https://api.gold-api.com/price/XAG')]);
  D.gold = { xau: g.price, xag: s.price, t: Date.parse(g.updatedAt) || Date.now() };
  pushHist('xau', g.price);
}
async function loadWeather() {
  const c = S.city;
  D.weather = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=6`);
  D.weather.t = Date.now();
}
async function loadPrayer() {
  const d = new Date(), ds = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  const j = await getJSON(`https://api.aladhan.com/v1/timings/${ds}?latitude=${S.city.lat}&longitude=${S.city.lon}&method=${S.method}`);
  D.prayer = { day: ymd(), key: `${S.city.lat},${S.city.lon},${S.method}`, timings: j.data.timings, hijri: j.data.date.hijri };
}
function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === '\t') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
async function loadMaterials() {
  if (!S.materialsUrl) return;
  const r = await fetch(S.materialsUrl, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
  const txt = await r.text(); let items = [];
  try {
    const j = JSON.parse(txt); const arr = Array.isArray(j) ? j : (j.items || j.materials || []);
    D.matSource = j.source ? { name: j.source, via: j.via, url: j.url, date: j.date } : null;
    // عند ربط المصدر الرسمي: احذف أمثلة الحديد والأسمنت التجريبية لأن الأسعار الحقيقية ستحل محلها
    if (j.source) M = M.filter(m => !(m.demo && /حديد|أسمنت|طوب|بلوك|رمل|زلط|جبس/.test(m.name)));
    items = arr.map(o => ({ name: o.name ?? o['الاسم'] ?? o['المادة'], unit: o.unit ?? o['الوحدة'] ?? '', price: toNum(o.price ?? o['السعر']), osrc: o.src || '' }));
    D.matSources = Array.isArray(j.sources) ? j.sources : null;
  } catch {
    D.matSource = null; D.matSources = null;
    const rows = parseCSV(txt);
    if (rows.length && toNum(rows[0][rows[0].length - 1]) == null && toNum(rows[0][1]) == null) rows.shift(); // header
    items = rows.map(r => r.length >= 3 ? { name: r[0], unit: r[1], price: toNum(r[2]) } : { name: r[0], unit: '', price: toNum(r[1]) });
  }
  let n = 0;
  for (const it of items) {
    if (!it.name || it.price == null) continue;
    const name = String(it.name).trim();
    let m = M.find(x => x.name.trim() === name);
    if (!m) { m = { id: uid(), name, unit: it.unit || '', price: null, prev: null, hist: [] }; M.push(m); }
    setMatPrice(m, it.price); if (it.unit) m.unit = it.unit;
    m.demo = false; m.src = 'sheet'; m.osrc = it.osrc || ''; n++;
  }
  if (!n) throw new Error('لم يتم العثور على بيانات صالحة');
  if (D.matSource) { const names = items.map(i => String(i.name).trim()); M.sort((a, b) => { const ia = names.indexOf(a.name.trim()), ib = names.indexOf(b.name.trim()); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); }); }
  D.matSync = Date.now(); saveM();
}
function setMatPrice(m, p) {
  if (p == null) return;
  if (m.price !== p) { if (m.price != null) m.prev = m.price; m.price = p; m.t = Date.now(); }
  m.hist = m.hist || []; const last = m.hist[m.hist.length - 1];
  if (!last || last.v !== p) { m.hist.push({ t: Date.now(), v: p }); if (m.hist.length > 60) m.hist.shift(); }
}

/* daily change baseline: previous day's last values */
function snapshot() {
  const today = ymd();
  const vals = { g24: goldGram(24), xau: D.gold?.xau, xag: D.gold?.xag, fx: {} };
  Object.keys(CUR).forEach(c => vals.fx[c] = rate(c));
  if (vals.g24 == null && !Object.values(vals.fx).some(Boolean)) return;
  if (D.last && D.last.date !== today) D.prev = D.last;
  D.last = { date: today, ...vals };
}

let lastRefresh = 0, refreshing = false;
async function refreshAll(manual) {
  if (refreshing) return; refreshing = true;
  $('#btnRefresh').classList.add('spin'); setStatus('جارٍ التحديث…');
  const jobs = [['العملات', loadFx], ['الذهب', loadGold], ['الطقس', loadWeather], ['الصلاة', loadPrayer], ['مواد البناء', loadMaterials]];
  const res = await Promise.allSettled(jobs.map(j => j[1]()));
  const failed = res.map((r, i) => r.status === 'rejected' ? jobs[i][0] : null).filter(Boolean);
  snapshot(); saveD(); renderAll(); checkAlerts();
  lastRefresh = Date.now(); refreshing = false;
  $('#btnRefresh').classList.remove('spin');
  if (failed.length) { setStatus('تعذّر: ' + failed.join('، '), 'err'); if (manual) toast('تعذّر تحديث: ' + failed.join('، '), 'تحقق من الاتصال بالإنترنت'); }
  else setStatus('محدّث ' + new Date().toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }), 'ok');
}
function setStatus(t, cls = '') { const s = $('#status'); s.textContent = t; s.className = 'status-pill ' + cls; }

/* ---------- renderers ---------- */
function renderAll() { sparkN = 0; renderPrayer(); renderWeather(); renderGold(); renderFx(); renderMaterials(); renderAlerts(); }

function prayerDate(k, base = new Date()) {
  const hm = D.prayer?.timings?.[k]; if (!hm) return null;
  const [h, m] = hm.slice(0, 5).split(':').map(Number);
  const d = new Date(base); d.setHours(h, m, 0, 0); return d;
}
function nextPrayer() {
  const now = new Date();
  for (const [k] of PRAYERS) { const d = prayerDate(k); if (d && d > now) return [k, d]; }
  const d = prayerDate('Fajr'); if (!d) return null; d.setDate(d.getDate() + 1); return ['Fajr', d];
}
function renderPrayer() {
  const el = $('#cardPrayer'), P = D.prayer;
  const head = `<div class="card-h"><h2><span class="ic">🕌</span>مواقيت الصلاة</h2><span class="sub">${esc(S.city.name)}</span></div>`;
  if (!P) { el.innerHTML = head + '<div class="empty">جارٍ تحميل المواقيت…</div>'; return; }
  const np = nextPrayer(), now = new Date();
  const h = P.hijri;
  el.innerHTML = head + `
    <div class="next-prayer"><div><div class="sub">الصلاة القادمة</div><div class="name">${np ? PNAME[np[0]] : '—'}</div><div class="sub">${np ? t12(P.timings[np[0]]) : ''}</div></div>
    <div style="text-align:end"><div class="sub">متبقٍ</div><div class="countdown" id="countdown">--:--:--</div></div></div>
    <ul class="plist">${PRAYERS.map(([k, n]) => {
      const d = prayerDate(k); const cls = np && np[0] === k ? 'on' : (d && d < now ? 'past' : '');
      return `<li class="${cls}"><span>${n}</span><span>${t12(P.timings[k])}</span></li>`;
    }).join('')}</ul>
    <div class="sub" style="margin-top:8px;text-align:center">${h ? `${esc(h.weekday.ar)} ${nf(+h.day, 0)} ${esc(h.month.ar)} ${S.digits === 'arab' ? (+h.year).toLocaleString('ar-EG', { useGrouping: false }) : h.year} هـ` : ''}</div>`;
  tickCountdown();
}
function tickCountdown() {
  const c = $('#countdown'); if (!c) return; const np = nextPrayer(); if (!np) return;
  let s = Math.max(0, Math.floor((np[1] - Date.now()) / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
  c.textContent = [hh, mm, ss].map(x => String(x).padStart(2, '0')).join(':');
  if (s === 0) setTimeout(renderPrayer, 1500);
}

const WX = {
  0: ['صحو', '☀️', '🌙'], 1: ['صحو غالباً', '🌤️', '🌙'], 2: ['غائم جزئياً', '⛅', '☁️'], 3: ['غائم', '☁️'],
  45: ['ضباب', '🌫️'], 48: ['ضباب متجمد', '🌫️'], 51: ['رذاذ خفيف', '🌦️'], 53: ['رذاذ', '🌦️'], 55: ['رذاذ كثيف', '🌧️'],
  56: ['رذاذ متجمد', '🌧️'], 57: ['رذاذ متجمد', '🌧️'], 61: ['مطر خفيف', '🌦️'], 63: ['مطر', '🌧️'], 65: ['مطر غزير', '🌧️'],
  66: ['مطر متجمد', '🌧️'], 67: ['مطر متجمد', '🌧️'], 71: ['ثلج خفيف', '🌨️'], 73: ['ثلج', '❄️'], 75: ['ثلج كثيف', '❄️'],
  77: ['حبيبات ثلج', '🌨️'], 80: ['زخات مطر', '🌦️'], 81: ['زخات مطر', '🌧️'], 82: ['زخات غزيرة', '⛈️'],
  85: ['زخات ثلج', '🌨️'], 86: ['زخات ثلج', '🌨️'], 95: ['عاصفة رعدية', '⛈️'], 96: ['عاصفة وبَرَد', '⛈️'], 99: ['عاصفة وبَرَد', '⛈️'],
};
const wx = (c, day = 1) => { const w = WX[c] || ['—', '🌡️']; return [w[0], !day && w[2] ? w[2] : w[1]]; };
function renderWeather() {
  const el = $('#cardWeather'), W = D.weather;
  const head = `<div class="card-h"><h2><span class="ic">🌡️</span>الطقس اليوم</h2><span class="sub">${esc(S.city.name)}</span></div>`;
  if (!W?.current) { el.innerHTML = head + '<div class="empty">جارٍ تحميل الطقس…</div>'; return; }
  const c = W.current, d = W.daily, [desc, ic] = wx(c.weather_code, c.is_day);
  el.innerHTML = head + `
    <div class="wx-now"><div class="wx-ic">${ic}</div><div><div class="hero"><span class="num">${nf(c.temperature_2m, 0)}°</span></div><div class="sub">${desc} · العظمى ${nf(d.temperature_2m_max[0], 0)}° الصغرى ${nf(d.temperature_2m_min[0], 0)}°</div></div></div>
    <div class="tiles">
      <div class="tile"><div class="k">الإحساس الفعلي</div><div class="v">${nf(c.apparent_temperature, 0)}°</div></div>
      <div class="tile"><div class="k">الرطوبة</div><div class="v">${nf(c.relative_humidity_2m, 0)}%</div></div>
      <div class="tile"><div class="k">الرياح</div><div class="v">${nf(c.wind_speed_10m, 0)} كم/س</div></div>
      <div class="tile"><div class="k">مؤشر الأشعة UV</div><div class="v">${nf(d.uv_index_max?.[0], 1)}</div></div>
    </div>
    <div class="days">${d.time.map((t, i) => `<div class="day"><b>${i ? new Date(t + 'T12:00').toLocaleDateString('ar', { weekday: 'short' }) : 'اليوم'}</b><div class="di">${wx(d.weather_code[i])[1]}</div><span class="num">${nf(d.temperature_2m_max[i], 0)}°</span> <span class="muted num">${nf(d.temperature_2m_min[i], 0)}°</span></div>`).join('')}</div>`;
}

function renderGold() {
  const el = $('#cardGold'), G = D.gold, cur = S.currency;
  const head = `<div class="card-h"><h2><span class="ic">🪙</span>أسعار الذهب</h2><span class="sub">${G ? timeAgo(G.t) : ''}</span></div>`;
  if (!G || !usdLocal()) { el.innerHTML = head + '<div class="empty">جارٍ تحميل أسعار الذهب…</div>'; return; }
  const P = D.prev; const prevG = P?.xau ? P.xau / OZ * usdLocal() * (1 + (+S.goldPremium || 0) / 100) : null;
  const k = n => goldGram(n);
  el.innerHTML = head + `
    <div class="hero"><span class="num">${nf(k(21), 0)}</span><small>${cur} / جرام عيار 21</small></div>
    <div class="sub">${chg(k(24), prevG)} مقارنة بأمس</div>
    <div class="tiles">
      <div class="tile"><div class="k">عيار 24</div><div class="v num">${nf(k(24), 0)}</div></div>
      <div class="tile"><div class="k">عيار 22</div><div class="v num">${nf(k(22), 0)}</div></div>
      <div class="tile"><div class="k">عيار 18</div><div class="v num">${nf(k(18), 0)}</div></div>
      <div class="tile"><div class="k">الجنيه الذهب (8 جم ع21)</div><div class="v num">${nf(k(21) * 8, 0)}</div></div>
      <div class="tile"><div class="k">الأوقية بالدولار</div><div class="v"><span class="num">$${nf(G.xau, 2)}</span> ${chg(G.xau, P?.xau)}</div></div>
      <div class="tile"><div class="k">الفضة (أوقية)</div><div class="v"><span class="num">$${nf(G.xag, 2)}</span> ${chg(G.xag, P?.xag)}</div></div>
    </div>
    ${spark(D.hist?.xau)}`;
}

function renderFx() {
  const el = $('#cardFx'), cur = S.currency;
  const head = `<div class="card-h"><h2><span class="ic">💱</span>أسعار العملات</h2><span class="sub">بالـ${esc(CUR[cur]?.[0] || cur)}</span></div>`;
  if (!D.fx) { el.innerHTML = head + '<div class="empty">جارٍ تحميل أسعار العملات…</div>'; return; }
  const opts = Object.keys(CUR).filter(c => D.fx.rates[c]).map(c => `<option value="${c}">${CUR[c][1]} ${CUR[c][0]}</option>`).join('');
  el.innerHTML = head + `<div class="rows">${S.watch.filter(c => c !== cur && D.fx.rates[c]).map(c => `
    <div class="row"><span class="flag">${CUR[c]?.[1] || '🏳️'}</span><div class="nm">${esc(CUR[c]?.[0] || c)}<small>${c}</small></div>
    <div class="val"><span class="num">${smart(rate(c))}</span><div>${chg(rate(c), D.prev?.fx?.[c])}</div></div></div>`).join('') || '<div class="empty">اختر العملات من الإعدادات</div>'}</div>
    <div class="conv"><input type="number" id="cvAmt" value="${store.get('cvAmt', 100)}" inputmode="decimal" aria-label="المبلغ">
      <select id="cvFrom" aria-label="من">${opts}</select><span>⇄</span><select id="cvTo" aria-label="إلى">${opts}</select>
      <div class="out" id="cvOut"></div></div>
    <div class="sub small" style="margin-top:8px">آخر تحديث للمصدر: ${timeAgo(D.fx.t)}</div>`;
  $('#cvFrom').value = store.get('cvFrom', S.watch[0] || 'USD'); $('#cvTo').value = store.get('cvTo', cur);
  const calc = () => {
    const a = toNum($('#cvAmt').value) || 0, f = $('#cvFrom').value, t = $('#cvTo').value, r = D.fx.rates;
    $('#cvOut').innerHTML = `<span class="num">${smart(a / r[f] * r[t])}</span> ${esc(CUR[t]?.[0] || t)}`;
    store.set('cvAmt', a); store.set('cvFrom', f); store.set('cvTo', t);
  };
  ['cvAmt', 'cvFrom', 'cvTo'].forEach(i => $('#' + i).addEventListener('input', calc)); calc();
}

function renderMaterials() {
  const el = $('#cardMaterials'), cur = S.currency;
  const anyDemo = M.some(m => m.demo);
  el.innerHTML = `<div class="card-h"><h2><span class="ic">🏗️</span>أسعار مواد البناء</h2>
    <div class="btn-row" style="margin:0"><button class="btn sm" data-act="mat-sync">⟳ مزامنة</button><button class="btn sm primary" data-act="mat-add">＋ إضافة مادة</button></div></div>
    ${anyDemo ? `<div class="help" style="margin:0 0 8px">⚠️ الأسعار المعلّمة «تجريبي» أمثلة فقط — اضغط ✎ لتعديلها بأسعارك.</div>` : ''}
    <div class="tbl-wrap"><table><thead><tr><th>المادة</th><th>الوحدة</th><th>السعر (${cur})</th><th>التغير</th><th>الاتجاه</th><th></th></tr></thead><tbody>
    ${M.map(m => `<tr>
      <td><b>${esc(m.name)}</b>${m.demo ? '<span class="badge">تجريبي</span>' : m.src === 'sheet' ? `<span class="badge sheet">${!D.matSource ? 'تلقائي' : m.osrc === 'bulletin' ? '🏛️ وزارة الإسكان' : '🇪🇬 مجلس الوزراء'}</span>` : ''}</td>
      <td class="muted">${esc(m.unit)}</td>
      <td><b class="num">${m.price == null ? '<span class="muted">أدخل السعر</span>' : nf(m.price, 2)}</b></td>
      <td>${chg(m.price, m.prev)}</td>
      <td>${spark(m.hist, 'mini', 90, 28)}</td>
      <td><div class="tact"><button title="تعديل" data-act="mat-edit" data-id="${m.id}">✎</button><button title="حذف" data-act="mat-del" data-id="${m.id}">🗑</button></div></td>
    </tr>`).join('')}</tbody></table></div>
    <div class="sub small" style="margin-top:8px">${D.matSources && S.materialsUrl ? '✅ أسعار رسمية تتحدّث تلقائياً:<br>' + D.matSources.map(x => `• ${esc(x.covers)}: <b>${esc(x.name)}</b> (${esc(x.date || '')}) · <a href="${esc(x.url)}" target="_blank" rel="noopener" style="color:var(--accent)">المصدر</a>`).join('<br>') : D.matSource && S.materialsUrl ? `✅ أسعار رسمية من <b>${esc(D.matSource.name)}</b> · أسعار يوم ${esc(D.matSource.date || '')} · <a href="${esc(D.matSource.url)}" target="_blank" rel="noopener" style="color:var(--accent)">المصدر</a> · تتحدّث تلقائياً` : S.materialsUrl ? `مصدر تلقائي متصل · آخر مزامنة ${timeAgo(D.matSync) || '—'}` : 'المصدر: إدخال يدوي — يمكنك ربط مصدر تلقائي من ⚙︎ الإعدادات'}</div>`;
}

function ruleText(r) {
  const l = mlabel(r.metric);
  return r.op === 'chg' ? `${l}: تغيّر بنسبة ${nf(r.value)}% أو أكثر` : `${l} ${r.op === '>' ? 'أعلى من' : 'أقل من'} ${nf(r.value)}`;
}
function renderAlerts() {
  const el = $('#cardAlerts');
  el.innerHTML = `<div class="card-h"><h2><span class="ic">🔔</span>التنبيهات</h2>
    <div class="btn-row" style="margin:0;align-items:center"><span class="sub">${S.notif ? '🔔 الجهاز' : ''} ${S.ntfy ? '📱 الموبايل' : ''} ${S.emailAlerts && S.ejs.to ? '✉︎ ' + esc(S.ejs.to) : ''}</span>
    <button class="btn sm${S.emailAlerts && S.ejs.to ? '' : ' primary'}" data-act="email-setup">✉︎ ${S.emailAlerts && S.ejs.to ? 'إعدادات الإيميل' : 'تفعيل التنبيهات على الإيميل'}</button></div></div>
    <div class="alerts-grid"><div>
      <div class="sub" style="margin-bottom:6px">قواعد التنبيه</div>
      ${R.map(r => `<div class="rule"><label class="switch"><input type="checkbox" data-act="rule-tog" data-id="${r.id}" ${r.on ? 'checked' : ''}><span></span></label>
        <div class="t">${esc(ruleText(r))}<div class="sub small">القيمة الحالية: <span class="num">${smart(mval(r.metric))}</span></div></div>
        <button class="btn sm danger" data-act="rule-del" data-id="${r.id}">حذف</button></div>`).join('') || '<div class="empty">لا توجد قواعد بعد</div>'}
      <div class="add-rule">
        <select id="nrMetric">${metrics().map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>
        <select id="nrOp"><option value=">">أعلى من</option><option value="<">أقل من</option><option value="chg">تغيّر بنسبة %</option></select>
        <input type="number" id="nrVal" placeholder="القيمة" step="any" inputmode="decimal">
        <button class="btn primary" data-act="rule-add">إضافة</button>
      </div>
      <div class="help" style="margin-top:8px">🕌 تذكير الصلاة: ${S.prayerRemind ? `قبل ${nf(S.prayerBefore, 0)} دقائق` : 'متوقف'} · الأذان: ${S.prayerAdhan ? 'مفعّل' : 'متوقف'} · الملخص اليومي: ${S.dailyOn ? 'الساعة ' + esc(S.dailyTime) : 'متوقف'}</div>
    </div><div>
      <div class="card-h" style="margin-bottom:6px"><span class="sub">سجل التنبيهات</span>${LOG.length ? '<button class="btn sm" data-act="log-clear">مسح</button>' : ''}</div>
      <ul class="log">${LOG.slice(0, 30).map(l => `<li><b>${esc(l.title)}</b> ${esc(l.body)}<small>${new Date(l.t).toLocaleString(LOC(), { dateStyle: 'short', timeStyle: 'short' })}</small></li>`).join('') || '<div class="empty">لا توجد تنبيهات بعد</div>'}</ul>
    </div></div>`;
}

/* ---------- alerts engine & channels ---------- */
function checkAlerts() {
  for (const r of R) {
    if (!r.on) continue; const v = mval(r.metric); if (v == null) continue;
    const l = mlabel(r.metric);
    if (r.op === 'chg') {
      if (r.base == null) { r.base = v; continue; }
      const p = (v - r.base) / r.base * 100;
      if (Math.abs(p) >= r.value) { fire(`${p > 0 ? '📈 ارتفاع' : '📉 انخفاض'} ${l}`, `${smart(v)} (${p > 0 ? '+' : ''}${nf(p, 2)}%)`); r.base = v; }
    } else {
      const c = r.op === '>' ? v > r.value : v < r.value;
      if (c && !r.fired) { fire(`🔔 ${l} ${r.op === '>' ? 'تجاوز' : 'انخفض تحت'} ${nf(r.value)}`, `القيمة الحالية: ${smart(v)}`); r.fired = true; }
      else if (!c) r.fired = false;
    }
  }
  saveR();
}
async function fire(title, body, opt = {}) {
  LOG.unshift({ t: Date.now(), title, body }); LOG = LOG.slice(0, 100); store.set('log', LOG);
  toast(title, body); renderAlerts();
  localNotify(title, body);
  if (S.ntfy && opt.ntfy !== false) ntfy(title, body).catch(() => { });
  if (S.emailAlerts && opt.email !== false) sendEmail(title, body).catch(() => { });
}
async function localNotify(title, body) {
  if (!S.notif || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const o = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', lang: 'ar', dir: 'rtl', tag: title };
    reg ? reg.showNotification(title, o) : new Notification(title, o);
  } catch { }
}
async function ntfy(title, message) {
  if (!S.ntfy) throw new Error('لم يتم ضبط قناة الموبايل');
  const r = await fetch((S.ntfyServer || 'https://ntfy.sh').replace(/\/$/, ''), { method: 'POST', body: JSON.stringify({ topic: S.ntfy, title, message, priority: 4 }) });
  if (!r.ok) throw new Error('ntfy ' + r.status);
}
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || '');
async function sendEmail(subject, message) {
  const e = S.ejs;
  if (!validEmail(e.to)) throw new Error('اكتب بريدك الإلكتروني في الإعدادات أولاً');
  if (!e.service || !e.template || !e.key) {
    // الطريقة السهلة: إرسال الإيميل عبر ntfy.sh (مجاني، بدون حساب، حد أقصى ~16 رسالة يومياً)
    if (!S.mailTopic) { S.mailTopic = 'dash-mail-' + uid() + uid(); saveS(); }
    const r = await fetch((S.ntfyServer || 'https://ntfy.sh').replace(/\/$/, ''), { method: 'POST', body: JSON.stringify({ topic: S.mailTopic, title: subject, message, email: e.to }) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error || ''; } catch { } throw new Error(r.status === 429 ? 'تم تجاوز الحد اليومي لعدد الإيميلات، حاول غداً' : 'تعذّر الإرسال ' + r.status + ' ' + m); }
    return;
  }
  const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service_id: e.service, template_id: e.template, user_id: e.key, template_params: { to_email: e.to, subject, message } })
  });
  if (!r.ok) throw new Error(await r.text());
}
function summary() {
  const L = [`ملخص لوحة المتابعة — ${new Date().toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`, ''];
  if (D.gold && usdLocal()) L.push(`🪙 الذهب (${S.currency}/جرام): عيار 24: ${nf(goldGram(24), 0)} | عيار 21: ${nf(goldGram(21), 0)} | عيار 18: ${nf(goldGram(18), 0)} | الأوقية: $${nf(D.gold.xau)}`);
  if (D.fx) L.push(`💱 العملات: ` + S.watch.filter(c => c !== S.currency).map(c => `${CUR[c]?.[0] || c}: ${smart(rate(c))}`).join(' | '));
  if (D.weather?.current) { const c = D.weather.current, d = D.weather.daily; L.push(`🌡️ الطقس في ${S.city.name}: ${nf(c.temperature_2m, 0)}° ${wx(c.weather_code)[0]} (العظمى ${nf(d.temperature_2m_max[0], 0)}° / الصغرى ${nf(d.temperature_2m_min[0], 0)}°)`); }
  if (D.prayer) L.push(`🕌 الصلاة: ` + PRAYERS.filter(p => p[0] !== 'Sunrise').map(([k, n]) => `${n} ${t12(D.prayer.timings[k])}`).join(' | '));
  const mats = M.filter(m => m.price != null);
  if (mats.length) { L.push('', '🏗️ مواد البناء:'); mats.forEach(m => L.push(`• ${m.name}: ${nf(m.price)} ${S.currency} / ${m.unit}${m.demo ? ' (تجريبي)' : ''}`)); }
  return L.join('\n');
}

/* prayer reminders & daily summary (checked every 20s) */
function periodic() {
  const now = new Date(), today = ymd();
  if (D.prayer && (D.prayer.day !== today)) loadPrayer().then(() => { saveD(); renderPrayer(); }).catch(() => { });
  if (D.prayer && D.prayer.day === today && (S.prayerRemind || S.prayerAdhan)) {
    const fired = store.get('pfired', {});
    for (const [k, n] of PRAYERS) {
      if (k === 'Sunrise') continue;
      const d = prayerDate(k); if (!d) continue; const diff = (d - now) / 60000;
      const kp = today + k + 'p', ka = today + k + 'a';
      if (S.prayerRemind && S.prayerBefore > 0 && diff <= S.prayerBefore && diff > 0 && !fired[kp] && diff > S.prayerBefore - 3) { fire(`🕌 اقترب موعد صلاة ${n}`, `بعد ${nf(Math.ceil(diff), 0)} دقائق — ${t12(D.prayer.timings[k])}`, { email: false }); fired[kp] = 1; }
      if (S.prayerAdhan && diff <= 0 && diff > -3 && !fired[ka]) { fire(`🕌 حان الآن موعد أذان ${n}`, `${S.city.name} — ${t12(D.prayer.timings[k])}`, { email: false }); fired[ka] = 1; }
    }
    Object.keys(fired).forEach(x => { if (!x.startsWith(today)) delete fired[x]; });
    store.set('pfired', fired);
  }
  if (S.dailyOn && S.dailyTime && store.get('dailySent') !== today) {
    const [h, m] = S.dailyTime.split(':').map(Number);
    if (now.getHours() * 60 + now.getMinutes() >= h * 60 + m && Date.now() - lastRefresh < 5 * 60000) {
      store.set('dailySent', today);
      const s = summary();
      if (S.dailyEmail) sendEmail('ملخص اليوم — لوحة المتابعة', s).catch(e => toast('تعذّر إرسال الإيميل', e.message));
      if (S.dailyNtfy && S.ntfy) ntfy('☀️ ملخص اليوم', s).catch(() => { });
      localNotify('☀️ ملخص اليوم', 'تم تجهيز ملخص الأسعار والطقس والصلاة');
    }
  }
  if (Date.now() - lastRefresh > S.refreshMin * 60000) refreshAll();
}

/* ---------- UI helpers ---------- */
function toast(title, body = '', ms = 4500) {
  const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `<b>${esc(title)}</b>${esc(body)}`; $('#toasts').appendChild(t);
  setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, ms);
}
function modal(html) { $('#modal').innerHTML = html; $('#modalWrap').classList.add('show'); }
function closeModal() { $('#modalWrap').classList.remove('show'); }
$('#modalWrap').addEventListener('click', e => { if (e.target.id === 'modalWrap') closeModal(); });

function applyTheme() {
  const r = document.documentElement, st = r.style;
  r.dataset.theme = S.theme;
  st.setProperty('--bg1', S.bg[0]); st.setProperty('--bg2', S.bg[1]); st.setProperty('--bg3', S.bg[2]);
  st.setProperty('--accent', S.accent);
  const [cr, cg, cb] = [1, 3, 5].map(i => parseInt(S.accent.slice(i, i + 2), 16) / 255);
  st.setProperty('--on-accent', (0.299 * cr + 0.587 * cg + 0.114 * cb) > 0.62 ? '#1a1a1a' : '#ffffff'); st.setProperty('--alpha', S.alpha); st.setProperty('--blur', S.blur + 'px'); st.setProperty('--radius', S.radius + 'px');
  $('meta[name=theme-color]').content = S.bg[0];
}
function tickClock() {
  const n = new Date();
  $('#clock').textContent = n.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const hj = n.toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-' + (S.digits === 'arab' ? 'arab' : 'latn'), { day: 'numeric', month: 'long', year: 'numeric' });
  $('#dates').textContent = n.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + hj;
  tickCountdown();
}

/* ---------- materials editing ---------- */
function editMaterial(id) {
  const m = M.find(x => x.id === id) || { name: '', unit: '', price: '' };
  modal(`<h3>${id ? 'تعديل مادة' : 'إضافة مادة بناء'}</h3>
    <div class="field"><label>اسم المادة</label><input type="text" id="mName" value="${esc(m.name)}" placeholder="مثال: حديد تسليح"></div>
    <div class="field"><label>الوحدة</label><input type="text" id="mUnit" value="${esc(m.unit)}" placeholder="طن / م³ / ألف طوبة"></div>
    <div class="field"><label>السعر (${S.currency})</label><input type="number" id="mPrice" step="any" inputmode="decimal" value="${m.price ?? ''}"></div>
    <div class="modal-actions"><button class="btn primary" id="mSave">حفظ</button><button class="btn" id="mCancel">إلغاء</button></div>`);
  $('#mCancel').onclick = closeModal;
  $('#mSave').onclick = () => {
    const name = $('#mName').value.trim(); if (!name) return toast('أدخل اسم المادة');
    let mm = M.find(x => x.id === id);
    if (!mm) { mm = { id: uid(), hist: [], prev: null, price: null, src: 'manual' }; M.push(mm); }
    mm.name = name; mm.unit = $('#mUnit').value.trim();
    const p = toNum($('#mPrice').value); if (p != null) { if (mm.demo) { mm.prev = null; mm.hist = []; mm.price = null; } setMatPrice(mm, p); }
    mm.demo = false; if (mm.src === 'demo') mm.src = 'manual';
    saveM(); closeModal(); renderMaterials(); renderAlerts(); checkAlerts();
  };
}

/* ---------- global click actions ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id;
  if (a === 'mat-add') editMaterial(null);
  if (a === 'email-setup') { openDrawer(); setTimeout(() => { $('#secEmail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#eTo')?.focus({ preventScroll: true }); }, 380); }
  if (a === 'mat-edit') editMaterial(id);
  if (a === 'mat-del') { const m = M.find(x => x.id === id); if (m && confirm(`حذف «${m.name}»؟`)) { M = M.filter(x => x.id !== id); R = R.filter(r => r.metric !== 'mat:' + id); saveM(); saveR(); renderMaterials(); renderAlerts(); } }
  if (a === 'mat-sync') {
    if (!S.materialsUrl) { openDrawer(); setTimeout(() => $('#sMatUrl')?.focus(), 400); return toast('أضف رابط جدول الأسعار أولاً', 'من قسم «مصدر أسعار مواد البناء»'); }
    try { await loadMaterials(); renderMaterials(); checkAlerts(); toast('تمت مزامنة أسعار مواد البناء ✓'); } catch (er) { toast('تعذّرت المزامنة', er.message); }
  }
  if (a === 'rule-add') {
    const v = toNum($('#nrVal').value); if (v == null) return toast('أدخل قيمة التنبيه');
    R.push({ id: uid(), metric: $('#nrMetric').value, op: $('#nrOp').value, value: v, on: true }); saveR(); checkAlerts(); renderAlerts(); toast('تمت إضافة التنبيه ✓');
  }
  if (a === 'rule-del') { R = R.filter(r => r.id !== id); saveR(); renderAlerts(); }
  if (a === 'log-clear') { LOG = []; store.set('log', LOG); renderAlerts(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.act === 'rule-tog') { const r = R.find(x => x.id === t.dataset.id); if (r) { r.on = t.checked; r.fired = false; r.base = null; saveR(); } }
});

$('#btnRefresh').onclick = () => refreshAll(true);
$('#btnSummary').onclick = () => {
  const s = summary();
  modal(`<h3>✉︎ إرسال ملخص اليوم</h3><div class="menu-list">
    <button class="btn" id="smMail">📧 فتح تطبيق البريد (Mail / Gmail)</button>
    <button class="btn" id="smEjs">🚀 إرسال مباشر لإيميلك ${S.ejs.to ? '(' + esc(S.ejs.to) + ')' : '— أضفه من الإعدادات'}</button>
    <button class="btn" id="smNtfy">📱 إرسال إشعار للموبايل</button>
    ${navigator.share ? '<button class="btn" id="smShare">↗︎ مشاركة (واتساب، رسائل…)</button>' : ''}
    <button class="btn" id="smCopy">📋 نسخ النص</button></div>
    <pre style="white-space:pre-wrap;font-size:.75rem;margin-top:12px;max-height:180px;overflow:auto" class="muted">${esc(s)}</pre>
    <div class="modal-actions"><button class="btn" onclick="closeModal()">إغلاق</button></div>`);
  $('#smMail').onclick = () => { location.href = `mailto:${encodeURIComponent(S.ejs.to || '')}?subject=${encodeURIComponent('ملخص اليوم — لوحة المتابعة')}&body=${encodeURIComponent(s)}`; };
  $('#smEjs').onclick = async () => { try { await sendEmail('ملخص اليوم — لوحة المتابعة', s); toast('تم إرسال الإيميل ✓'); closeModal(); } catch (er) { toast('تعذّر الإرسال', er.message); } };
  $('#smNtfy').onclick = async () => { try { await ntfy('☀️ ملخص اليوم', s); toast('تم الإرسال للموبايل ✓'); closeModal(); } catch (er) { toast('تعذّر الإرسال', er.message); } };
  $('#smShare') && ($('#smShare').onclick = () => navigator.share({ title: 'ملخص اليوم', text: s }).catch(() => { }));
  $('#smCopy').onclick = () => navigator.clipboard.writeText(s).then(() => toast('تم النسخ ✓'));
};

/* ---------- settings drawer ---------- */
function openDrawer() { renderDrawer(); $('#drawer').classList.add('open'); $('#scrim').classList.add('show'); }
function closeDrawer() { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('show'); }
$('#btnSettings').onclick = openDrawer; $('#scrim').onclick = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeDrawer(); closeModal(); } });

const sw = (id, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
function renderDrawer() {
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  $('#drawer').innerHTML = `
  <div class="d-head"><h2 style="font-size:1.15rem">⚙︎ الإعدادات</h2><button class="icon-btn" id="dClose" aria-label="إغلاق">✕</button></div>

  <h3>🎨 المظهر والزجاج</h3>
  <div class="presets">${PRESETS.map((p, i) => `<div class="preset ${S.bg.join() === p.bg.join() ? 'on' : ''}" data-p="${i}" title="${p.n}" style="background:linear-gradient(135deg,${p.bg.join(',')})"><i style="background:${p.accent}"></i></div>`).join('')}</div>
  <div class="field" style="margin-top:12px"><label>الوضع</label><div class="seg"><button data-th="dark" class="${S.theme === 'dark' ? 'on' : ''}">🌙 داكن</button><button data-th="light" class="${S.theme === 'light' ? 'on' : ''}">☀️ فاتح</button></div></div>
  <div class="field"><label>ألوان الخلفية</label><div style="display:flex;gap:6px"><input type="color" id="c0" value="${S.bg[0]}"><input type="color" id="c1" value="${S.bg[1]}"><input type="color" id="c2" value="${S.bg[2]}"></div></div>
  <div class="field"><label>اللون الرئيسي</label><input type="color" id="cA" value="${S.accent}"></div>
  <div class="field col"><label>شفافية الزجاج: <b id="vAlpha">${Math.round(S.alpha * 100)}%</b></label><input type="range" id="rAlpha" min="0" max="60" value="${Math.round(S.alpha * 100)}"></div>
  <div class="field col"><label>درجة التغبيش (Blur): <b id="vBlur">${S.blur}px</b></label><input type="range" id="rBlur" min="0" max="40" value="${S.blur}"></div>
  <div class="field col"><label>استدارة الحواف: <b id="vRad">${S.radius}px</b></label><input type="range" id="rRad" min="6" max="34" value="${S.radius}"></div>
  <div class="field"><label>شكل الأرقام</label><div class="seg"><button data-dg="latn" class="${S.digits === 'latn' ? 'on' : ''}">123</button><button data-dg="arab" class="${S.digits === 'arab' ? 'on' : ''}">١٢٣</button></div></div>

  <h3>📍 الموقع والعملة</h3>
  <div class="field col"><label>المدينة الحالية: <b>${esc(S.city.name)}</b></label>
    <div style="display:flex;gap:6px"><input type="search" id="citySearch" placeholder="ابحث عن مدينة…"><button class="btn" id="cityGo">بحث</button></div>
    <ul class="results" id="cityRes"></ul><button class="btn sm" id="geoBtn" style="align-self:flex-start">📍 تحديد موقعي تلقائياً</button></div>
  <div class="field"><label>العملة المحلية</label><select id="sCur" style="max-width:200px">${Object.keys(CUR).map(c => `<option value="${c}" ${c === S.currency ? 'selected' : ''}>${CUR[c][1]} ${CUR[c][0]}</option>`).join('')}</select></div>
  <div class="field col"><label>العملات المعروضة</label><div class="chips">${Object.keys(CUR).filter(c => c !== S.currency).map(c => `<span class="chip ${S.watch.includes(c) ? 'on' : ''}" data-w="${c}">${CUR[c][1]} ${c}</span>`).join('')}</div></div>
  <div class="field"><label>طريقة حساب مواقيت الصلاة</label><select id="sMethod" style="max-width:200px">${Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${+k === +S.method ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
  <div class="field"><label>هامش سعر الصاغة على الذهب %</label><input type="number" id="sPrem" step="0.1" value="${S.goldPremium}" style="max-width:90px"></div>
  <div class="help">السعر المعروض هو السعر العالمي محوّلاً لعملتك؛ أضف نسبة ليقترب من سعر السوق المحلي.</div>

  <h3>🔄 التحديث التلقائي</h3>
  <div class="field"><label>تحديث البيانات كل</label><select id="sRef" style="max-width:140px">${[5, 10, 15, 30, 60].map(m => `<option value="${m}" ${m === S.refreshMin ? 'selected' : ''}>${m} دقيقة</option>`).join('')}</select></div>
  <div class="field col"><label>🏗️ مصدر أسعار مواد البناء (رابط CSV أو JSON)</label><input type="url" id="sMatUrl" value="${esc(S.materialsUrl)}" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" dir="ltr"></div>
  <div class="btn-row"><button class="btn sm primary" id="sMatOfficial">🇪🇬 استخدام الأسعار الرسمية المصرية</button></div>
  <div class="help">المصدر الرسمي: <b>بوابة الأسعار المحلية والعالمية التابعة لمجلس الوزراء</b> — أسعار الحديد (عز، بشاي، المصريين، المراكبي، العتال، والمتوسط) والأسمنت الرمادي يومياً، و<b>نشرة وزارة الإسكان الشهرية</b> لأسعار الطوب والبلوك والرمل والزلط والجبس. باقي المواد (سيراميك، خشب…) أدخلها يدوياً.<br>أو اربط جدولك الخاص: أنشئ جدول Google Sheets بثلاثة أعمدة <code>الاسم, الوحدة, السعر</code> ← ملف ← مشاركة ← <b>النشر على الويب</b> ← اختر صيغة <code>CSV</code> ← انسخ الرابط والصقه هنا. أي تعديل في الجدول (منك أو من موردك) سيظهر على كل أجهزتك.</div>

  <h3>🕌 تنبيهات الصلاة والملخص</h3>
  <div class="field"><label>تذكير قبل الصلاة</label>${sw('sPR', S.prayerRemind)}</div>
  <div class="field"><label>عدد الدقائق قبل الأذان</label><input type="number" id="sPB" min="1" max="60" value="${S.prayerBefore}" style="max-width:80px"></div>
  <div class="field"><label>تنبيه عند الأذان</label>${sw('sPA', S.prayerAdhan)}</div>
  <div class="field"><label>ملخص يومي تلقائي</label>${sw('sDO', S.dailyOn)}</div>
  <div class="field"><label>وقت الملخص اليومي</label><input type="time" id="sDT" value="${S.dailyTime}" style="max-width:130px"></div>
  <div class="field"><label>إرسال الملخص بالإيميل</label>${sw('sDE', S.dailyEmail)}</div>
  <div class="field"><label>إرسال الملخص للموبايل</label>${sw('sDN', S.dailyNtfy)}</div>

  <h3>🔔 إشعارات هذا الجهاز</h3>
  <div class="field"><label>الإشعارات: <b>${('Notification' in window) ? ({ granted: 'مفعّلة ✓', denied: 'مرفوضة من المتصفح', default: 'غير مفعّلة' }[Notification.permission]) : 'غير مدعومة'}</b></label><button class="btn sm primary" id="nEnable">تفعيل</button><button class="btn sm" id="nTest">تجربة</button></div>
  ${isIOS && !navigator.standalone ? '<div class="help">📱 على الآيفون: اضغط زر المشاركة ↗︎ في Safari ثم «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق منها لتفعيل الإشعارات.</div>' : ''}

  <h3>📱 إشعارات الموبايل (ntfy)</h3>
  <div class="help">ثبّت تطبيق <b>ntfy</b> المجاني على الآيفون أو الأندرويد، ثم اشترك في نفس اسم القناة المكتوب هنا. ستصلك تنبيهات الأسعار والصلاة والملخص اليومي كإشعارات حتى لو كان الموبايل مقفولاً — طالما اللوحة مفتوحة على جهاز واحد على الأقل (مثل الماك).</div>
  <div class="field"><label>اسم القناة</label><div style="display:flex;gap:6px;flex:1.4"><input type="text" id="sNtfy" value="${esc(S.ntfy)}" dir="ltr" placeholder="my-dashboard-xxxx"><button class="btn sm" id="nGen">توليد</button></div></div>
  <div class="field"><label>الخادم</label><input type="url" id="sNtfyS" value="${esc(S.ntfyServer)}" dir="ltr" style="flex:1.4"></div>
  <div class="btn-row"><button class="btn sm" id="nTestM">إرسال تجربة للموبايل</button></div>

  <h3 id="secEmail">✉︎ التنبيهات على الإيميل</h3>
  <div class="help">اكتب إيميلك واضغط «حفظ وتجربة» — هتوصلك رسالة تجربة خلال دقيقة (راجع مجلد Spam أول مرة). مجاناً وبدون أي حساب إضافي، بحد أقصى حوالي 16 إيميل في اليوم.</div>
  <div class="field"><label>بريدك الإلكتروني</label><input type="email" id="eTo" value="${esc(S.ejs.to)}" dir="ltr" placeholder="name@gmail.com" style="flex:1.4" autocomplete="email"></div>
  <div class="btn-row"><button class="btn sm primary" id="eTest">💾 حفظ وتجربة</button></div>
  <div class="field"><label>إرسال تنبيهات الأسعار بالإيميل</label>${sw('eAl', S.emailAlerts)}</div>
  <div class="field"><label>إرسال الملخص اليومي بالإيميل</label>${sw('sDE2', S.dailyEmail && S.dailyOn)}</div>
  <details style="margin-top:6px"><summary class="small muted" style="cursor:pointer">إعداد متقدم: الإرسال من بريدك عبر EmailJS (بدون حد يومي)</summary>
  <div class="help" style="margin-top:8px">أنشئ حساباً مجانياً على <b>emailjs.com</b> ← اربط Gmail أو Outlook ← أنشئ قالباً يحتوي: To = <code>{{to_email}}</code>، Subject = <code>{{subject}}</code>، Content = <code>{{message}}</code> ← انسخ المعرّفات هنا. لو تركتها فارغة يُستخدم الإرسال المجاني.</div>
  <div class="field"><label>Service ID</label><input type="text" id="eSvc" value="${esc(S.ejs.service)}" dir="ltr" style="flex:1.4"></div>
  <div class="field"><label>Template ID</label><input type="text" id="eTpl" value="${esc(S.ejs.template)}" dir="ltr" style="flex:1.4"></div>
  <div class="field"><label>Public Key</label><input type="text" id="eKey" value="${esc(S.ejs.key)}" dir="ltr" style="flex:1.4"></div>
  </details>

  <h3 id="secWidget">📲 الويدجيت على الشاشة الرئيسية</h3>
  <h4 style="margin:.4rem 0">🎨 ألوان وشكل الويدجيت</h4>
  <div id="wgPrev" class="wg-prev"></div>
  <div class="field"><label>نفس ألوان اللوحة</label>${sw('wgSame', S.wg.same)}</div>
  <div id="wgOwn" ${S.wg.same ? 'hidden' : ''}>
    <div class="presets">${PRESETS.map((p, i) => `<div class="preset wpreset ${S.wg.bg.join() === p.bg.join() ? 'on' : ''}" data-p="${i}" title="${p.n}" style="background:linear-gradient(135deg,${p.bg.join(',')})"><i style="background:${p.accent}"></i></div>`).join('')}</div>
    <div class="field"><label>ألوان الخلفية</label><div style="display:flex;gap:6px"><input type="color" id="wc0" value="${S.wg.bg[0]}"><input type="color" id="wc1" value="${S.wg.bg[1]}"><input type="color" id="wc2" value="${S.wg.bg[2]}"></div></div>
    <div class="field"><label>اللون الرئيسي</label><input type="color" id="wcA" value="${S.wg.accent}"></div>
    <div class="field"><label>لون الكتابة</label><select id="wgTheme"><option value="dark" ${S.wg.theme === 'dark' ? 'selected' : ''}>أبيض (للخلفيات الداكنة)</option><option value="light" ${S.wg.theme === 'light' ? 'selected' : ''}>داكن (للخلفيات الفاتحة)</option></select></div>
    <div class="field col"><label>شفافية البلاطات: <b id="vWgTile">${Math.round(S.wg.tile * 100)}%</b></label><input type="range" id="rWgTile" min="0" max="50" value="${Math.round(S.wg.tile * 100)}"></div>
    <div class="field col"><label>استدارة الحواف: <b id="vWgRad">${S.wg.radius}px</b></label><input type="range" id="rWgRad" min="6" max="34" value="${S.wg.radius}"></div>
  </div>
  <div class="field"><label>شكل الخلفية</label><select id="wgStyle"><option value="gradient" ${S.wg.style === 'gradient' ? 'selected' : ''}>تدرّج</option><option value="mesh" ${S.wg.style === 'mesh' ? 'selected' : ''}>تدرّج ناعم متعدد</option><option value="solid" ${S.wg.style === 'solid' ? 'selected' : ''}>لون واحد</option></select></div>
  <div class="field col"><label>عتامة الخلفية — للأندرويد (أقل = تظهر خلفية الشاشة من وراها): <b id="vWgOp">${Math.round(S.wg.opacity * 100)}%</b></label><input type="range" id="rWgOp" min="0" max="100" value="${Math.round(S.wg.opacity * 100)}"></div>
  <div class="field"><label>توهّج اللون الرئيسي</label>${sw('wgGlow', S.wg.glow)}</div>
  <div class="field"><label>إظهار مواد البناء (في الحجم الكبير)</label>${sw('wgMats', S.wg.mats)}</div>
  <div class="help">الألوان تتطبّق على ويدجيت الأندرويد فوراً لما تفتح تطبيق «لوحتي» (حدّثه لآخر نسخة من الزرار تحت)، وعلى الآيفون بعد ما تنسخ الكود من جديد. كبّر الويدجيت على الشاشة الرئيسية عشان تظهر الصلوات والعملات ومواد البناء والتوقعات.</div>
  <div class="help"><b>🍎 الآيفون والآيباد (ويظهر على سطح مكتب الماك أيضاً):</b><br>
  1) ثبّت تطبيق <b>Scriptable</b> المجاني من App Store.<br>
  2) اضغط «نسخ كود ويدجيت الآيفون» هنا (من الآيفون نفسه).<br>
  3) افتح Scriptable ← اضغط <b>＋</b> ← الصق الكود ← سمِّه «لوحتي».<br>
  4) اضغط مطولاً على الشاشة الرئيسية ← <b>＋</b> ← Scriptable ← اختر الحجم ← اضغط على الويدجيت ← Script: «لوحتي».<br>
  💻 على الماك (macOS 14 أو أحدث): كليك يمين على سطح المكتب ← «تعديل عناصر الواجهة» ← ستجد ويدجيتات الآيفون، اسحب Scriptable للمكتب.</div>
  <div class="btn-row"><button class="btn sm primary" id="wCopy">📋 نسخ كود ويدجيت الآيفون</button>${navigator.share ? '<button class="btn sm" id="wShare">↗︎ مشاركة الكود</button>' : ''}</div>
  <div class="help"><b>🤖 الأندرويد — ويدجيت حقيقي:</b> حمّل تطبيق «لوحتي» وثبّته (اسمح بالتثبيت من مصادر غير معروفة لو طلب)، افتحه مرة واضبط إعداداتك داخله، ثم اضغط مطولاً على الشاشة الرئيسية ← الأدوات (Widgets) ← «لوحتي».</div>
  <div class="btn-row"><a class="btn sm primary" href="https://github.com/MRDecoration/dashboard/releases/latest/download/Lawhati.apk">⬇︎ تحميل تطبيق الأندرويد (APK)</a></div>
  <div class="help"><b>🌐 ويدجيت ويب (أي جهاز):</b> افتح صفحة الويدجيت ← في Chrome اختر ⋮ ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». على الماك تفتح كنافذة صغيرة تقدر تخليها جنب شغلك.</div>
  <div class="btn-row"><a class="btn sm" href="widget.html" target="_blank" rel="noopener">🪟 فتح صفحة الويدجيت</a></div>
  <div class="help">بعد تغيير العملة أو المدينة أو الأسعار اليدوية، انسخ كود الآيفون من جديد والصقه مكان القديم في Scriptable.</div>

  <h3>💾 النسخ الاحتياطي والنقل بين الأجهزة</h3>
  <div class="help">صدّر إعداداتك ومواد البناء والتنبيهات من الماك واستوردها على الموبايل.</div>
  <div class="btn-row"><button class="btn sm" id="bExp">⬇︎ تصدير</button><label class="btn sm">⬆︎ استيراد<input type="file" id="bImp" accept=".json" hidden></label><button class="btn sm danger" id="bReset">إعادة ضبط المظهر</button></div>`;

  const D_ = $('#drawer'), live = () => { applyTheme(); saveS(); };
  $('#dClose').onclick = closeDrawer;
  $$('.preset', D_).forEach(p => p.onclick = () => { const P = PRESETS[p.dataset.p]; S.bg = [...P.bg]; S.accent = P.accent; S.theme = P.theme; live(); renderDrawer(); });
  $$('[data-th]', D_).forEach(b => b.onclick = () => { S.theme = b.dataset.th; live(); renderDrawer(); });
  $$('[data-dg]', D_).forEach(b => b.onclick = () => { S.digits = b.dataset.dg; saveS(); renderAll(); tickClock(); renderDrawer(); });
  ['c0', 'c1', 'c2'].forEach((id, i) => $('#' + id).oninput = e => { S.bg[i] = e.target.value; live(); });
  $('#cA').oninput = e => { S.accent = e.target.value; live(); };
  $('#rAlpha').oninput = e => { S.alpha = e.target.value / 100; $('#vAlpha').textContent = e.target.value + '%'; live(); };
  $('#rBlur').oninput = e => { S.blur = +e.target.value; $('#vBlur').textContent = S.blur + 'px'; live(); };
  $('#rRad').oninput = e => { S.radius = +e.target.value; $('#vRad').textContent = S.radius + 'px'; live(); };

  const pickCity = c => { S.city = c; saveS(); toast('تم تغيير المدينة إلى ' + c.name); D.prayer = null; refreshAll(); renderDrawer(); };
  const search = async () => {
    const q = $('#citySearch').value.trim(); if (!q) return;
    try {
      const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=ar`);
      $('#cityRes').innerHTML = (j.results || []).map((r, i) => `<li data-i="${i}">${esc(r.name)}${r.admin1 ? '، ' + esc(r.admin1) : ''} — ${esc(r.country || '')}</li>`).join('') || '<li>لا توجد نتائج</li>';
      $$('#cityRes li[data-i]').forEach(li => li.onclick = () => { const r = j.results[li.dataset.i]; pickCity({ name: r.name, lat: r.latitude, lon: r.longitude }); });
    } catch { toast('تعذّر البحث'); }
  };
  $('#cityGo').onclick = search; $('#citySearch').onkeydown = e => { if (e.key === 'Enter') search(); };
  $('#geoBtn').onclick = () => {
    if (!navigator.geolocation) return toast('تحديد الموقع غير مدعوم');
    navigator.geolocation.getCurrentPosition(async p => {
      const { latitude: lat, longitude: lon } = p.coords; let name = 'موقعي';
      try { const j = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ar`); name = j.city || j.locality || j.principalSubdivision || name; } catch { }
      pickCity({ name, lat: +lat.toFixed(4), lon: +lon.toFixed(4) });
    }, () => toast('لم يتم السماح بتحديد الموقع'));
  };
  $('#sCur').onchange = e => { S.currency = e.target.value; S.watch = S.watch.filter(c => c !== S.currency); if (!S.watch.length) S.watch = ['USD']; saveS(); snapshot(); renderAll(); renderDrawer(); };
  $$('[data-w]', D_).forEach(c => c.onclick = () => { const w = c.dataset.w; S.watch = S.watch.includes(w) ? S.watch.filter(x => x !== w) : [...S.watch, w]; c.classList.toggle('on'); saveS(); renderFx(); renderAlerts(); });
  $('#sMethod').onchange = e => { S.method = +e.target.value; saveS(); loadPrayer().then(() => { saveD(); renderPrayer(); }); };
  $('#sPrem').onchange = e => { S.goldPremium = toNum(e.target.value) || 0; saveS(); renderGold(); renderAlerts(); };
  $('#sRef').onchange = e => { S.refreshMin = +e.target.value; saveS(); };
  $('#sMatOfficial').onclick = () => { $('#sMatUrl').value = OFFICIAL_MATS; $('#sMatUrl').dispatchEvent(new Event('change')); };
  $('#sMatUrl').onchange = async e => {
    S.materialsUrl = e.target.value.trim(); saveS();
    if (S.materialsUrl) try { await loadMaterials(); renderMaterials(); renderAlerts(); toast('تم ربط مصدر الأسعار ✓'); } catch (er) { toast('تعذّر قراءة الرابط', 'تأكد أن الجدول منشور بصيغة CSV — ' + er.message); }
    else renderMaterials();
  };
  const bind = (id, fn) => $('#' + id).onchange = e => { fn(e.target.type === 'checkbox' ? e.target.checked : e.target.value); saveS(); renderAlerts(); };
  bind('sPR', v => S.prayerRemind = v); bind('sPB', v => S.prayerBefore = Math.max(1, +v || 10)); bind('sPA', v => S.prayerAdhan = v);
  bind('sDO', v => S.dailyOn = v); bind('sDT', v => { S.dailyTime = v; store.set('dailySent', null); }); bind('sDE', v => S.dailyEmail = v); bind('sDN', v => S.dailyNtfy = v);
  bind('sNtfy', v => S.ntfy = v.trim()); bind('sNtfyS', v => S.ntfyServer = v.trim() || 'https://ntfy.sh');
  bind('eTo', v => { S.ejs.to = v.trim(); if (validEmail(S.ejs.to) && !store.get('emailSetOnce')) { S.emailAlerts = true; store.set('emailSetOnce', 1); renderDrawer(); } });
  bind('sDE2', v => { S.dailyEmail = v; if (v) S.dailyOn = true; renderDrawer(); }); bind('eSvc', v => S.ejs.service = v.trim()); bind('eTpl', v => S.ejs.template = v.trim()); bind('eKey', v => S.ejs.key = v.trim()); bind('eAl', v => S.emailAlerts = v);

  $('#nEnable').onclick = async () => {
    if (!('Notification' in window)) return toast('المتصفح لا يدعم الإشعارات', 'على الآيفون: أضف التطبيق للشاشة الرئيسية أولاً');
    const p = await Notification.requestPermission(); S.notif = p === 'granted'; saveS(); renderDrawer(); renderAlerts();
    toast(S.notif ? 'تم تفعيل الإشعارات ✓' : 'لم يتم السماح بالإشعارات');
  };
  $('#nTest').onclick = () => { if (!S.notif) return toast('فعّل الإشعارات أولاً'); localNotify('🔔 تجربة', 'الإشعارات تعمل بنجاح'); };
  $('#nGen').onclick = () => { S.ntfy = 'dash-' + uid() + uid(); $('#sNtfy').value = S.ntfy; saveS(); renderAlerts(); toast('تم توليد اسم قناة', 'اشترك بنفس الاسم في تطبيق ntfy'); };
  $('#nTestM').onclick = async () => { try { await ntfy('🔔 تجربة من لوحة المتابعة', 'إشعارات الموبايل تعمل بنجاح ✓'); toast('تم الإرسال ✓', 'تحقق من تطبيق ntfy على موبايلك'); } catch (er) { toast('تعذّر الإرسال', er.message); } };
  $('#eTest').onclick = async () => {
    S.ejs.to = $('#eTo').value.trim();
    if (!validEmail(S.ejs.to)) return toast('اكتب بريداً إلكترونياً صحيحاً');
    if (!store.get('emailSetOnce')) { S.emailAlerts = true; store.set('emailSetOnce', 1); }
    saveS(); renderAlerts();
    const b = $('#eTest'); b.disabled = true; b.textContent = 'جارٍ الإرسال…';
    try { await sendEmail('✅ تم تفعيل تنبيهات الإيميل — لوحة المتابعة', 'من الآن ستصلك تنبيهات الأسعار على هذا البريد.\n\n' + summary()); toast('تم إرسال إيميل التجربة ✓', 'راجع بريدك (وأيضاً مجلد Spam)'); }
    catch (er) { toast('تعذّر إرسال الإيميل', er.message); }
    b.disabled = false; b.textContent = '💾 حفظ وتجربة'; renderDrawer();
  };
  let tpl = null;
  fetch('widget-ios.js?v=' + Date.now()).then(r => r.text()).then(t => tpl = t).catch(() => { });
  const widgetCode = () => {
    if (!tpl) return null;
    const cfg = {
      url: location.href.split(/[?#]/)[0].replace(/index\.html$/, ''), currency: S.currency, watch: S.watch.filter(c => c !== S.currency),
      city: S.city.name, lat: S.city.lat, lon: S.city.lon, method: S.method, goldPremium: +S.goldPremium || 0, materialsUrl: S.materialsUrl ? new URL(S.materialsUrl, location.href).href : '',
      materials: M.filter(m => m.price != null && !m.demo).map(m => ({ name: m.name, unit: m.unit, price: m.price })),
      theme: wgEff().theme, bg: wgEff().bg, accent: wgEff().accent, alpha: wgEff().tile, radius: wgEff().radius,
      style: S.wg.style, glow: S.wg.glow, mats: S.wg.mats, digits: S.digits,
    };
    return tpl.replace('__CFG__', JSON.stringify(cfg, null, 2));
  };
  // ألوان الويدجيت + معاينة حيّة
  const wgPrev = () => {
    const w = wgEff(), op = S.wg.opacity, hex = (c, a) => c + Math.round(a * 255).toString(16).padStart(2, '0');
    const bg = S.wg.style === 'solid' ? hex(w.bg[0], op) : S.wg.style === 'mesh'
      ? `radial-gradient(circle at 85% 15%,${hex(w.bg[2], op)},transparent 60%),radial-gradient(circle at 15% 90%,${hex(w.bg[1], op)},transparent 60%),linear-gradient(225deg,${w.bg.map(c => hex(c, op)).join(',')})`
      : `linear-gradient(135deg,${w.bg.map(c => hex(c, op)).join(',')})`;
    const glow = S.wg.glow ? `radial-gradient(circle at 8% 0,${hex(w.accent, .38)},transparent 55%),` : '';
    const lt = w.theme === 'light', tx = lt ? '#14213d' : '#fff';
    const tile = lt ? `rgba(255,255,255,${Math.min(.85, w.tile * 2.4 + .18)})` : `rgba(255,255,255,${w.tile * .75 + .03})`;
    const [cr, cg, cb] = [1, 3, 5].map(i => parseInt(w.accent.slice(i, i + 2), 16) / 255), on = (0.299 * cr + 0.587 * cg + 0.114 * cb) > .62 ? '#111' : '#fff';
    $('#wgPrev').innerHTML = `<div class="wgp" style="background:${glow}${bg};color:${tx};border-radius:${w.radius}px;--t:${tile};--a:${w.accent};--r:${Math.max(8, w.radius * .62)}px">
      <div class="wgp-h"><div><b>السبت 12 ديسمبر</b><small>22 جمادى الآخرة · ${esc(S.city.name)}</small></div><span class="wgp-pill" style="color:${on}">العصر · بعد 1:24:05</span></div>
      <div class="wgp-row"><div class="wgp-t"><small>☀️ ${esc(S.city.name)}</small><b>24°</b><small>صافٍ · ↑27° ↓15°</small></div><div class="wgp-t"><small>🪙 ذهب عيار 21</small><b>5,840</b><svg viewBox="0 0 100 24" preserveAspectRatio="none"><polyline fill="none" stroke="${w.accent}" stroke-width="2" points="0,18 20,15 40,17 60,9 80,11 100,4"/></svg></div></div>
      <div class="wgp-t wgp-pr">${['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].map((n, i) => `<span class="${i === 2 ? 'on' : ''}" style="${i === 2 ? 'color:' + on : ''}"><small>${n}</small><b>${['5:12', '11:48', '2:39', '5:00', '6:21'][i]}</b></span>`).join('')}</div></div>`;
  };
  wgPrev();
  const wgLive = () => { saveS(); wgPrev(); };
  $('#wgSame').onchange = e => { S.wg.same = e.target.checked; if (!S.wg.same && S.wg.bg.join() === DEF.wg.bg.join()) { S.wg.bg = [...S.bg]; S.wg.accent = S.accent; S.wg.theme = S.theme; S.wg.radius = S.radius; S.wg.tile = S.alpha; } $('#wgOwn').hidden = S.wg.same; wgLive(); };
  $$('.wpreset', D_).forEach(p => p.onclick = () => { const P = PRESETS[p.dataset.p]; S.wg.bg = [...P.bg]; S.wg.accent = P.accent; S.wg.theme = P.theme; $$('.wpreset', D_).forEach(x => x.classList.toggle('on', x === p)); ['wc0', 'wc1', 'wc2'].forEach((id, i) => $('#' + id).value = P.bg[i]); $('#wcA').value = P.accent; $('#wgTheme').value = P.theme; wgLive(); });
  ['wc0', 'wc1', 'wc2'].forEach((id, i) => $('#' + id).oninput = e => { S.wg.bg[i] = e.target.value; wgLive(); });
  $('#wcA').oninput = e => { S.wg.accent = e.target.value; wgLive(); };
  $('#wgTheme').onchange = e => { S.wg.theme = e.target.value; wgLive(); };
  $('#wgStyle').onchange = e => { S.wg.style = e.target.value; wgLive(); };
  $('#rWgTile').oninput = e => { S.wg.tile = e.target.value / 100; $('#vWgTile').textContent = e.target.value + '%'; wgLive(); };
  $('#rWgRad').oninput = e => { S.wg.radius = +e.target.value; $('#vWgRad').textContent = S.wg.radius + 'px'; wgLive(); };
  $('#rWgOp').oninput = e => { S.wg.opacity = e.target.value / 100; $('#vWgOp').textContent = e.target.value + '%'; wgLive(); };
  $('#wgGlow').onchange = e => { S.wg.glow = e.target.checked; wgLive(); };
  $('#wgMats').onchange = e => { S.wg.mats = e.target.checked; wgLive(); };
  $('#wCopy').onclick = () => {
    const code = widgetCode(); if (!code) return toast('لحظة… جارٍ تجهيز الكود', 'حاول مرة أخرى بعد ثانية');
    navigator.clipboard.writeText(code).then(() => toast('تم نسخ كود الويدجيت ✓', 'الصقه في تطبيق Scriptable')).catch(() => {
      modal(`<h3>انسخ الكود</h3><textarea id="wTa" readonly style="width:100%;height:240px;direction:ltr;font-size:.7rem;background:rgba(0,0,0,.25);color:inherit;border-radius:10px;padding:8px">${esc(code)}</textarea><div class="modal-actions"><button class="btn" onclick="closeModal()">إغلاق</button></div>`);
      const ta = $('#wTa'); ta.focus(); ta.select();
    });
  };
  $('#wShare') && ($('#wShare').onclick = () => { const code = widgetCode(); if (code) navigator.share({ title: 'ويدجيت لوحتي', text: code }).catch(() => { }); });
  $('#bExp').onclick = () => {
    const blob = new Blob([JSON.stringify({ v: 1, settings: S, materials: M, rules: R }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dashboard-backup-${ymd()}.json`; a.click();
  };
  $('#bImp').onchange = async e => {
    try {
      const j = JSON.parse(await e.target.files[0].text());
      if (j.settings) { S = { ...DEF, ...j.settings }; S.ejs = { ...DEF.ejs, ...(S.ejs || {}) }; saveS(); }
      if (j.materials) { M = j.materials; saveM(); } if (j.rules) { R = j.rules; saveR(); }
      applyTheme(); renderDrawer(); refreshAll(); toast('تم الاستيراد ✓');
    } catch { toast('ملف غير صالح'); }
  };
  $('#bReset').onclick = () => { Object.assign(S, { theme: DEF.theme, bg: [...DEF.bg], accent: DEF.accent, alpha: DEF.alpha, blur: DEF.blur, radius: DEF.radius }); live(); renderDrawer(); };
}

/* ---------- boot ---------- */
applyTheme(); renderAll(); tickClock();
setInterval(tickClock, 1000);
setInterval(periodic, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) periodic(); });
window.addEventListener('online', () => refreshAll());
refreshAll();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
