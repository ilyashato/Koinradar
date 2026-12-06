import sys
import pandas as pd, ccxt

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

