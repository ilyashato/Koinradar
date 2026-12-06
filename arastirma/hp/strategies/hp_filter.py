import numpy as np
import pandas as pd
from statsmodels.tsa.filters.hp_filter import hpfilter


class Strategy:
    symbols = ["BTC/USDT:USDT"]
    timeframe = "1d"

    def __init__(self, window=365, t1=10, t2=30, n_per_year=365, lam=None):
        self.window, self.t1, self.t2 = window, t1, t2
        # Heuristic from the book: λ = 100 · n²
        self.lam = lam if lam is not None else 100 * n_per_year ** 2
        self.history = window + t2 + 5

    def trend(self, close):
        """For each point, run the filter ONLY on the window before it, keep the last value."""
        s = close.to_numpy(dtype=float)
        out = np.full(len(s), np.nan)
        for t in range(self.window, len(s) + 1):
            _, tr = hpfilter(s[t - self.window:t], lamb=self.lam)
            out[t - 1] = tr[-1]
        return pd.Series(out, index=close.index)

    def target_weights(self, data):
        sym = self.symbols[0]
        close = data[sym]["close"].iloc[-(self.window + self.t2):]
        s_star = self.trend(close).dropna()
        ma1 = s_star.iloc[-self.t1:].mean()
        ma2 = s_star.iloc[-self.t2:].mean()
        return {sym: 1.0 if ma1 > ma2 else -1.0}
