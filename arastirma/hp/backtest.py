"""HP filtresi (151 Trading Strategies 8.1) — BTC/USDT günlük, adım adım backtest.
Kurallar: her mumda strateji yalnız geçmişi görür; karar t kapanışında, getiri t→t+1; ücret: devir × %0,06.
Strateji kodu ve iskeletin risk limitleri değiştirilmedi."""
import json, time, itertools, sys
import numpy as np, pandas as pd, ccxt
from scipy import sparse
from strategies.hp_filter import Strategy

FEE = 0.0006
# ── 2. Veri: ccxt ile 5+ yıl günlük BTC/USDT ──
def fetch():
    errs = []
    for name, setup in [("binance", lambda ex: ex.urls["api"].update({"public": "https://data-api.binance.vision/api/v3"})), ("okx", None), ("gateio", None)]:
        try:
            ex = getattr(ccxt, name)({"enableRateLimit": True})
            if setup: setup(ex)
            since, rows = ex.parse8601("2017-08-17T00:00:00Z"), []
            while True:
                b = ex.fetch_ohlcv("BTC/USDT", "1d", since=since, limit=1000)
                if not b: break
                rows += b; since = b[-1][0] + 86400000
                if len(b) < 2 or since > ex.milliseconds(): break
            df = pd.DataFrame(rows, columns=["ts", "open", "high", "low", "close", "volume"]).drop_duplicates("ts")
            df["ts"] = pd.to_datetime(df["ts"], unit="ms", utc=True); df = df.set_index("ts").sort_index()
            df = df[df.index < pd.Timestamp.now(tz="UTC").normalize()]   # kapanmamış mum atılır
            if len(df) > 5 * 365: return name, df
            errs.append(f"{name}: {len(df)} mum")
        except Exception as e: errs.append(f"{name}: {e}")
    sys.exit("veri alınamadı: " + "; ".join(errs))

src, df = fetch(); close = df["close"]; N = len(close)
print(f"VERI {src} {N} mum {close.index[0].date()} → {close.index[-1].date()}")

# ── 1. Kod formülle uyuşuyor mu? ──
chk = {}
y = close.iloc[-400:].to_numpy(); lam = 1600.0
D = sparse.diags([1, -2, 1], [0, 1, 2], shape=(len(y) - 2, len(y)))
own = sparse.linalg.spsolve((sparse.eye(len(y)) + lam * D.T @ D).tocsc(), y)  # g'nin birinci dereceden koşulu: (I+λD'D)S* = S
from statsmodels.tsa.filters.hp_filter import hpfilter
chk["hp_formul_fark_max"] = float(np.max(np.abs(own - hpfilter(y, lamb=lam)[1])))
s0 = Strategy(window=365, t1=10, t2=30)
chk["lambda_varsayilan"] = s0.lam
# geleceğe bakmama testi: t'deki trend, t sonrası veri değişse de değişmemeli
c2 = close.iloc[-500:].copy(); a = s0.trend(c2).iloc[-60]
c2.iloc[-59:] *= 3.0; b = s0.trend(c2).iloc[-60]
chk["gelecege_bakma_yok"] = bool(abs(a - b) < 1e-9)
# toplu hesap = canlı bottaki target_weights ile aynı karar mı? (rastgele 25 gün)
rng = np.random.default_rng(1); tr_full = s0.trend(close.iloc[-900:]); ma1 = tr_full.rolling(10).mean(); ma2 = tr_full.rolling(30).mean()
same = 0; idx = rng.choice(np.arange(500, 900), 25, replace=False)
for i in idx:
    w = s0.target_weights({s0.symbols[0]: close.iloc[-900:].iloc[:i + 1].to_frame("close")})[s0.symbols[0]]
    same += int(w == (1.0 if ma1.iloc[i] > ma2.iloc[i] else -1.0))
chk["toplu_vs_canli_ayni"] = f"{same}/25"
print("KONTROL", json.dumps(chk))

# ── 3–4. Izgara ──
W, T1, T2, LAMS = [180, 365, 730], [5, 10, 20], [20, 30, 60], [("14400", 14400.0), ("100*365^2", 100 * 365 ** 2)]
warm = max(W) + max(T2) + 1                       # tüm kombinasyonlar aynı günden başlar
split = int(N * 0.6)
ret = close.pct_change().shift(-1).fillna(0.0)    # t kapanışından t+1 kapanışına getiri
trends = {}
for w, (ln, lv) in itertools.product(W, LAMS):
    t0 = time.time(); trends[(w, ln)] = Strategy(window=w, lam=lv).trend(close); print(f"trend w={w} λ={ln} {time.time()-t0:.0f}s", flush=True)

def stats(pos, a, b):
    p = pos.iloc[a:b]; r = ret.iloc[a:b]
    turn = p.diff().abs().fillna(abs(p.iloc[0])); net = p * r - turn * FEE
    eq = (1 + net).cumprod(); dd = (eq / eq.cummax() - 1).min()
    yrs = len(net) / 365; tot = eq.iloc[-1] - 1
    return dict(getiri=tot, yillik=(1 + tot) ** (1 / yrs) - 1 if tot > -1 else -1, sharpe=net.mean() / net.std() * np.sqrt(365) if net.std() else 0, maxdd=dd, islem=int((p.diff().abs() > 0).sum()), eq=eq)

def bh(a, b): return stats(pd.Series(1.0, index=close.index), a, b)

res = []
for w, (ln, _), t1, t2 in itertools.product(W, LAMS, T1, T2):
    if t1 >= t2: continue
    tr = trends[(w, ln)]
    sig = np.where(tr.rolling(t1).mean() > tr.rolling(t2).mean(), 1.0, -1.0)
    pos = pd.Series(sig, index=close.index)
    a, b = stats(pos, warm, split), stats(pos, split, N - 1)
    res.append(dict(window=w, lam=ln, t1=t1, t2=t2, **{f"tr_{k}": v for k, v in a.items() if k != "eq"}, **{f"te_{k}": v for k, v in b.items() if k != "eq"}))
R = pd.DataFrame(res).sort_values("tr_sharpe", ascending=False)
best = R.iloc[0]
bh_tr, bh_te = bh(warm, split), bh(split, N - 1)

# ── 6. Plato mu, şans noktası mı? ──
def komsu(r):
    m = R[(R.lam == r.lam) & (abs(np.log(R.window / r.window)) <= np.log(2.05)) & (R.t1.isin([5, 10, 20])) & (R.t2.isin([20, 30, 60]))]
    m = m[((m.window == r.window).astype(int) + (m.t1 == r.t1).astype(int) + (m.t2 == r.t2).astype(int)) >= 2]
    return m
nb = komsu(best)
plato = dict(en_iyi_tr_sharpe=best.tr_sharpe, komsu_sayisi=len(nb) - 1, komsu_tr_sharpe_medyan=float(nb[nb.index != best.name].tr_sharpe.median()),
             tum_izgara_tr_sharpe_medyan=float(R.tr_sharpe.median()), tr_te_sira_korelasyonu=float(R.tr_sharpe.rank().corr(R.te_sharpe.rank())),
             te_sharpe_pozitif_oran=float((R.te_sharpe > 0).mean()), te_bh_ustu_oran=float((R.te_getiri > bh_te["getiri"]).mean()))
fmt = lambda d: {k: (round(float(v), 4) if isinstance(v, (float, np.floating)) else v) for k, v in d.items() if k != "eq"}
out = dict(veri=dict(kaynak=src, mum=N, bas=str(close.index[0].date()), son=str(close.index[-1].date()), egitim=f"{close.index[warm].date()} → {close.index[split-1].date()}", test=f"{close.index[split].date()} → {close.index[N-2].date()}"),
           kontrol=chk, en_iyi=fmt(best.to_dict()), al_tut=dict(egitim=fmt(bh_tr), test=fmt(bh_te)), plato={k: round(v, 3) for k, v in plato.items()},
           izgara=[fmt(r) for r in R.to_dict("records")])
json.dump(out, open("sonuc.json", "w"), ensure_ascii=False, indent=1)
print("SONUC", json.dumps({k: v for k, v in out.items() if k != "izgara"}, ensure_ascii=False))
print(R.round(3).to_string())

# grafik: en iyi + al-tut, test dönemi
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
tr = trends[(int(best.window), best.lam)]; pos = pd.Series(np.where(tr.rolling(int(best.t1)).mean() > tr.rolling(int(best.t2)).mean(), 1.0, -1.0), index=close.index)
fig, ax = plt.subplots(figsize=(10, 4.5), dpi=130)
for (a, b, lbl) in [(warm, split, "eğitim"), (split, N - 1, "test")]:
    s = stats(pos, a, b)["eq"]; h = bh(a, b)["eq"]
    base = 1 if lbl == "eğitim" else stats(pos, warm, split)["eq"].iloc[-1]; hb = 1 if lbl == "eğitim" else bh(warm, split)["eq"].iloc[-1]
    ax.plot(s.index, s * base, color="#0A7C93" , lw=1.6, label="HP stratejisi" if lbl == "eğitim" else None)
    ax.plot(h.index, h * hb, color="#9aa4b2", lw=1.2, label="Al-tut" if lbl == "eğitim" else None)
ax.axvline(close.index[split], color="#C63D2D", ls="--", lw=1); ax.text(close.index[split], ax.get_ylim()[1] * 0.9, "  test →", color="#C63D2D")
ax.set_yscale("log"); ax.set_title(f"BTC · HP filtresi (pencere {int(best.window)}, λ {best.lam}, T1 {int(best.t1)}, T2 {int(best.t2)}) · ücret %0,06"); ax.legend(frameon=False); ax.grid(alpha=.25)
fig.tight_layout(); fig.savefig("hp_bt.png")
