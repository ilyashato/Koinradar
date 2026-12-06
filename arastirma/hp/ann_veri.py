"""2 yıl 15 dk BTC/USDT (ccxt) → btc15.csv. Kapanmamış son mum atılır."""
import sys, pandas as pd, ccxt
need = 2 * 365 * 96
for name in ["binance", "okx", "gateio"]:
    try:
        ex = getattr(ccxt, name)({"enableRateLimit": True})
        if name == "binance": ex.urls["api"]["public"] = "https://data-api.binance.vision/api/v3"
        since = ex.milliseconds() - (need + 3000) * 900_000; rows = []
        while since < ex.milliseconds():
            b = ex.fetch_ohlcv("BTC/USDT", "15m", since=since, limit=1000)
            if not b: break
            rows += b; since = b[-1][0] + 900_000
        df = pd.DataFrame(rows, columns=["ts", "open", "high", "low", "close", "volume"]).drop_duplicates("ts").sort_values("ts")
        df = df[df.ts + 900_000 <= ex.milliseconds()]
        if len(df) >= need: df.to_csv("btc15.csv", index=False); print(name, len(df)); sys.exit(0)
        print(name, "yetersiz", len(df))
    except Exception as e: print(name, e)
sys.exit("veri yok")
