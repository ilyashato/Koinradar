// Strateji Lab taraması: makro listesi, kripto (SAR Radar evreni) ve BIST hisselerinde 4 stratejiyi (HP, kNN, volatilite hedefleme,
// Donchian) Lab sayfasıyla AYNI motorla (lab_motor.js) test eder → data/lab_tara.json. Kurallar: ilk %60 ayar seçimi, son %40 test, ücret %0,06.
// Kullanım: node lab_tara.mjs [--only makro|kripto|borsa] [--max 50]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { yahoo, bnDaily, gateDaily, pool, BIST } from './sar.mjs';
import { MAKRO, makroSyms, makroBuild } from './sar_engine.mjs';
const LAB = new Function(readFileSync(new URL('./lab_motor.js', import.meta.url), 'utf8') + ';return LAB;')();
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const FEE = 0.0006, MAXBAR = 3000, MIN = 750, KEYS = Object.keys(LAB.STRAT);
const r3 = x => Math.round(x * 1000) / 1000;
function test(raw, short) {
  let d = raw; const N = d.c.length; if (N > MAXBAR) { const s = N - MAXBAR; d = Object.fromEntries(['t', 'o', 'h', 'l', 'c', 'v'].map(a => [a, d[a].slice(s)])); }
  if (d.c.length < MIN) return null;
  const D = LAB.prep(d), n = D.c.length - 1, sp = Math.floor(D.c.length * 0.6), out = {};
  for (const k of KEYS) {
    const R = LAB.run(D, k, { fee: FEE, short }); if (!R) continue;
    const p = R.best.p, x = p[n]; let j = n; while (j > 0 && Math.abs(p[j - 1] - x) < 1e-9) j--;
    out[k] = { kr: R.karar, g: r3(R.best.te.getiri), sh: r3(R.best.te.sharpe), dd: r3(R.best.te.maxdd), is: R.best.te.islem, bg: r3(R.bhTe.getiri), bs: r3(R.bhTe.sharpe), bt: r3(R.beat),
      yk: R.yk, ay: R.best.ad, ne: R.red[0] ? R.red[0][0] : '', x: r3(x), xt: D.t[j], xg: n - j };
  }
  return { n: D.c.length, t0: D.t[0], ts: D.t[sp], t1: D.t[n], s: out };
}
const dropOpen = d => { const N = d.t.length; if (N && Date.now() - d.t[N - 1] < 864e5) for (const a of ['t', 'o', 'h', 'l', 'c', 'v']) d[a] = d[a].slice(0, N - 1); return d; };
const only = opt('only'), max = +opt('max', 1e9), rows = [], t0 = Date.now();
const prev = existsSync('data/lab_tara.json') ? JSON.parse(readFileSync('data/lab_tara.json', 'utf8')) : { rows: [] };
const done = new Set();
if (!only || only === 'makro') {
  const defs = [...MAKRO, ['BIST100', 'BIST 100 endeksi', 'endeks', { y: 'XU100.IS' }]];
  const syms = [...new Set(defs.flatMap(([, , , def]) => makroSyms(def)))], got = await pool(syms, 4, s => yahoo(s, false)), S = {};
  syms.forEach((s, i) => { if (got[i]) S[s] = got[i]; });
  for (const [k, ad, grp] of defs.slice(0, max)) { if (grp === 'faiz' || k === 'VIX') continue; /* faiz oranı ve VIX doğrudan alınıp satılan fiyat değil */ const d = makroBuild(defs.find(x => x[0] === k)[3], S); const r = d && test(d, true); if (r) rows.push({ k, ad, tur: 'makro', grp, ...r }); }
  done.add('makro'); console.log('makro', rows.length, Math.round((Date.now() - t0) / 1000) + 's');
}
if (!only || only === 'kripto') {
  let L = []; try { L = JSON.parse(readFileSync('data/sar_kripto.json', 'utf8')).rows.map(r => [r.k, r.pz]); } catch (e) {}
  let c = 0; const res = await pool(L.slice(0, max), 4, async ([k, pz]) => { const d0 = pz === 'v' ? await gateDaily(k) : await bnDaily(k + 'USDT'); if (!d0) return null; const r = test(dropOpen(d0), true); if (++c % 50 === 0) console.log('kripto', c); return r && { k, ad: k + '/USDT', tur: 'coin', grp: pz === 'v' ? 'vadeli' : 'spot', ...r }; });
  rows.push(...res.filter(Boolean)); done.add('kripto'); console.log('kripto bitti', Math.round((Date.now() - t0) / 1000) + 's');
}
if (!only || only === 'borsa') {
  let c = 0; const res = await pool(BIST.slice(0, max), 4, async k => { const d = await yahoo(k + '.IS'); if (!d || Date.now() - d.t[d.t.length - 1] > 10 * 864e5) return null; const r = test(d, false); if (++c % 50 === 0) console.log('borsa', c); return r && { k, ad: k, tur: 'bist', grp: 'hisse', ...r }; });
  rows.push(...res.filter(Boolean)); done.add('borsa'); console.log('borsa bitti', Math.round((Date.now() - t0) / 1000) + 's');
}
const TUR = { makro: 'makro', kripto: 'coin', borsa: 'bist' };
const keep = prev.rows.filter(r => ![...done].some(m => TUR[m] === r.tur)); // yalnız taranan piyasa yenilenir
const all = [...keep, ...rows];
if (!rows.length) { console.error('hiç sonuç yok, dosya değiştirilmedi'); process.exit(0); }
writeFileSync('data/lab_tara.json', JSON.stringify({ generated: Date.now(), fee: FEE, rows: all }));
const cnt = {}; for (const r of all) for (const s of Object.values(r.s)) cnt[s.kr] = (cnt[s.kr] || 0) + 1;
console.log('yazıldı', all.length, 'varlık', JSON.stringify(cnt));
