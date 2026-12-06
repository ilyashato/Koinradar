import numpy as np
import pandas as pd
from sklearn.neural_network import MLPClassifier

BARS_PER_DAY = 96                                  # 15-minute candles per day


def ema(x, lam, tau):
    w = lam ** np.arange(tau) * (1 - lam) / (1 - lam ** tau)
    return x.rolling(tau).apply(lambda a: np.dot(w, a[::-1]), raw=True)


def emsd(x, lam, tau):
    w, norm = lam ** np.arange(tau), (1 - lam) / (lam - lam ** tau)
    def f(a):
        a = a[::-1]
        m = np.dot(w, a) * (1 - lam) / (1 - lam ** tau)
        return np.sqrt(norm * np.dot(w, (a - m) ** 2))
    return x.rolling(tau).apply(f, raw=True)


def rsi(x, tau):
    up = x.clip(lower=0).rolling(tau).sum()
    dn = (-x).clip(lower=0).rolling(tau).sum()
    return up / (up + dn)


class Strategy:
    symbols = ["BTC/USDT:USDT"]
    timeframe = "15m"

    def __init__(self, T1=BARS_PER_DAY, taus=(2, 4, 12, 24), rsi_taus=(12, 24, 48),
                 K=3, train_days=60, retrain_every=BARS_PER_DAY):
        self.T1, self.taus, self.rsi_taus, self.K = T1, taus, rsi_taus, K
        self.train, self.retrain_every = train_days * BARS_PER_DAY, retrain_every
        self.history = self.train + T1 + max(taus + rsi_taus) + 10
        self.model, self.q, self.bars_since_fit, self.pos = None, None, 0, 0

    def rhat(self, close):
        R = close.pct_change()
        past = R.shift(1).rolling(self.T1)          # past candles only
        return (R - past.mean()) / past.std()

    def features(self, rh):
        X = pd.DataFrame({"rhat": rh})
        for tau in self.taus:
            lam = 1 - 1 / tau
            X[f"ema{tau}"] = ema(rh, lam, tau)
            X[f"emsd{tau}"] = emsd(rh, lam, tau)
        for tau in self.rsi_taus:
            X[f"rsi{tau}"] = rsi(rh, tau)
        return X

    def fit(self, X, rh):
        nxt = rh.shift(-1)                          # target: quantile of the NEXT candle
        d = pd.concat([X, nxt.rename("y")], axis=1).dropna().iloc[-self.train:]
        self.q = np.quantile(d["y"], np.linspace(0, 1, self.K + 1)[1:-1])
        labels = np.searchsorted(self.q, d["y"].to_numpy(), side="right")
        self.model = MLPClassifier(hidden_layer_sizes=(32, 16), activation="relu",
                                   solver="sgd", learning_rate_init=0.01, momentum=0.9,
                                   max_iter=300, early_stopping=True, random_state=0)
        self.model.fit(d[X.columns].to_numpy(), labels)   # softmax + cross-entropy
        self.bars_since_fit = 0

    def target_weights(self, data):
        sym = self.symbols[0]
        rh = self.rhat(data[sym]["close"])
        X = self.features(rh)
        if self.model is None or self.bars_since_fit >= self.retrain_every:
            self.fit(X, rh)                         # retrain once a day
        self.bars_since_fit += 1
        p = self.model.predict_proba(X.iloc[[-1]].to_numpy())[0]
        top = self.model.classes_[np.argmax(p)]
        if top == self.K - 1:
            self.pos = 1
        elif top == 0:
            self.pos = -1
        return {sym: float(self.pos)}               # middle -> hold
