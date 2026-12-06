"""Alpha combo backtest: HP + kNN + stat arb ızgaralarından 200+ alfa; her alfanın günlük getirisi (ücret %0,06 dahil);
her gün son M+1=21 günün BİLİNEN alfa getirileriyle alpha_combo_weights; nihai pozisyon combine_positions; ücret nihai pozisyon devrinden.
Karşılaştırma: en iyi tek alfa (eğitimde seçilir, testte ölçülür) ve eşit ağırlık. Eğitim %60 / test %40."""
import json, math, itertools, time
import numpy as np, pandas as pd, ccxt
from strategies.hp_filter import Strategy as HP
from strategies.knn import Strategy as KNN
from strategies.statarb import Strategy as SA
from strategies.alpha_combo import alpha_combo_weights
FEE = 0.0006; M = 20; D = 5
COINS = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT"]
ex = ccxt.okx({"enableRateLimit": True})
def ohlcv(c):
    since, rows = ex.parse8601("2018-01-01T00:00:00Z"), []
    while since < ex.milliseconds():
        b = ex.fetch_ohlcv(f"{c}/USDT", "1d", since=since, limit=100)
        if not b: since += 100 * 86400000; continue
        rows += b; since = b[-1][0] + 86400000
    df = pd.DataFrame(rows, columns=["ts", "open", "high", "low", "close", "volume"]).drop_duplicates("ts")
    df.index = pd.to_datetime(df.ts, unit="ms", utc=True); df = df.sort_index()
    return df[df.index < pd.Timestamp.now(tz="UTC").normalize()]
DF = {c: ohlcv(c) for c in COINS}; btc = DF["BTC"]; idx = btc.index; N = len(idx)
P = pd.DataFrame({c: DF[c]["close"] for c in COINS}).reindex(idx)
RET = P.pct_change(fill_method=None).shift(-1).fillna(0).to_numpy()
print("VERI okx", N, idx[0].date(), idx[-1].date(), flush=True)
ALPHA, NAME, STRAT = [], [], []
def add(st, nm, pos):            # pos: N×10
    ALPHA.append(pos.astype(np.float32)); NAME.append(nm); STRAT.append(st)
# HP: 3 pencere × 2 λ × (T1,T2) 8 çift
close = btc["close"]
for w, (ln, lv) in itertools.product([180, 365, 730], [("14400", 14400.0), ("bk", 100 * 365 ** 2)]):
    tr = HP(window=w, lam=lv).trend(close)
    for t1, t2 in [(5, 20), (5, 30), (5, 60), (10, 20), (10, 30), (10, 60), (20, 30), (20, 60)]:
        a, b = tr.rolling(t1).mean(), tr.rolling(t2).mean(); s = np.where(a.isna() | b.isna(), 0, np.where(a > b, 1.0, -1.0))
        p = np.zeros((N, 10)); p[:, 0] = s; add("hp", f"hp w{w} λ{ln} {t1}/{t2}", p)
    print("hp", w, ln, flush=True)
# kNN: T × train × k × z1 (z2=0), düz ortalama
X = KNN().features(btc).to_numpy(); C = close.to_numpy(); first = 61
def preds(T, train, k):
    Y = np.full(N, np.nan); Y[:N - T] = C[T:] / C[:N - T] - 1; out = np.full(N, np.nan)
    for t in range(first + 60, N):
        hi = t - T; lo = max(first, hi - train + 1)
        if hi - lo + 1 < 50: continue
        H = X[lo:hi + 1]; h = Y[lo:hi + 1]; mn, mx = H.min(0), H.max(0); rg = np.where(mx - mn > 0, mx - mn, 1)
        kk = int(math.floor(math.sqrt(len(H)))) if k == "sqrt" else min(k, len(H))
        dd = (((H - mn) / rg - (X[t] - mn) / rg) ** 2).sum(1); out[t] = h[np.argpartition(dd, kk - 1)[:kk]].mean()
    return out
def knnpos(p, z1, z2=0.0):
    s = np.zeros(N); cur = 0
    for t in range(N):
        y = p[t]
        if not np.isnan(y):
            if cur == 1 and y <= z2: cur = 0
            if cur == -1 and y >= -z2: cur = 0
            if cur == 0: cur = 1 if y > z1 else (-1 if y < -z1 else 0)
        s[t] = cur
    return s
for T, trn, k in itertools.product([1, 3, 5, 10], [365, 730], ["sqrt", 10, 25, 50]):
    pr = preds(T, trn, k)
    for z1 in [0.005, 0.01, 0.02]:
        p = np.zeros((N, 10)); p[:, 0] = knnpos(pr, z1); add("knn", f"knn T{T} tr{trn} k{k} z{z1}", p)
    print("knn", T, trn, k, flush=True)
# Stat arb: Ei = ortalamaya dönüş / momentum × d × kovaryans penceresi
class S2(SA):
    def __init__(self, sgn, **kw): super().__init__(**kw); self.sgn = sgn
    def expected_returns(self, rets): return self.sgn * super().expected_returns(rets)
for sgn, d, cw in itertools.product([1, -1], [1, 3, 7], [60, 120, 250]):
    s = S2(sgn, cov_window=cw, d=d); p = np.zeros((N, 10))
    for t in range(cw + d + 2, N):
        h = P.iloc[:t + 1]; cols = [c for c in COINS if h[c].notna().sum() >= cw + d + 2]
        if len(cols) < 3: continue
        sub = h[cols].dropna(); w = s.target_weights({c: sub[[c]].rename(columns={c: "close"}) for c in cols})
        for c, v in w.items(): p[t, COINS.index(c)] = v
    add("statarb", f"sa {'mr' if sgn > 0 else 'mom'} d{d} cov{cw}", p); print("sa", sgn, d, cw, flush=True)
A = np.stack(ALPHA); nA = len(A)
# aynı pozisyonu veren alfaları teke indir
_, keep = np.unique(A.reshape(nA, -1), axis=0, return_index=True); keep = np.sort(keep)
A = A[keep]; NAME = [NAME[i] for i in keep]; STRAT = [STRAT[i] for i in keep]; nA = len(A)
print("ALFA", nA, {s: STRAT.count(s) for s in set(STRAT)}, flush=True)
turn = np.abs(np.diff(A, axis=1, prepend=0)).sum(2)                     # nA×N
AR = (A * RET[None]).sum(2) - FEE * turn                                # alfa getirisi s (s→s+1), s+1 kapanışında bilinir
start = 800; split = int(N * 0.6)
W = np.zeros((N, nA)); EQ = np.full(nA, 1 / nA); chk = dict(alfa_sayisi=nA, M=M, alfa_gt_M=bool(nA > M), aktif_min=10**9)
for t in range(start, N - 1):
    R = AR[:, t - 1:t - M - 2:-1]                                      # sütun 0 = t−1 (bilinen en yeni), M+1 sütun
    act = R.std(1) > 0; chk["aktif_min"] = min(chk["aktif_min"], int(act.sum()))
    if act.sum() > M - 1: W[t, act] = alpha_combo_weights(R[act], d=D)
POS = np.einsum("ta,atj->tj", W, A)                                     # combine_positions
EQP = np.einsum("a,atj->tj", EQ, A)
def st(pos, a, b):
    g = (pos[a:b] * RET[a:b]).sum(1); tv = np.abs(np.diff(pos[a - 1:b], axis=0)).sum(1); n = g - FEE * tv
    eq = np.cumprod(1 + n); return dict(getiri=float(eq[-1] - 1), sharpe=float(n.mean() / n.std() * np.sqrt(365)) if n.std() else 0.0,
        maxdd=float((eq / np.maximum.accumulate(eq) - 1).min()), gunluk_devir=float(tv.mean()))
def sts(r, a, b):
    x = r[a:b]; eq = np.cumprod(1 + x); return dict(getiri=float(eq[-1] - 1), sharpe=float(x.mean() / x.std() * np.sqrt(365)) if x.std() else 0.0, maxdd=float((eq / np.maximum.accumulate(eq) - 1).min()))
tr_sh = np.array([sts(AR[i], start, split)["sharpe"] for i in range(nA)]); bi = int(np.argmax(tr_sh))
bh = np.zeros((N, 10)); bh[:, 0] = 1
contrib = {s: dict(egitim=float(sum((W[start:split, i] * AR[i, start:split]).sum() for i in range(nA) if STRAT[i] == s)),
                   test=float(sum((W[split:N - 1, i] * AR[i, split:N - 1]).sum() for i in range(nA) if STRAT[i] == s)),
                   ort_mutlak_agirlik=float(np.abs(W[start:N - 1, [i for i in range(nA) if STRAT[i] == s]]).sum(1).mean())) for s in sorted(set(STRAT))}
out = dict(donem=dict(egitim=f"{idx[start].date()} → {idx[split-1].date()}", test=f"{idx[split].date()} → {idx[N-2].date()}"), kontrol=chk,
  combo=dict(egitim=st(POS, start, split), test=st(POS, split, N - 1)), esit_agirlik=dict(egitim=st(EQP, start, split), test=st(EQP, split, N - 1)),
  en_iyi_tek_alfa=dict(ad=NAME[bi], egitim=sts(AR[bi], start, split), test=sts(AR[bi], split, N - 1)),
  btc_al_tut=dict(egitim=st(bh, start, split), test=st(bh, split, N - 1)), strateji_katkisi=contrib)
print("SONUC", json.dumps(out, ensure_ascii=False))
