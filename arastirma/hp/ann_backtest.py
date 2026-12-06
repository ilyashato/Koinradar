"""Sinir ağı (151 TS 18.2) — 15 dk BTC/USDT, 2 yıl, günde bir yeniden eğitim, ücret %0,06.
Kullanım: python ann_backtest.py K mod lam   (mod: uc1 = yalnız en uç sınıf, uc2 = iki uç sınıf; lam: a = 1−1/τ, b = 1−2/(τ+1))
Özellikler tamamen nedensel (rolling + shift) olduğu için bir kez hesaplanır; eğitim her gün o günün başına kadarki veriyle yapılır,
etiketi bilinmeyen son mum eğitime girmez, eşikler (quantile) yalnız eğitimden. Model sınıfı ve hiperparametreler stratejideki ile aynı."""
import sys, json, time
import numpy as np, pandas as pd
from sklearn.neural_network import MLPClassifier
from strategies.ann import ema, emsd, rsi, Strategy, BARS_PER_DAY

K, MOD, LAMK = int(sys.argv[1]), sys.argv[2], sys.argv[3]
FEE = 0.0006
df = pd.read_csv("btc15.csv"); close = df["close"].astype(float); N = len(close)
S = Strategy(K=K); rh = S.rhat(close)
lamf = (lambda t: 1 - 1 / t) if LAMK == "a" else (lambda t: 1 - 2 / (t + 1))
X = pd.DataFrame({"rhat": rh})
for tau in S.taus: X[f"ema{tau}"] = ema(rh, lamf(tau), tau); X[f"emsd{tau}"] = emsd(rh, lamf(tau), tau)
for tau in S.rsi_taus: X[f"rsi{tau}"] = rsi(rh, tau)
nxt = rh.shift(-1); Xa = X.to_numpy(); ok = ~np.isnan(Xa).any(1)

# 1. kontroller
chk = {}
t = N - 5000; c2 = close.copy(); c2.iloc[t + 1:] *= 1.5; rh2 = S.rhat(c2)
X2 = pd.DataFrame({"rhat": rh2}); 
for tau in S.taus: X2[f"ema{tau}"] = ema(rh2, lamf(tau), tau); X2[f"emsd{tau}"] = emsd(rh2, lamf(tau), tau)
for tau in S.rsi_taus: X2[f"rsi{tau}"] = rsi(rh2, tau)
chk["ozellikler_gelecege_bakmiyor"] = bool(np.allclose(X.iloc[:t + 1].to_numpy(), X2.iloc[:t + 1].to_numpy(), equal_nan=True))
chk["etiket_sonraki_mum"] = "y(t) = R̂(t+1); eğitimde son mum (etiketi bilinmeyen) dropna ile düşer"

start = S.train + S.T1 + 60
days = list(range(start, N - 1, BARS_PER_DAY))
pos = np.zeros(N); pred = np.full(N, -1); lab = np.full(N, -1); naive = np.full(N, -1); cur = 0
t0 = time.time()
for di, d0 in enumerate(days):
    # eğitim: [d0−train, d0) satırları, etiket nxt bilinmeli → satır s ≤ d0−1 ve nxt[s]=R̂(s+1), s+1 ≤ d0−1 → s ≤ d0−2
    lo = max(0, d0 - 1 - S.train); idx = np.arange(lo, d0 - 1); idx = idx[ok[idx] & ~np.isnan(nxt.to_numpy()[idx])]
    y = nxt.to_numpy()[idx]; q = np.quantile(y, np.linspace(0, 1, K + 1)[1:-1]); L = np.searchsorted(q, y, side="right")
    m = MLPClassifier(hidden_layer_sizes=(32, 16), activation="relu", solver="sgd", learning_rate_init=0.01, momentum=0.9, max_iter=300, early_stopping=True, random_state=0)
    m.fit(Xa[idx], L); mf = np.bincount(L, minlength=K).argmax()
    d1 = min(d0 + BARS_PER_DAY, N - 1); seg = np.arange(d0, d1); seg = seg[ok[seg]]
    if len(seg):
        P = m.predict_proba(Xa[seg]); top = m.classes_[P.argmax(1)]
        yt = nxt.to_numpy()[seg]; lab[seg] = np.where(np.isnan(yt), -1, np.searchsorted(q, np.nan_to_num(yt), side="right")); pred[seg] = top; naive[seg] = mf
    for t in range(d0, d1):
        if pred[t] >= 0:
            tp = pred[t]
            if MOD == "uc1": cur = 1 if tp == K - 1 else (-1 if tp == 0 else cur)
            else: cur = 1 if tp >= K - 2 else (-1 if tp <= 1 else cur)
        pos[t] = cur
    if di % 60 == 0: print(f"gün {di}/{len(days)} {time.time()-t0:.0f}s", flush=True)

ret = close.pct_change().shift(-1).fillna(0).to_numpy()
a, b = start, N - 1; p = pos[a:b]; r = ret[a:b]
turn = np.abs(np.diff(np.r_[0, p])); gross = p * r; net = gross - turn * FEE
ann = np.sqrt(365 * BARS_PER_DAY)
def st(x):
    eq = np.cumprod(1 + x); return dict(getiri=float(eq[-1] - 1), sharpe=float(x.mean() / x.std() * ann) if x.std() else 0.0, maxdd=float((eq / np.maximum.accumulate(eq) - 1).min()))
bh = st(r)
v = (lab[a:b] >= 0) & (pred[a:b] >= 0)
acc = float((pred[a:b][v] == lab[a:b][v]).mean()); nacc = float((naive[a:b][v] == lab[a:b][v]).mean())
out = dict(K=K, mod=MOD, lam=LAMK, mum=int(b - a), gun=len(days), kontrol=chk,
           ucretsiz=st(gross), ucretli=st(net), al_tut=bh, islem_gunluk=float((turn > 0).sum() / (len(p) / BARS_PER_DAY)),
           piyasada=float((p != 0).mean()), dogruluk=acc, naif_dogruluk=nacc, sans_seviyesi=1 / K)
print("SONUC", json.dumps(out, ensure_ascii=False))
