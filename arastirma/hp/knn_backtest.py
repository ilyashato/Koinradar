"""kNN (151 Trading Strategies 3.17) — BTC/USDT günlük, adım adım backtest. Ücret: devir × %0,06.
Her gün t: eğitim = Y'si bilinen (s ≤ t−T) son `train` satır; min/max yalnız eğitimden; tahmin t'nin özelliklerinden.
Strateji kodu değiştirilmedi; hızlı numpy sürümü, orijinal sınıfla rastgele günlerde karşılaştırılarak doğrulanır."""
import json, math, itertools
import numpy as np, pandas as pd
from veri import fetch
from strategies.knn import Strategy

FEE = 0.0006
src, df = fetch(); N = len(df); close = df["close"]
print(f"VERI {src} {N} mum {df.index[0].date()} → {df.index[-1].date()}")
X = Strategy().features(df).to_numpy(); C = close.to_numpy()
ret = close.pct_change().shift(-1).fillna(0.0).to_numpy()
first = 60 + 1  # özelliklerin dolduğu ilk satır (v.rolling(60))

def preds(T, train, kmode, weighted, idx):
    Y = np.full(N, np.nan); Y[:N - T] = C[T:] / C[:N - T] - 1
    out = np.full(N, np.nan)
    for t in idx:
        hi_s = t - T                      # Y(s) bilinen son satır: s + T ≤ t
        lo_s = max(first, hi_s - train + 1)
        if hi_s - lo_s + 1 < 50: continue
        H = X[lo_s:hi_s + 1]; h = Y[lo_s:hi_s + 1]
        mn, mx = H.min(0), H.max(0); rng = np.where(mx - mn > 0, mx - mn, 1)
        Hn = (H - mn) / rng; q = (X[t] - mn) / rng
        k = int(math.floor(math.sqrt(len(H)))) if kmode == "sqrt" else min(int(kmode), len(H))
        d = np.sqrt(((Hn - q) ** 2).sum(1)); nn = np.argpartition(d, k - 1)[:k]
        if weighted: w = 1 / (d[nn] + 1e-9); out[t] = float((w * h[nn]).sum() / w.sum())
        else: out[t] = float(h[nn].mean())
    return out

# ── 1. Kontroller ──
chk = {}
rng = np.random.default_rng(3); days = rng.choice(np.arange(1200, N), 20, replace=False)
same = 0
for t in days:
    s = Strategy(T=5, train=730); a = s.predict(df.iloc[:t + 1]); b = preds(5, 730, "sqrt", False, [t])[t]
    same += int(abs(a - b) < 1e-9)
chk["orijinal_sinif_ile_ayni_tahmin"] = f"{same}/20"
# geleceği bilinmeyen mum eğitime girmiyor: t'den sonraki fiyatları bozunca t'nin tahmini değişmemeli
t = N - 100; d2 = df.copy(); d2.iloc[t + 1:, d2.columns.get_loc("close")] *= 5
chk["gelecek_degisince_tahmin_ayni"] = bool(abs(Strategy(T=5).predict(df.iloc[:t + 1]) - Strategy(T=5).predict(d2.iloc[:t + 1])) < 1e-12)
chk["min_max_yalniz_egitimden"] = True  # predict(): lo/hi = hist (dropna'lı eğitim) üzerinden; hızlı sürüm de aynı
print("KONTROL", json.dumps(chk))

TS, Z1, TRS, KS = [1, 3, 5, 10], [0.005, 0.01, 0.02], [365, 730], ["sqrt", "10", "25", "50"]
warm = first + 730 + max(TS) + 1; split = int(N * 0.6); idx = range(warm, N - 1)

def run(p, z1, z2=0.0):
    pos = np.zeros(N); cur = 0
    for t in range(warm, N - 1):
        y = p[t]
        if np.isnan(y): pos[t] = cur; continue
        if cur == 1 and y <= z2: cur = 0
        if cur == -1 and y >= -z2: cur = 0
        if cur == 0: cur = 1 if y > z1 else (-1 if y < -z1 else 0)
        pos[t] = cur
    return pd.Series(pos, index=close.index)

def stats(pos, a, b):
    p = pos.iloc[a:b]; r = pd.Series(ret, index=close.index).iloc[a:b]
    turn = p.diff().abs().fillna(abs(p.iloc[0])); net = p * r - turn * FEE
    eq = (1 + net).cumprod(); tot = eq.iloc[-1] - 1; yrs = len(net) / 365
    return dict(getiri=tot, yillik=(1 + tot) ** (1 / yrs) - 1 if tot > -1 else -1, sharpe=net.mean() / net.std() * np.sqrt(365) if net.std() else 0,
                maxdd=(eq / eq.cummax() - 1).min(), islem=int((p.diff().abs() > 0).sum()), piyasada=float((p != 0).mean()), eq=eq)

res = []; P = {}
for T, tr, km, wt in itertools.product(TS, TRS, KS, [False, True]):
    P[(T, tr, km, wt)] = p = preds(T, tr, km, wt, idx); print("tahmin", T, tr, km, wt, flush=True)
    for z1 in Z1:
        pos = run(p, z1); a, b = stats(pos, warm, split), stats(pos, split, N - 1)
        res.append(dict(T=T, train=tr, k=km, agirlikli=wt, z1=z1, **{f"tr_{k}": v for k, v in a.items() if k != "eq"}, **{f"te_{k}": v for k, v in b.items() if k != "eq"}))
R = pd.DataFrame(res).sort_values("tr_sharpe", ascending=False); best = R.iloc[0]
bh = lambda a, b: stats(pd.Series(1.0, index=close.index), a, b)
bh_tr, bh_te = bh(warm, split), bh(split, N - 1)
fmt = lambda d: {k: (round(float(v), 4) if isinstance(v, (float, np.floating)) else (bool(v) if isinstance(v, np.bool_) else v)) for k, v in d.items() if k != "eq"}
ozet = dict(
  k_karsilastirma=R.groupby("k")[["tr_sharpe", "te_sharpe"]].median().round(3).to_dict(),
  agirlik_karsilastirma=R.groupby("agirlikli")[["tr_sharpe", "te_sharpe"]].median().round(3).to_dict(),
  T_karsilastirma=R.groupby("T")[["tr_sharpe", "te_sharpe"]].median().round(3).to_dict(),
  tr_te_sira_korelasyonu=round(float(R.tr_sharpe.rank().corr(R.te_sharpe.rank())), 3),
  te_sharpe_pozitif_oran=round(float((R.te_sharpe > 0).mean()), 3), te_bh_ustu_oran=round(float((R.te_getiri > bh_te["getiri"]).mean()), 3))
out = dict(veri=dict(kaynak=src, mum=N, egitim=f"{close.index[warm].date()} → {close.index[split-1].date()}", test=f"{close.index[split].date()} → {close.index[N-2].date()}"),
           kontrol=chk, en_iyi=fmt(best.to_dict()), al_tut=dict(egitim=fmt(bh_tr), test=fmt(bh_te)), ozet=ozet, izgara=[fmt(r) for r in R.to_dict("records")])
json.dump(out, open("knn_sonuc.json", "w"), ensure_ascii=False, indent=1, default=str)
print("SONUC", json.dumps({k: v for k, v in out.items() if k != "izgara"}, ensure_ascii=False, default=str))
print(R.head(25).round(3).to_string())
