import numpy as np
import pandas as pd


class Strategy:
    symbols = [f"{c}/USDT:USDT" for c in
               ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX", "LINK", "DOT"]]
    timeframe = "1d"

    def __init__(self, cov_window=120, d=3, ridge=1e-4):
        self.cov_window, self.d, self.ridge = cov_window, d, ridge
        self.history = cov_window + d + 5

    def expected_returns(self, rets):
        r = rets.iloc[-self.d:].sum()            # return over the last d days
        return -(r - r.mean())                   # beat the basket -> expect a pullback

    def target_weights(self, data):
        closes = {s: df["close"] for s, df in data.items()}
        rets = pd.DataFrame(closes).pct_change().dropna().iloc[-self.cov_window:]
        C = rets.cov().to_numpy().copy()
        C += self.ridge * np.eye(len(C))         # stabilize the matrix inverse
        Cinv = np.linalg.inv(C)
        E = self.expected_returns(rets).to_numpy()
        a = Cinv @ E                             # Σj C⁻¹ij Ej
        b = Cinv @ np.ones(len(E))               # Σj C⁻¹ij
        w = a - b * (a.sum() / b.sum())          # dollar neutrality
        w = w / np.abs(w).sum()                  # Σ|wi| = 1
        return dict(zip(rets.columns, w))
