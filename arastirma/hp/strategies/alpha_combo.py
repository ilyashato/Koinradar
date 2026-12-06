import numpy as np


def alpha_combo_weights(R, d=5):
    """R: [N alphas, M+1 periods], column 0 is the most recent period."""
    R = np.asarray(R, dtype=float)
    N, M1 = R.shape
    M = M1 - 1
    assert N > M - 1, "Need more alphas than periods of history"
    X = R - R.mean(axis=1, keepdims=True)                 # 1-2
    sigma = np.sqrt((X ** 2).sum(axis=1) / M)             # 3
    Y = (X / sigma[:, None])[:, :M]                       # 4-5
    Lam = (Y - Y.mean(axis=0, keepdims=True))[:, :M - 1]  # 6-7
    E_t = R[:, :d].mean(axis=1) / sigma                   # 8
    beta, *_ = np.linalg.lstsq(Lam, E_t, rcond=None)      # 9
    eps = E_t - Lam @ beta
    w = eps / sigma                                       # 10
    return w / np.abs(w).sum()                            # 11


def combine_positions(alpha_positions, w):
    """List of each alpha's positions {coin: weight} -> final weights."""
    total = {}
    for wi, pos in zip(w, alpha_positions):
        for sym, x in pos.items():
            total[sym] = total.get(sym, 0.0) + wi * x
    return total
