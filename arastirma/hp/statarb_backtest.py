"""Stat arb (151 TS 3.18) — 10 büyük coin günlük, adım adım. Ücret: Σ|Δw| × %0,06; funding: Σ w_i·f_i (long öder, short alır).
Farklı başlangıç tarihleri: her gün yalnız ≥ cov_window+d günlük geçmişi olan coinler sepete girer."""
import json, itertools, sys, time
import numpy as np, pandas as pd, ccxt
from strategies.statarb import Strategy
FEE = 0.0006; COINS = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT"]
ex = ccxt.okx({"enableRateLimit": True})
def ohlcv(c):
    since, rows = ex.parse8601("2020-01-01T00:00:00Z"), []
    while since < ex.milliseconds():
        b = ex.fetch_ohlcv(f"{c}/USDT", "1d", since=since, limit=100)
        if not b: since += 100 * 86400000; continue
        rows += b; since = b[-1][0] + 86400000
    s = pd.Series({pd.Timestamp(r[0], unit="ms", tz="UTC"): r[4] for r in rows}).sort_index()
    return s[s.index < pd.Timestamp.now(tz="UTC").normalize()]
def funding(c):
    try:
        rows, since = [], None
        for _ in range(40):
            b = ex.fetch_funding_rate_history(f"{c}/USDT:USDT", limit=100, params={} if since is None else {"after": since})
            if not b: break
            rows += b; since = str(min(r["timestamp"] for r in b))
            if len(b) < 100: break
        if not rows: return None
        f = pd.Series({pd.Timestamp(r["timestamp"], unit="ms", tz="UTC"): r["fundingRate"] for r in rows}).sort_index()
        return f.resample("1D").sum()
    except Exception as e: print("funding", c, e); return None
P = pd.DataFrame({f"{c}/USDT:USDT": ohlcv(c) for c in COINS}); N = len(P)
F = pd.DataFrame({f"{c}/USDT:USDT": funding(c) for c in COINS}).reindex(P.index)
fcover = F.notna().any(axis=1).mean(); fmean = float(np.nanmean(F.to_numpy()))
F = F.fillna(0.0003)   # veri olmayan günlerde varsayım: 3×%0,01 / gün (long öder)
print("VERI okx", N, P.index[0].date(), P.index[-1].date(), "başlangıçlar:", {c[:4]: str(P[c].first_valid_index().date()) for c in P}, f"funding kapsama {fcover:.0%} ort {fmean:.5f}/gün", flush=True)
R = P.pct_change(fill_method=None).shift(-1)   # t→t+1
btc = R.iloc[:, 0]
class S2(Strategy):
    def __init__(self, mode, **kw): super().__init__(**kw); self.mode = mode
    def expected_returns(self, rets):
        if self.mode == "sifir": return rets.iloc[-1] * 0
        r = super().expected_returns(rets); return r if self.mode == "mr" else -r
# 1. formül kontrolü: kitap (358) = Lagrange çözümü; ayrıca her adımda Σw≈0
rng = np.random.default_rng(0); A = rng.normal(size=(300, 6)) * 0.03; C = np.cov(A.T); E = rng.normal(size=6)
Ci = np.linalg.inv(C); w_book = Ci @ E - Ci.sum(1) * (Ci @ E).sum() / Ci.sum()
s0 = Strategy(cov_window=300, d=3, ridge=0); dd = {f"c{i}": pd.DataFrame({"close": np.cumprod(1 + A[:, i])}) for i in range(6)}
chk = {"kitap_formulu_ile_kod_ayni": "aşağıda", "max_abs_sum_w": 0.0}
def run(mode, cw, d, ridge):
    s = S2(mode, cov_window=cw, d=d, ridge=ridge); W = pd.DataFrame(0.0, index=P.index, columns=P.columns)
    for t in range(cw + d + 2, N - 1):
        hist = P.iloc[:t + 1]; cols = [c for c in P if hist[c].notna().sum() >= cw + d + 2]
        if len(cols) < 3: continue
        sub = hist[cols].dropna()
        if mode == "sifir": continue
        w = s.target_weights({c: sub[[c]].rename(columns={c: "close"}) for c in cols})
        v = np.array(list(w.values())); chk["max_abs_sum_w"] = max(chk["max_abs_sum_w"], float(abs(v.sum())))
        W.iloc[t, [P.columns.get_loc(c) for c in w]] = v
    return W
def stats(W, a, b):
    w = W.iloc[a:b]; r = R.iloc[a:b].fillna(0); gross = (w * r).sum(1); turn = w.diff().abs().sum(1).fillna(0)
    fund = (w * F.iloc[a:b]).sum(1); net = gross - turn * FEE - fund
    eq = (1 + net).cumprod(); x = btc.iloc[a:b].fillna(0); beta = float(np.cov(net, x)[0, 1] / x.var()) if x.var() else 0
    return dict(getiri=float(eq.iloc[-1] - 1), ucretsiz=float((1 + gross).prod() - 1), funding_toplam=float(fund.sum()), sharpe=float(net.mean() / net.std() * np.sqrt(365)) if net.std() else 0.0,
                maxdd=float((eq / eq.cummax() - 1).min()), gunluk_devir=float(turn.mean()), btc_beta=round(beta, 3))
split = int(N * 0.6); res = []
grid = [("mr", d) for d in (1, 3, 7)] + [("mom", d) for d in (1, 3, 7)] + [("sifir", 3)]
for (mode, d), cw, rg in itertools.product(grid, [60, 120, 250], [0, 1e-4, 1e-3]):
    if mode == "sifir" and (cw != 120 or rg != 1e-4): continue
    W = run(mode, cw, d, rg); st = 250 + 10
    a, b = stats(W, st, split), stats(W, split, N - 1)
    res.append(dict(E=mode, d=d, cov=cw, ridge=rg, **{f"tr_{k}": v for k, v in a.items()}, **{f"te_{k}": v for k, v in b.items()})); print(mode, d, cw, rg, round(a["sharpe"], 2), round(b["sharpe"], 2), flush=True)
# kitap formülü vs kod (ridge=0, aynı E)
s0.expected_returns = lambda rets: pd.Series(E, index=rets.columns)
wc = np.array(list(s0.target_weights(dd).values())); Cc = pd.DataFrame(A).iloc[-300:].cov().to_numpy()
Ci2 = np.linalg.inv(Cc); wb = Ci2 @ E - Ci2.sum(1) * (Ci2 @ E).sum() / Ci2.sum(); wb /= np.abs(wb).sum()
chk["kitap_formulu_ile_kod_ayni"] = bool(np.allclose(wc, wb, atol=1e-6))
T = pd.DataFrame(res).sort_values("tr_sharpe", ascending=False)
EW = pd.DataFrame(1.0, index=P.index, columns=P.columns).where(P.notna(), 0); EW = EW.div(EW.sum(1), axis=0)
eqw = lambda a, b: float((1 + (EW.iloc[a:b] * R.iloc[a:b].fillna(0)).sum(1)).prod() - 1)
out = dict(veri=dict(mum=N, egitim=f"{P.index[260].date()} → {P.index[split-1].date()}", test=f"{P.index[split].date()} → {P.index[N-2].date()}", funding_kapsama=round(fcover, 3)),
           kontrol=chk, en_iyi=T.iloc[0].to_dict(), esit_sepet_long=dict(egitim=eqw(260, split), test=eqw(split, N - 1)),
           E_ozet=T.groupby("E")[["tr_sharpe", "te_sharpe", "te_btc_beta", "te_gunluk_devir"]].median().round(3).to_dict(),
           cov_ozet=T.groupby("cov")[["tr_sharpe", "te_sharpe"]].median().round(3).to_dict(), ridge_ozet=T.groupby("ridge")[["tr_sharpe", "te_sharpe"]].median().round(3).to_dict(),
           tr_te_sira=float(T.tr_sharpe.rank().corr(T.te_sharpe.rank())))
print("SONUC", json.dumps(out, ensure_ascii=False, default=float)); print(T.round(3).to_string())
