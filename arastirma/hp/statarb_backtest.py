"""Stat arb (151 TS 3.18) — 10 büyük coin günlük, adım adım; ücret = Σ|Δw| × %0,06. Strateji sınıfı her gün yalnız geçmişle çağrılır."""
import json, itertools, sys
import numpy as np, pandas as pd, ccxt
from strategies.statarb import Strategy
FEE = 0.0006; COINS = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT"]
def get(name, sym):
    ex = getattr(ccxt, name)({"enableRateLimit": True})
    if name == "binance": ex.urls["api"]["public"] = "https://data-api.binance.vision/api/v3"
    since, rows = ex.parse8601("2020-09-01T00:00:00Z"), []
    while True:
        b = ex.fetch_ohlcv(sym, "1d", since=since, limit=1000)
        if not b: break
        rows += b; since = b[-1][0] + 86400000
        if since > ex.milliseconds(): break
    s = pd.Series({pd.Timestamp(r[0], unit="ms", tz="UTC"): r[4] for r in rows}).sort_index()
    return s[s.index < pd.Timestamp.now(tz="UTC").normalize()]
P = None
for name in ["binance", "okx"]:
    try: P = pd.DataFrame({f"{c}/USDT:USDT": get(name, f"{c}/USDT") for c in COINS}).dropna(); src = name; break
    except Exception as e: print(name, e)
if P is None or len(P) < 1000: sys.exit("veri yok")
N = len(P); print("VERI", src, N, P.index[0].date(), P.index[-1].date())
R = P.pct_change().shift(-1).fillna(0)       # t→t+1 getirisi
split = int(N * 0.6)
chk = {"bilgi": "her gün target_weights yalnız P.iloc[:t+1] ile çağrılır (gelecek yok)"}
s = Strategy(); w = s.target_weights({c: P.iloc[:400][[c]].rename(columns={c: "close"}) for c in P.columns}); v = np.array(list(w.values()))
chk["dolar_notr_toplam"] = round(float(v.sum()), 10); chk["mutlak_toplam"] = round(float(np.abs(v).sum()), 10)
def run(cw, d):
    s = Strategy(cov_window=cw, d=d); W = pd.DataFrame(0.0, index=P.index, columns=P.columns); start = 260
    for t in range(start, N - 1):
        W.iloc[t] = pd.Series(s.target_weights({c: P.iloc[:t + 1][[c]].rename(columns={c: "close"}) for c in P.columns}))
    return W, start
def stats(W, a, b, fee=FEE):
    w = W.iloc[a:b]; gross = (w * R.iloc[a:b]).sum(1); turn = w.diff().abs().sum(1).fillna(w.iloc[0].abs().sum()); net = gross - turn * fee
    eq = (1 + net).cumprod(); tot = eq.iloc[-1] - 1
    return dict(getiri=float(tot), ucretsiz=float((1 + gross).prod() - 1), sharpe=float(net.mean() / net.std() * np.sqrt(365)), maxdd=float((eq / eq.cummax() - 1).min()), gunluk_devir=float(turn.mean()),
                btc_korelasyon=float(net.corr(R.iloc[a:b].iloc[:, 0])))
res = []
for cw, d in itertools.product([60, 120, 240], [1, 3, 5, 10]):
    W, st = run(cw, d); a, b = stats(W, st, split), stats(W, split, N - 1)
    res.append(dict(cov_window=cw, d=d, **{f"tr_{k}": v for k, v in a.items()}, **{f"te_{k}": v for k, v in b.items()})); print(cw, d, flush=True)
T = pd.DataFrame(res).sort_values("tr_sharpe", ascending=False)
bh = lambda a, b: stats(pd.DataFrame(0.1, index=P.index, columns=P.columns).where(lambda x: False, 0.1), a, b, fee=0)
out = dict(veri=dict(kaynak=src, mum=N, egitim=f"{P.index[260].date()} → {P.index[split-1].date()}", test=f"{P.index[split].date()} → {P.index[N-2].date()}"), kontrol=chk,
           en_iyi=T.iloc[0].round(4).to_dict(), sepet_esit_agirlik=dict(egitim=bh(260, split), test=bh(split, N - 1)),
           tr_te_sira_korelasyonu=float(T.tr_sharpe.rank().corr(T.te_sharpe.rank())), te_sharpe_pozitif_oran=float((T.te_sharpe > 0).mean()))
print("SONUC", json.dumps(out, ensure_ascii=False, default=float)); print(T.round(3).to_string())
