// Quant formül taraması: "The Map of Quant Math" haritasındaki ölçüleri her varlık için hesaplar.
// Girdi: {t,c} günlük kapanış (en eski → en yeni), isteğe bağlı kıyas serisi (Map gün → getiri). Gelecek verisi kullanılmaz; hepsi son güne kadar.
const dk = t => Math.floor((t + 108e5) / 864e5);
const r3 = x => (x == null || !isFinite(x)) ? null : Math.round(x * 1000) / 1000;
// TL fiyatı dolara çevir (enflasyon Sharpe'ı şişirmesin): her gün o günün ya da en son bilinen USDTRY kapanışına böl
export function fxMap(d) { const m = new Map(); for (let i = 0; i < d.c.length; i++) if (d.c[i] > 0) m.set(dk(d.t[i]), d.c[i]); return m; }
export function usd(d, fx) { const ks = [...fx.keys()].sort((a, b) => a - b), o = { t: [], c: [] }; let j = 0, last = null;
  for (let i = 0; i < d.c.length; i++) { const g = dk(d.t[i]); while (j < ks.length && ks[j] <= g) last = fx.get(ks[j++]); if (last && d.c[i] > 0) { o.t.push(d.t[i]); o.c.push(d.c[i] / last); } } return o; }
export function getiriMap(d) { const m = new Map(); for (let i = 1; i < d.c.length; i++) { const x = d.c[i] / d.c[i - 1] - 1; if (isFinite(x)) m.set(dk(d.t[i]), x); } return m; }
// GARCH(1,1), varyans hedeflemeli: ω = σ²(1−a−b). a,b ızgarada en yüksek Gauss olabilirliği ile seçilir.
function garch(r) {
  const n = r.length; let m = 0; for (const x of r) m += x; m /= n; let v = 0; for (const x of r) v += (x - m) ** 2; v /= n;
  let best = null;
  for (let a = 0.02; a <= 0.2001; a += 0.02) for (let b = 0.70; b <= 0.981; b += 0.02) { if (a + b >= 0.995) continue;
    const w = v * (1 - a - b); let s = v, ll = 0;
    for (let i = 0; i < n; i++) { const e = r[i] - m; ll += -Math.log(s) - e * e / s; s = w + a * e * e + b * s; }
    if (!best || ll > best.ll) best = { a, b, ll, s }; }
  return best; // s: yarın için tahmin edilen günlük varyans
}
export function quant(d, ppy, kiyas) {
  const N = d.c.length; if (N < 250) return null;
  const r = [], lr = []; for (let i = 1; i < N; i++) { const x = d.c[i] / d.c[i - 1] - 1; if (!isFinite(x) || x <= -1) continue; r.push(x); lr.push(Math.log(1 + x)); }
  const n = r.length, T = n / ppy, mean = a => a.reduce((s, x) => s + x, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  const mu = mean(r) * ppy, vol = sd(r) * Math.sqrt(ppy), sr = mu / vol, g = mean(lr) * ppy;
  const r1 = r.slice(-ppy), mu1 = mean(r1) * ppy, vol1 = sd(r1) * Math.sqrt(ppy);
  const v60 = sd(r.slice(-60)) * Math.sqrt(ppy);
  const G = garch(r.slice(-Math.min(n, 2000)));
  let pk = d.c[0], mdd = 0; for (const c of d.c) { pk = Math.max(pk, c); mdd = Math.min(mdd, c / pk - 1); }
  const y1 = d.c[N - 1] / d.c[Math.max(0, N - 1 - ppy)] - 1, ddNow = d.c[N - 1] / Math.max(...d.c.slice(-ppy)) - 1;
  // beta ve korelasyon: son 2 yıl, aynı günler
  let beta = null, rho = null;
  if (kiyas) { const a = [], b = []; for (let i = Math.max(1, N - 2 * ppy); i < N; i++) { const x = d.c[i] / d.c[i - 1] - 1, y = kiyas.get(dk(d.t[i])); if (isFinite(x) && y != null) { a.push(x); b.push(y); } }
    if (a.length > 120) { const ma = mean(a), mb = mean(b); let c = 0, va = 0, vb = 0; for (let i = 0; i < a.length; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } beta = c / vb; rho = c / Math.sqrt(va * vb); } }
  return { T: r3(T), mu: r3(mu), vol: r3(vol), sr: r3(sr), t: r3(sr * Math.sqrt(T)), g: r3(g), drag: r3(vol * vol / 2),
    kelly: r3(mu / (vol * vol)), mu1: r3(mu1), vol1: r3(vol1), sr1: r3(mu1 / vol1), v60: r3(v60),
    gv: G ? r3(Math.sqrt(G.s * ppy)) : null, ga: G ? r3(G.a) : null, gb: G ? r3(G.b) : null,
    w20: r3(0.2 / (G ? Math.sqrt(G.s * ppy) : v60)), mdd: r3(mdd), y1: r3(y1), dd: r3(ddNow), beta: r3(beta), rho: r3(rho) };
}
