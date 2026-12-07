// Strateji Lab taraması: makro listesi, kripto (SAR Radar evreni) ve BIST hisselerinde 4 stratejiyi (HP, kNN, volatilite hedefleme,
// Donchian) Lab sayfasıyla AYNI motorla (lab_motor.js) test eder → data/lab_tara.json. Kurallar: ilk %60 ayar seçimi, son %40 test, ücret %0,06.
// Kullanım: node lab_tara.mjs [--only makro|kripto|borsa] [--max 50]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { yahoo, bnDaily, gateDaily, pool, BIST } from './sar.mjs';
import { MAKRO, makroSyms, makroBuild } from './sar_engine.mjs';
import { quant, getiriMap, fxMap, usd } from './quant_motor.mjs';
const LAB = new Function(readFileSync(new URL('./lab_motor.js', import.meta.url), 'utf8') + ';return LAB;')();
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
export const ENDEKSLER = 'XU030 XU050 XU100 XU500 XUTUM XLBNK XYUZO XTUMY XYLDZ XBANA XHARZ XKOBI XTMTU XKTUM XK100 XK050 XK030 XUSRD XUSIN XGIDA XKMYA XMADN XMANA XMESY XKAGT XTAST XTEKS XUHIZ XELKT XILTM XINSA XSPOR XTCRT XTRZM XULAS XUMAL XBANK XSGRT XFINK XHOLD XGMYO XAKUR XYORT XGSYO XUTEK XBLSM'.split(' ');
const FEE = 0.0006, MAXBAR = 3000, MIN = 750, KEYS = Object.keys(LAB.STRAT);
const r3 = x => Math.round(x * 1000) / 1000;
function test(raw, short, opt2 = {}) {
  let d = raw; const N = d.c.length; if (N > MAXBAR) { const s = N - MAXBAR; d = Object.fromEntries(['t', 'o', 'h', 'l', 'c', 'v'].map(a => [a, d[a].slice(s)])); }
  if (d.c.length < MIN) return null;
  const D = LAB.prep(d), n = D.c.length - 1, sp = Math.floor(D.c.length * 0.6), out = {};
  for (const k of KEYS) {
    const R = LAB.run(D, k, { fee: FEE, short }); if (!R) continue;
    const p = R.best.p, x = p[n]; let j = n; while (j > 0 && Math.abs(p[j - 1] - x) < 1e-9) j--;
    out[k] = { kr: R.karar, g: r3(R.best.te.getiri), sh: r3(R.best.te.sharpe), dd: r3(R.best.te.maxdd), is: R.best.te.islem, bg: r3(R.bhTe.getiri), bs: r3(R.bhTe.sharpe), bt: r3(R.beat),
      yk: R.yk, ay: R.best.ad, ne: R.red[0] ? R.red[0][0] : '', x: r3(x), xt: D.t[j], xg: n - j };
  }
  // güvenlik uyarıları: art arda taban (−%9,5 ve altı) günleri, sığ işlem hacmi (son 60 gün ortalama, TL ya da USDT)
  const uy = []; let run = 0, mx = 0; for (let t = sp; t < n; t++) { if (D.r[t] <= -0.095) { run++; mx = Math.max(mx, run); } else run = 0; }
  if (opt2.taban && mx >= 3) uy.push('taban');
  let hc = 0, m = 0; for (let t = Math.max(0, n - 59); t <= n; t++) { hc += opt2.qv ? d.v[t] : D.c[t] * d.v[t]; m++; } hc /= m;
  if (opt2.sig && hc < opt2.sig) uy.push('sig');
  let q = null; if (!opt2.noq) try { q = quant(opt2.fx ? usd(d, opt2.fx) : d, D.ppy, opt2.kiyas); if (q && opt2.fx) q.usd = 1; } catch (e) {} // Quant sayfası: 16 formül ölçüleri (tüm geçmiş)
  return { n: D.c.length, t0: D.t[0], ts: D.t[sp], t1: D.t[n], hc: Math.round(hc), uy, s: out, q };
}
const dropOpen = d => { const N = d.t.length; if (N && Date.now() - d.t[N - 1] < 864e5) for (const a of ['t', 'o', 'h', 'l', 'c', 'v']) d[a] = d[a].slice(0, N - 1); return d; };
const only = opt('only'), max = +opt('max', 1e9), rows = [], t0 = Date.now();
const prev = existsSync('data/lab_tara.json') ? JSON.parse(readFileSync('data/lab_tara.json', 'utf8')) : { rows: [] };
const done = new Set();
if (!only || only === 'makro') {
  const defs = [...MAKRO, ['BIST100', 'BIST 100 endeksi', 'endeks', { y: 'XU100.IS' }]];
  const syms = [...new Set(defs.flatMap(([, , , def]) => makroSyms(def)))], got = await pool(syms, 4, s => yahoo(s, false)), S = {};
  syms.forEach((s, i) => { if (got[i]) S[s] = got[i]; });
  const TLK = ['BIST100', 'GRAMALTIN', 'GUMUSTL', 'GRAMGUMUS', 'BTCTRY', 'EURTRY', 'GBPTRY']; let FXM = null; try { if (S['USDTRY=X']) FXM = fxMap(S['USDTRY=X']); } catch (e) {}
  let KS = null; try { const sp = makroBuild(defs.find(x => x[0] === 'SP500')[3], S); if (sp) KS = getiriMap(sp); } catch (e) {}
  for (const [k, ad, grp] of defs.slice(0, max)) { if (grp === 'faiz' || k === 'VIX') continue; /* faiz oranı ve VIX doğrudan alınıp satılan fiyat değil */ const d = makroBuild(defs.find(x => x[0] === k)[3], S); const r = d && test(d, true, { kiyas: k === 'SP500' ? null : KS, fx: TLK.includes(k) ? FXM : null, noq: k === 'USDTRY' }); if (r) rows.push({ k, ad, tur: 'makro', grp, ...r }); }
  done.add('makro'); console.log('makro', rows.length, Math.round((Date.now() - t0) / 1000) + 's');
}
if (!only || only === 'kripto') {
  let L = []; try { L = JSON.parse(readFileSync('data/sar_kripto.json', 'utf8')).rows.map(r => [r.k, r.pz]); } catch (e) {}
  let KB = null; try { const b = await bnDaily('BTCUSDT'); if (b) KB = getiriMap(dropOpen(b)); } catch (e) {}
  let c = 0; const res = await pool(L.slice(0, max), 4, async ([k, pz]) => { const d0 = pz === 'v' ? await gateDaily(k) : await bnDaily(k + 'USDT'); if (!d0) return null; const r = test(dropOpen(d0), true, { qv: true, sig: 1e6, kiyas: k === 'BTC' ? null : KB }); if (++c % 50 === 0) console.log('kripto', c); return r && { k, ad: k + '/USDT', tur: 'coin', grp: pz === 'v' ? 'vadeli' : 'spot', ...r }; });
  rows.push(...res.filter(Boolean)); done.add('kripto'); console.log('kripto bitti', Math.round((Date.now() - t0) / 1000) + 's');
}
if (!only || only === 'borsa') {
  let KX = null, FX = null; try { const u = await yahoo('USDTRY=X'); if (u) FX = fxMap(u); const x = await yahoo('XU100.IS'); if (x) KX = getiriMap(FX ? usd(x, FX) : x); } catch (e) {} // BIST ölçüleri dolar bazlı
  let c = 0; const HS = {}; const res = await pool(BIST.slice(0, max), 4, async k => { const d = await yahoo(k + '.IS'); if (!d || Date.now() - d.t[d.t.length - 1] > 10 * 864e5) return null; HS[k] = d; const r = test(d, false, { taban: true, sig: 2e7, kiyas: KX, fx: FX }); if (++c % 50 === 0) console.log('borsa', c); return r && { k, ad: k, tur: 'bist', grp: 'hisse', ...r }; });
  rows.push(...res.filter(Boolean));
  let ad = {}, uye = {}; try { const sj = JSON.parse(readFileSync('data/sektor.json', 'utf8')); ad = sj.ad; uye = sj.map; } catch (e) {}
  const tc = s => s.toLocaleLowerCase('tr-TR').replace(/(^|\s)\S/g, x => x.toLocaleUpperCase('tr-TR')).replace(/^Bist/, 'BIST');
  // Resmî endeks verisi Yahoo'da yalnız birkaçında var (XU030, XU100, XUSIN, XBANK). Diğerleri için üye hisselerden
  // eşit ağırlıklı, günlük dengelenen sepet kurulur (bölünme düzeltmeli getirilerin ortalaması). Sepet serileri data/lab_sepet.json'a da yazılır.
  const RESMI = ['XU030', 'XU100', 'XUSIN', 'XBANK'], SEP = {}, dk = t => Math.floor((t + 108e5) / 864e5);
  function sepet(k) {
    const uy = Object.keys(HS).filter(h => (uye[h] || []).includes(k)); if (uy.length < 5) return null;
    const M = uy.map(h => { const d = HS[h], m = new Map(); for (let i = 1; i < d.c.length; i++) m.set(dk(d.t[i]), d.c[i] / d.c[i - 1] - 1); return m; });
    const days = [...new Set(uy.flatMap(h => HS[h].t.map(dk)))].sort((a, b) => a - b), o = { t: [], o: [], h: [], l: [], c: [], v: [] }; let lv = 100;
    for (const g of days) { let s = 0, n = 0; for (const m of M) { const x = m.get(g); if (x != null && isFinite(x) && Math.abs(x) < 0.5) { s += x; n++; } } if (n < 3) continue; lv *= 1 + s / n; o.t.push(g * 864e5); o.o.push(lv); o.h.push(lv); o.l.push(lv); o.c.push(lv); o.v.push(0); }
    return { d: o, n: uy.length };
  }
  const er = await pool(ENDEKSLER, 2, async k => {
    let d = null, sp = 0; if (RESMI.includes(k)) d = await yahoo(k + '.IS');
    if (!d || d.c.length < 750) { const b = sepet(k); if (!b) return null; d = b.d; sp = b.n; const L = Math.min(d.c.length, MAXBAR), s0 = d.c.length - L; SEP[k] = { t0: dk(d.t[s0]), d: d.t.slice(s0).map(dk).map((x, i, a) => i ? x - a[i - 1] : x - dk(d.t[s0])), c: d.c.slice(s0).map(x => +x.toPrecision(6)) }; }
    const r = test(d, false, { kiyas: k === 'XU100' ? null : KX, fx: FX }); if (!r) return null;
    if (sp) { r.uy.push('sepet'); for (const v of Object.values(r.s)) if (v.kr === 'KEEP') { v.kr = 'İZLE'; v.ne = 'Sepet'; } } // sepet birebir alınıp satılamaz: en fazla İZLE
    return { k, ad: (ad[k] || k) + (sp ? ' (sepet)' : ''), tur: 'endeks', grp: sp ? 'sepet' : 'resmi', ...(sp ? { sp } : {}), ...r };
  });
  rows.push(...er.filter(Boolean)); console.log('endeks', er.filter(Boolean).length, 'sepet', Object.keys(SEP).length);
  writeFileSync('data/lab_sepet.json', JSON.stringify({ generated: Date.now(), not: 'Eşit ağırlıklı, günlük dengelenen sepet; t0 gün sayısı (UTC+3), d gün farkları, c kapanış', s: SEP }));
  done.add('borsa'); console.log('borsa bitti', Math.round((Date.now() - t0) / 1000) + 's');
}
const TUR = { makro: ['makro'], kripto: ['coin'], borsa: ['bist', 'endeks'] };
const keep = prev.rows.filter(r => ![...done].some(m => TUR[m].includes(r.tur))); // yalnız taranan piyasa yenilenir
const all = [...keep, ...rows];
if (!rows.length) { console.error('hiç sonuç yok, dosya değiştirilmedi'); process.exit(0); }
writeFileSync('data/lab_tara.json', JSON.stringify({ generated: Date.now(), fee: FEE, rows: all }));
// eşzamanlı çalışmalar birbirinin sonucunu ezmesin: yalnız bu çalışmada taranan piyasalar ayrıca yazılır, kayıt adımı bunu güncel dosyayla birleştirir (lab_birlestir.mjs)
writeFileSync('/tmp/lab_parca.json', JSON.stringify({ turs: [...done].flatMap(m => TUR[m]), rows }));
const cnt = {}; for (const r of all) for (const s of Object.values(r.s)) cnt[s.kr] = (cnt[s.kr] || 0) + 1;
console.log('yazıldı', all.length, 'varlık', JSON.stringify(cnt));
