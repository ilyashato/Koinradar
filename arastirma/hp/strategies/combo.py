"""Alpha combo (151 TS 3.20) — bot iskeletinin Strategy arayüzüyle.
Her gün: alt stratejilerin (alfaların) hedef ağırlıkları alınır; her alfanın dünkü pozisyonunun bugünkü getirisi kaydedilir;
son M+1 günün alfa getirilerinden alpha_combo_weights ile alfa ağırlıkları, combine_positions ile nihai pozisyon.
Isınma (M+1 gün) bitene kadar alfalara eşit ağırlık verilir. Ücret buraya değil, bota/borsaya aittir."""
from collections import deque
import itertools
import numpy as np
from strategies.alpha_combo import alpha_combo_weights, combine_positions
from strategies.hp_filter import Strategy as HP
from strategies.knn import Strategy as KNN
from strategies.statarb import Strategy as SA

FEE = 0.0006


def default_alphas():
    A = []
    for w, lam, (t1, t2) in itertools.product([180, 365], [14400.0, None], [(5, 20), (10, 30), (5, 60), (10, 60)]):
        A.append(("hp", HP(window=w, lam=lam, t1=t1, t2=t2)))
    for T, z1, tr in itertools.product([1, 3, 5, 10], [0.005, 0.01, 0.02], [365, 730]):
        A.append(("knn", KNN(T=T, z1=z1, train=tr)))
    for cw, d in itertools.product([60, 120, 250], [1, 3, 7]):
        A.append(("statarb", SA(cov_window=cw, d=d)))
    return A


class Strategy:
    timeframe = "1d"

    def __init__(self, alphas=None, M=20, d=5):
        self.alphas = alphas or default_alphas()
        self.M, self.d = M, d
        self.symbols = sorted({s for _, a in self.alphas for s in a.symbols})
        self.history = max(a.history for _, a in self.alphas) + 5
        self.buf = deque(maxlen=M + 1)          # her eleman: alfa getirileri vektörü (en yenisi solda okunur)
        self.prev_pos, self.prev_px = None, None

    def target_weights(self, data):
        px = {s: float(df["close"].iloc[-1]) for s, df in data.items()}
        pos = [a.target_weights({s: data[s] for s in a.symbols}) for _, a in self.alphas]
        if self.prev_pos is not None:            # dünkü pozisyonların bugünkü getirisi − ücret
            r = []
            for p0, p1 in zip(self.prev_pos, pos):
                g = sum(w * (px[s] / self.prev_px[s] - 1) for s, w in p0.items())
                turn = sum(abs(p1.get(s, 0) - p0.get(s, 0)) for s in set(p0) | set(p1))
                r.append(g - FEE * turn)
            self.buf.append(np.array(r))
        self.prev_pos, self.prev_px = pos, px
        n = len(self.alphas)
        if len(self.buf) == self.M + 1:
            R = np.array(list(self.buf))[::-1].T          # [N, M+1], sütun 0 en yeni
            sig = R.std(axis=1); act = sig > 0
            w = np.zeros(n)
            if act.sum() > self.M - 1:
                w[act] = alpha_combo_weights(R[act], d=self.d)
            else:
                w[:] = 1 / n
        else:
            w = np.full(n, 1 / n)
        return combine_positions(pos, w)
