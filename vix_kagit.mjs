// VIX kopya kâğıdı: 1990'dan bu yana her VIX kapanışından sonra S&P 500 ne yaptı?
// Çıktı: data/vix_kagit.json  ·  Kullanım: node vix_kagit.mjs  (test: --dosya klasör, TradingView JSON'ları)
import fs from 'node:fs';

const arg = process.argv.indexOf('--dosya'), KL = arg > 0 ? process.argv[arg + 1] : null;
const gun = t => new Date(t).toISOString().slice(0, 10);

import { yahoo as yh } from './sar.mjs';
const bekle = ms => new Promise(s => setTimeout(s, ms));
async function yahoo(sym) { // sırayla, yavaş: Yahoo 429 vermesin
  for (let k = 0; k < 4; k++) {
    try { const x = await yh(sym, false); if (x && x.t.length) { const o = new Map(); x.t.forEach((t, i) => o.set(gun(t - 4 * 3600e3), x.c[i])); return o; } } catch (e) { console.warn(sym, e.message); }
    await bekle(8000 * (k + 1));
  }
  return new Map();
}
function dosya(...ad) { // TradingView sütun JSON'ları (yerel test)
  const o = new Map();
  for (const a of ad) { const p = `${KL}/${a}.json`; if (!fs.existsSync(p)) continue; const b = JSON.parse(fs.readFileSync(p)).bars; b.t.forEach((t, i) => o.set(gun(t * 1000), b.c[i])); }
  return o;
}
const [V, S, V3, V9, V6] = KL
  ? [dosya('VIXa', 'VIX'), dosya('SPXa', 'SPX'), dosya('VIX3M'), dosya('V9D'), dosya('V6M')]
  : await (async () => { const o = []; for (const s of ['^VIX', '^GSPC', '^VIX3M', '^VIX9D', '^VIX6M']) { o.push(await yahoo(s)); await bekle(3000); } return o; })();
if (!KL) { // 1990–1999: sabit arşiv (geçmiş değişmez); Yahoo bu sayfada 2000'den başlıyor
  const A = JSON.parse(fs.readFileSync('data/vix_1990lar.json'));
  for (const [k, x] of Object.entries(A.vix)) if (!V.has(k)) V.set(k, x);
  for (const [k, x] of Object.entries(A.spx)) if (!S.has(k)) S.set(k, x);
}
if (V.size < 5000 || S.size < 5000) { console.error('veri yetersiz', V.size, S.size); process.exit(1); }

const d = [...V.keys()].filter(x => S.has(x) && x >= '1990-01-02').sort(), n = d.length;
const v = d.map(x => V.get(x)), s = d.map(x => S.get(x));
const r = s.map((x, i) => i ? x / s[i - 1] - 1 : NaN), nx = r.map((_, i) => i < n - 1 ? Math.abs(r[i + 1]) : NaN);
const fw = k => s.map((x, i) => i + k < n ? s[i + k] / x - 1 : NaN);
const F1 = fw(21), F3 = fw(63), F12 = fw(252);
const rv = d.map((_, i) => { if (i + 21 >= n) return NaN; const a = r.slice(i + 1, i + 22), m = a.reduce((p, c) => p + c, 0) / 21; return Math.sqrt(a.reduce((p, c) => p + (c - m) ** 2, 0) / 20 * 252) * 100; });
const ok = a => a.filter(x => Number.isFinite(x));
const med = a => { a = ok(a).sort((x, y) => x - y); const m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : null; };
const pay = (a, f) => { a = ok(a); return a.length ? a.filter(f).length / a.length * 100 : null; };
const pct = p => { const a = [...v].sort((x, y) => x - y), h = (a.length - 1) * p / 100, lo = Math.floor(h); return a[lo] + (a[Math.ceil(h)] - a[lo]) * (h - lo); };
const R = (x, k = 1) => x == null || !Number.isFinite(x) ? null : +x.toFixed(k);
const sec = (a, I) => I.map(i => a[i]);

const BANT = [[0, 12, '12 altı'], [12, 15, '12–15'], [15, 20, '15–20'], [20, 25, '20–25'], [25, 30, '25–30'], [30, 40, '30–40'], [40, 1e9, '40+'], [0, 1e9, 'Her gün']];
const yillar = new Set(d.map(x => x.slice(0, 4))).size, seviye = [], sonra = [], vixsonra = [];
for (const [lo, hi, ad] of BANT) {
  const I = d.map((_, i) => i).filter(i => v[i] >= lo && v[i] < hi), a = sec(nx, I);
  seviye.push({ ad, pay: R(I.length / n * 100, 0), tipik: R(med(a) * 100, 2), b1: R(pay(a, x => x >= .01), 0), b2: R(pay(a, x => x >= .02), 1), rv: R(med(sec(rv, I)), 0) });
  sonra.push({ ad, m1: R(med(sec(F1, I)) * 100), h1: R(pay(sec(F1, I), x => x > 0), 0), m3: R(med(sec(F3, I)) * 100), h3: R(pay(sec(F3, I), x => x > 0), 0),
    m12: R(med(sec(F12, I)) * 100), h12: R(pay(sec(F12, I), x => x > 0), 0), kotu: R(Math.min(...ok(sec(F1, I))) * 100, 0) });
  const J = I.filter(i => i + 21 < n);
  vixsonra.push({ ad, med: R(med(J.map(i => v[i + 21]))), dus: R(pay(J.map(i => v[i + 21] - v[i]), x => x < 0), 0), gun: I.length, yil: new Set(I.map(i => d[i].slice(0, 4))).size });
}
// Vade eğrisi
const dc = d.filter(x => V9.has(x) && V3.has(x) && V6.has(x));
const egri = {}; for (const [ad, f] of [['normal', q => q < 1], ['ters', q => q >= 1]]) {
  const X = dc.filter(x => f(V.get(x) / V3.get(x))); egri[ad] = [V9, V, V3, V6].map(M => R(med(X.map(x => M.get(x)))));
}
const ix = new Map(d.map((x, i) => [x, i])), I3 = d.filter(x => V3.has(x) && x >= '2007-12-04').map(x => ix.get(x)), oranlar = [];
for (const [ad, f] of [['Sakin <0,95', q => q < .95], ['Düz 0,95–0,99', q => q >= .95 && q < 1], ['Ters 1+', q => q >= 1], ['Her gün', () => true]]) {
  const I = I3.filter(i => f(v[i] / V3.get(d[i]))), J = I.filter(i => i + 21 < n), a = sec(nx, I);
  oranlar.push({ ad, pay: R(I.length / I3.length * 100, 0), tipik: R(med(a) * 100, 2), b2: R(pay(a, x => x >= .02), 0), vdus: R(pay(J.map(i => v[i + 21] - v[i]), x => x < 0), 0), shi: R(pay(sec(F1, J), x => x > 0), 0) });
}
// %20+ sıçrama
const J = d.map((_, i) => i).filter(i => i && v[i] / v[i - 1] - 1 >= .2), J1 = J.filter(i => i + 21 < n), Jw = J.filter(i => i + 5 < n);
const sicrama = { n: J.length, med: R(med(J.map(i => v[i]))), b2: R(pay(sec(nx, J), x => x >= .02), 0), h1: R(pay(Jw.map(i => v[i + 5] - v[i]), x => x < 0), 0),
  a1: R(pay(J1.map(i => v[i + 21] - v[i]), x => x < 0), 0), spx: R(pay(sec(F1, J1), x => x > 0), 0), her: R(pay(F1, x => x > 0), 0) };
// S&P hareketi → VIX puan
const hareket = [[-99, -3, '−%3+'], [-3, -2, '−2/−3'], [-2, -1, '−1/−2'], [-1, 0, '0/−1'], [0, 1, '0/+1'], [1, 2, '+1/+2'], [2, 3, '+2/+3'], [3, 99, '+%3+']].map(([lo, hi, ad]) => {
  const I = d.map((_, i) => i).filter(i => i && r[i] * 100 >= lo && r[i] * 100 < hi); return { ad, dv: R(med(I.map(i => v[i] - v[i - 1]))), n: I.length };
});
const sonV = v[n - 1], sonD = d[n - 1], sonO = V3.has(sonD) ? sonV / V3.get(sonD) : null;
const out = {
  guncel: new Date().toISOString(), tarih: sonD, ilk: d[0], gun: n, yillar,
  son: { vix: R(sonV, 2), oran: R(sonO, 2), bant: BANT.findIndex(([lo, hi]) => sonV >= lo && sonV < hi), obant: sonO == null ? -1 : sonO < .95 ? 0 : sonO < 1 ? 1 : 2 },
  ozet: { medyan: R(med(v)), ort: R(v.reduce((a, b) => a + b, 0) / n), min: R(Math.min(...v), 2), max: R(Math.max(...v), 2) },
  yuzdelik: [5, 10, 25, 50, 75, 90, 95, 99].map(p => [p, R(pct(p))]),
  seviye, sonra, vixsonra, egri, egri_ilk: dc[0], oranlar, sicrama, hareket
};
fs.mkdirSync('data', { recursive: true }); fs.writeFileSync('data/vix_kagit.json', JSON.stringify(out));
console.log('vix_kagit:', n, 'gün', d[0], '→', sonD, 'VIX', out.son.vix, 'oran', out.son.oran);
