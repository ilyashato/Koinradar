import math
import pandas as pd
from sklearn.neighbors import KNeighborsRegressor


class Strategy:
    symbols = ["BTC/USDT:USDT"]
    timeframe = "1d"

    def __init__(self, T=5, price_w=(5, 20, 60), vol_w=(5, 20),
                 train=730, z1=0.01, z2=0.0):
        self.T, self.price_w, self.vol_w = T, price_w, vol_w
        self.train, self.z1, self.z2 = train, z1, z2
        self.history = train + max(price_w + vol_w) + T + 5
        self.pos = 0                                    # +1 / 0 / −1

    def features(self, df):
        p, v = df["close"], df["volume"]
        X = pd.DataFrame(index=df.index)
        for w in self.price_w:                          # price averages
            X[f"p{w}"] = p.rolling(w).mean() / p - 1
        for w in self.vol_w:                            # volume averages
            X[f"v{w}"] = v.rolling(w).mean() / v.rolling(60).mean()
        return X

    def predict(self, df):
        X = self.features(df)
        Y = df["close"].shift(-self.T) / df["close"] - 1         # target
        hist = pd.concat([X, Y.rename("Y")], axis=1).dropna().iloc[-self.train:]
        lo, hi = hist[X.columns].min(), hist[X.columns].max()    # X⁻, X⁺
        norm = lambda Z: (Z - lo) / (hi - lo)                    # [0, 1]
        k = int(math.floor(math.sqrt(len(hist))))                # k = floor(√T*)
        model = KNeighborsRegressor(n_neighbors=k)               # Euclidean distance
        model.fit(norm(hist[X.columns]).to_numpy(), hist["Y"].to_numpy())
        return float(model.predict(norm(X.iloc[[-1]]).to_numpy())[0])

    def target_weights(self, data):
        sym = self.symbols[0]
        y = self.predict(data[sym])
        if self.pos == 1 and y <= self.z2:
            self.pos = 0
        if self.pos == -1 and y >= -self.z2:
            self.pos = 0
        if self.pos == 0:
            self.pos = 1 if y > self.z1 else (-1 if y < -self.z1 else 0)
        return {sym: float(self.pos)}
