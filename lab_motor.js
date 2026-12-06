/*LAB-MOTOR-BASLA*/
// Strateji Lab motoru: seçilen varlığın günlük mumlarında HP filtresi, kNN, volatilite hedefleme ve Donchian kanalını
// adım adım test eder. Kurallar: karar t kapanışında, getiri t→t+1; ücret = |Δpozisyon| × ücret; parametreler ilk %60'ta seçilir, son %40 test.
const LAB = (() => {
  const mean = (a, i, j) => { let s = 0; for (let k = i; k < j; k++) s += a[k]; return s / (j - i); };
  // Hodrick–Prescott: (I + λD'D) x = y, simetrik beşli bant Cholesky (A yalnız n ve λ'ya bağlı → bir kez çarpanlara ayrılır)
  function hpFactor(n, lam) {
    const a0 = new Float64Array(n), a1 = new Float64Array(n), d = new Float64Array(n), l1 = new Float64Array(n), l2 = new Float64Array(n);
    for (let i = 0; i < n; i++) a0[i] = 1 + lam * (i === 0 || i === n - 1 ? 1 : i === 1 || i === n - 2 ? 5 : 6);
    for (let i = 1; i < n; i++) a1[i] = lam * (i === 1 || i === n - 1 ? -2 : -4);
    for (let i = 0; i < n; i++) {
      if (i >= 2) l2[i] = lam / d[i - 2];
      if (i >= 1) l1[i] = (a1[i] - (i >= 2 ? l2[i] * l1[i - 1] : 0)) / d[i - 1];
      d[i] = Math.sqrt(a0[i] - l1[i] * l1[i] - l2[i] * l2[i]);
    }
    return { n, d, l1, l2 };
  }
  function hpSolve(F, y) {
    const { n, d, l1, l2 } = F, z = new Float64Array(n), x = new Float64Array(n);
    for (let i = 0; i < n; i++) z[i] = (y[i] - (i >= 1 ? l1[i] * z[i - 1] : 0) - (i >= 2 ? l2[i] * z[i - 2] : 0)) / d[i];
    for (let i = n - 1; i >= 0; i--) x[i] = (z[i] - (i + 1 < n ? l1[i + 1] * x[i + 1] : 0) - (i + 2 < n ? l2[i + 2] * x[i + 2] : 0)) / d[i];
    return x;
  }
  // her t için filtre YALNIZ t'de biten pencereye uygulanır, son değer alınır (geleceğe bakmaz)
  function hpTrend(c, w, lam) {
    const N = c.length, out = new Float64Array(N).fill(NaN); if (N < w) return out;
    const F = hpFactor(w, lam);
    for (let t = w - 1; t < N; t++) { const x = hpSolve(F, c.subarray ? c.subarray(t - w + 1, t + 1) : c.slice(t - w + 1, t + 1)); out[t] = x[w - 1]; }
    return out;
  }
  function stats(p, r, a, b, fee, ppy) {
    let eq = 1, pk = 1, dd = 0, s = 0, s2 = 0, n = 0, tr = 0, inm = 0, g = 1;
    for (let t = a; t < b; t++) {
      const prev = t > 0 ? p[t - 1] : 0, ch = Math.abs(p[t] - prev), x = p[t] * r[t] - fee * ch;
      if (ch > 1e-9) tr++; if (p[t] !== 0) inm++;
      eq *= 1 + x; g *= 1 + p[t] * r[t]; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); s += x; s2 += x * x; n++;
    }
    const m = s / n, sd = Math.sqrt(Math.max(s2 / n - m * m, 0));
    return { getiri: eq - 1, ucretsiz: g - 1, sharpe: sd > 0 ? m / sd * Math.sqrt(ppy) : 0, maxdd: dd, islem: tr, piyasada: inm / n };
  }
  function curve(p, r, a, b, fee) { const o = [1]; let e = 1; for (let t = a; t < b; t++) { e *= 1 + p[t] * r[t] - fee * Math.abs(p[t] - (t > 0 ? p[t - 1] : 0)); o.push(e); } return o; }
  function rstd(r, t, W) { if (t - W < 0) return NaN; let s = 0, s2 = 0; for (let k = t - W; k < t; k++) { s += r[k]; s2 += r[k] * r[k]; } const m = s / W; return Math.sqrt(Math.max(s2 / W - m * m, 0)); }

  // ---- stratejiler: her biri [{ad, p: Float64Array, warm}] ızgarası döndürür ----
  function hp(D, o) {
    const { c, ppy } = D, N = c.length, out = [], sc = ppy / 365;
    for (const wd of [180, 365, 730]) { const w = Math.round(wd * sc); if (w + 70 > N * 0.5) continue;
      for (const [ln, lam] of [['14400', 14400], ['100·n²', 100 * ppy * ppy]]) {
        const tr = hpTrend(c, w, lam);
        for (const [t1, t2] of [[5, 20], [5, 30], [5, 60], [10, 20], [10, 30], [10, 60], [20, 30], [20, 60]]) {
          const p = new Float64Array(N), mg = new Float64Array(N); const warm = w - 1 + t2;
          for (let t = warm; t < N; t++) { const m1 = mean(tr, t - t1 + 1, t + 1), m2 = mean(tr, t - t2 + 1, t + 1); p[t] = m1 > m2 ? 1 : (o.short ? -1 : 0); mg[t] = Math.abs(m1 - m2) / c[t]; }
          out.push({ ad: `pencere ${wd} gün, λ ${ln}, ortalama ${t1}/${t2}`, p, warm, mg, mk: 'hiz' });
        } } }
    return out;
  }
  function knn(D, o) {
    const { c, v, r, ppy } = D, N = c.length, sc = ppy / 365, out = [];
    const sma = (a, w) => { const z = new Float64Array(N).fill(NaN); let s = 0; for (let i = 0; i < N; i++) { s += a[i]; if (i >= w) s -= a[i - w]; if (i >= w - 1) z[i] = s / w; } return z; };
    const hasV = v.filter(x => x > 0).length > N * 0.8;
    const F = [[5, 20, 60].map(w => { const m = sma(c, w); return m.map((x, i) => x / c[i] - 1); })].flat();
    if (hasV) { const v60 = sma(v, 60); for (const w of [5, 20]) { const m = sma(v, w); F.push(m.map((x, i) => v60[i] > 0 ? x / v60[i] : NaN)); } }
    const nf = F.length, first = 60;
    for (const T of [1, 3, 5, 10]) for (const trd of [365, 730]) {
      const train = Math.round(trd * sc); const Y = new Float64Array(N).fill(NaN); for (let t = 0; t + T < N; t++) Y[t] = c[t + T] / c[t] - 1;
      const ks = ['kök', 10, 25, 50], pred = ks.map(() => new Float64Array(N).fill(NaN)), sig = new Float64Array(N).fill(NaN);
      const dist = new Float64Array(train), idx = new Int32Array(train), mn = new Float64Array(nf), mx = new Float64Array(nf);
      for (let t = first + 60; t < N; t++) {
        const hi = t - T, lo = Math.max(first, hi - train + 1), L = hi - lo + 1; if (L < 60) continue;
        let bad = false; for (let f = 0; f < nf; f++) { if (!isFinite(F[f][t])) bad = true; let a = Infinity, b = -Infinity; for (let i = lo; i <= hi; i++) { const x = F[f][i]; if (x < a) a = x; if (x > b) b = x; } mn[f] = a; mx[f] = b; }
        if (bad) continue;
        for (let i = 0; i < L; i++) { let s = 0; for (let f = 0; f < nf; f++) { const rg = mx[f] - mn[f] || 1, dlt = (F[f][lo + i] - F[f][t]) / rg; s += dlt * dlt; } dist[i] = s; idx[i] = lo + i; }
        const K = Math.min(50, L), sel = []; // en yakın K komşu: sıralı kısa liste
        for (let i = 0; i < L; i++) { const x = dist[i]; if (sel.length === K && x >= dist[sel[K - 1]]) continue; let q = sel.length === K ? K - 1 : sel.length; while (q > 0 && dist[sel[q - 1]] > x) { if (q < K) sel[q] = sel[q - 1]; q--; } sel[q] = i; }
        ks.forEach((k, j) => { const kk = Math.min(k === 'kök' ? Math.floor(Math.sqrt(L)) : k, K); let s = 0; for (let q = 0; q < kk; q++) s += Y[idx[sel[q]]]; pred[j][t] = s / kk; });
        sig[t] = rstd(r, t, Math.min(train, t));
      }
      ks.forEach((k, j) => { for (const cz of [0.25, 0.5, 1]) {
        const p = new Float64Array(N), mg = new Float64Array(N).fill(NaN); let cur = 0;
        for (let t = 0; t < N; t++) { const y = pred[j][t]; if (isFinite(y)) { const z1 = cz * sig[t] * Math.sqrt(T);
          if (cur === 1 && y <= 0) cur = 0; if (cur === -1 && y >= 0) cur = 0;
          if (cur === 0) cur = y > z1 ? 1 : (y < -z1 && o.short ? -1 : 0);
          mg[t] = cur === 1 ? y : cur === -1 ? -y : Math.max(0, z1 - (o.short ? Math.abs(y) : y)); } p[t] = cur; }
        out.push({ ad: `ufuk ${T} gün, eğitim ${trd} gün, k ${k === 'kök' ? '√T*' : k}, eşik ${cz}σ`, p, warm: first + 120, mg, mk: 'hiz' });
      } });
    }
    return out;
  }
  function voltgt(D) {
    const { r, ppy } = D, N = r.length, out = [];
    for (const W of [20, 60]) {
      const sg = new Float64Array(N).fill(NaN); for (let t = W; t < N; t++) sg[t] = rstd(r, t + 1, W) * Math.sqrt(ppy);
      const med = new Float64Array(N).fill(NaN), seen = []; // genişleyen medyan: yalnız geçmiş
      for (let t = W; t < N; t++) { const x = sg[t]; let lo = 0, hi = seen.length; while (lo < hi) { const m = lo + hi >> 1; seen[m] < x ? lo = m + 1 : hi = m; } seen.splice(lo, 0, x); med[t] = seen[seen.length >> 1]; }
      for (const cz of [0.5, 0.75, 1]) for (const band of [0, 0.1]) {
        const p = new Float64Array(N), warm = W + 120;
        for (let t = warm; t < N; t++) { const w = Math.min(1, cz * med[t] / sg[t]); p[t] = Math.abs(w - p[t - 1]) > band ? w : p[t - 1]; }
        out.push({ ad: `oynaklık penceresi ${W} gün, hedef ${cz}× olağan oynaklık${band ? ', %10 bant' : ''}`, p, warm });
      } }
    return out;
  }
  function donchian(D, o) {
    const { c, h, l } = D, N = c.length, out = [];
    for (const n of [20, 55, 100]) for (const m of [Math.round(n / 2), n]) {
      const p = new Float64Array(N), mg = new Float64Array(N).fill(NaN); let cur = 0;
      for (let t = n; t < N; t++) {
        let hh = -Infinity, ll = Infinity, xh = -Infinity, xl = Infinity;
        for (let k = t - n; k < t; k++) { hh = Math.max(hh, h[k]); ll = Math.min(ll, l[k]); }
        for (let k = t - m; k < t; k++) { xh = Math.max(xh, h[k]); xl = Math.min(xl, l[k]); }
        if (cur === 1 && c[t] < xl) cur = 0; if (cur === -1 && c[t] > xh) cur = 0;
        if (c[t] > hh) cur = 1; else if (c[t] < ll) cur = o.short ? -1 : 0;
        p[t] = cur;
        // ertesi gün için seviyeler (bugünkü mum dahil): dönmek için fiyatın gitmesi gereken mesafe
        let nh = -Infinity, nl = Infinity, nxh = -Infinity, nxl = Infinity;
        for (let k = t - n + 1; k <= t; k++) { nh = Math.max(nh, h[k]); nl = Math.min(nl, l[k]); }
        for (let k = t - m + 1; k <= t; k++) { nxh = Math.max(nxh, h[k]); nxl = Math.min(nxl, l[k]); }
        mg[t] = cur === 1 ? Math.max(0, c[t] - nxl) / c[t] : cur === -1 ? Math.max(0, nxh - c[t]) / c[t] : Math.max(0, Math.min(nh - c[t], o.short ? c[t] - nl : Infinity)) / c[t];
      }
      out.push({ ad: `giriş ${n} gün kırılımı, çıkış ${m} gün`, p, warm: n, mg, mk: 'sigma' });
    }
    return out;
  }
  const STRAT = {
    hp: { ad: 'HP filtresi', bol: '8.1', f: hp, ne: 'Trend kısa ortalaması uzun ortalamayı geçince al, altına inince sat.' },
    knn: { ad: 'kNN (en yakın komşu)', bol: '3.17', f: knn, ne: 'Bugüne benzeyen geçmiş günlerden sonra fiyat ne yaptıysa ona göre pozisyon al.' },
    vol: { ad: 'Volatilite hedefleme', bol: '6.5', f: voltgt, ne: 'Oynaklık artınca pozisyonu küçült, azalınca büyüt; yalnız alım, kaldıraç yok.' },
    don: { ad: 'Donchian kanalı', bol: '3.15', f: donchian, ne: 'Son N günün zirvesini kırınca al, dibini kırınca sat ya da çık.' },
  };
  const rankCorr = (a, b) => { const rk = x => { const s = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), o = []; s.forEach(([, i], k) => o[i] = k); return o; }; const A = rk(a), B = rk(b), n = a.length, ma = (n - 1) / 2; let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (A[i] - ma) * (B[i] - ma); sa += (A[i] - ma) ** 2; sb += (B[i] - ma) ** 2; } return sa && sb ? sab / Math.sqrt(sa * sb) : 0; };
  function run(D, key, o) {
    const { c, ppy } = D, N = c.length, r = D.r, split = Math.floor(N * 0.6), fee = o.fee;
    const G = STRAT[key].f(D, o); if (!G.length) return null;
    const bh = new Float64Array(N).fill(1);
    const res = G.map(g => { const a = Math.max(g.warm, 1); return { ...g, a, tr: stats(g.p, r, a, split, fee, ppy), te: stats(g.p, r, split, N - 1, fee, ppy) }; });
    const best = res.reduce((x, y) => y.tr.sharpe > x.tr.sharpe ? y : x);
    const bhTr = stats(bh, r, best.a, split, 0, ppy), bhTe = stats(bh, r, split, N - 1, 0, ppy);
    const beat = res.filter(x => x.te.sharpe > bhTe.sharpe).length / res.length, pos = res.filter(x => x.te.sharpe > 0).length / res.length;
    const rc = res.length > 3 ? rankCorr(res.map(x => x.tr.sharpe), res.map(x => x.te.sharpe)) : NaN;
    const red = [], T = best.te;
    if (best.a >= split - 60) red.push(['Veri', 'Eğitim dönemi çok kısa; ayar seçimi güvenilmez.']);
    if (T.ucretsiz > 0 && T.getiri <= 0) red.push(['Ücret', `Ücretsiz ${pc(T.ucretsiz)} kazanıyor, ücretle ${pc(T.getiri)}: ücret kenarı yiyor.`]);
    if (T.sharpe <= bhTe.sharpe) red.push(['Test dönemi', `Test Sharpe ${nf(T.sharpe)}, elde tutmak ${nf(bhTe.sharpe)}: elde tutmayı geçemiyor.`]);
    else if (T.getiri <= 0) red.push(['Test dönemi', 'Testte zararda.']);
    if (beat < 0.5) red.push(['Plato', `Ayarların yalnız %${Math.round(beat * 100)}'ı testte elde tutmayı geçiyor; seçilen ayar şans olabilir.`]);
    if (isFinite(rc) && rc < 0) red.push(['Plato', `Eğitimde iyi olan ayarlar testte kötü (sıra uyumu ${nf(rc)}).`]);
    const izle = [];
    if (T.islem < 10 && key !== 'vol') izle.push(['İşlem sayısı', `Testte yalnız ${T.islem} işlem; sonuç birkaç işleme bağlı.`]);
    if (T.sharpe < 0.5) izle.push(['Kenar zayıf', `Test Sharpe ${nf(T.sharpe)}; 0,5'in altı şanstan zor ayrılır.`]);
    const karar = red.length ? 'KILL' : izle.length ? 'İZLE' : 'KEEP'; red.push(...izle);
    // dönmek üzere mi? tahmini gün: 'hiz' = mesafe / günlük kapanma hızı; 'sigma' = (mesafe / günlük oynaklık)²
    let yk = null; const n1 = N - 1, M = best.mg;
    if (M && isFinite(M[n1])) {
      if (best.mk === 'hiz') { const a = M[n1], b = M[n1 - 1]; if (a === 0) yk = 0; else if (isFinite(b) && a < b) yk = a / (b - a); }
      else { const sd = rstd(r, n1, 20); if (sd > 0) yk = (M[n1] / sd) ** 2; }
      if (yk != null) yk = yk > 30 ? null : Math.round(yk * 10) / 10;
    }
    return { key, ...STRAT[key], n: res.length, yk, best, bhTr, bhTe, beat, pos, rc, red, karar, split,
      eq: curve(best.p, r, split, N - 1, fee), eqbh: curve(bh, r, split, N - 1, 0) };
  }
  const pc = x => (x >= 0 ? '+' : '−') + (Math.abs(x) * 100 >= 100 ? Math.round(Math.abs(x) * 100) : (Math.abs(x) * 100).toFixed(1).replace('.', ',')) + '%';
  const nf = x => (x < 0 ? '−' : '') + Math.abs(x).toFixed(2).replace('.', ',');
  function prep(raw) { // {t,o,h,l,c,v}
    const N = raw.c.length, r = new Float64Array(N); for (let t = 0; t + 1 < N; t++) r[t] = raw.c[t + 1] / raw.c[t] - 1;
    const yrs = (raw.t[N - 1] - raw.t[0]) / (365.25 * 864e5), ppy = Math.round((N - 1) / yrs);
    return { t: raw.t, c: Float64Array.from(raw.c), h: Float64Array.from(raw.h), l: Float64Array.from(raw.l), v: Float64Array.from(raw.v || raw.c.map(() => 0)), r, ppy };
  }
  return { STRAT, run, prep, hpTrend, pc, nf };
})();
/*LAB-MOTOR-BITIR*/
