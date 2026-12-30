"""Independent recomputation of the numbers exported from the running lab.

Usage: python verify/check.py verify/results/export_chromium.json
Every comparison has a tolerance chosen before looking at the result; the script prints
each one, the largest difference, and whether it passed. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import optimize, special, stats
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score

RES = []


def compare(name, got, want, tol, rel=False):
    got, want = np.atleast_1d(np.asarray(got, float)), np.atleast_1d(np.asarray(want, float))
    d = np.abs(got - want) / (np.where(np.abs(want) > 0, np.abs(want), 1.0) if rel else 1)  # relative, absolute where the target is 0
    diff = float(np.nanmax(d)) if d.size else 0.0
    ok = bool(np.all(np.isfinite(got)) and diff <= tol)
    RES.append({"name": name, "maxdiff": diff, "tol": tol, "rel": rel, "ok": ok})
    print(f"{'PASS' if ok else 'FAIL'}  {name:<62} diff {diff:.3g} (tol {tol:g}{' rel' if rel else ''})")


# ----------------------------------------------------------------- the shared model
def score_dist(m, c, y):
    mu = (c["m1"] or m["mu1"]) if y else [0, 0]
    mean = m["w"][0] * (c["a"] * mu[0] + c["delta"]) + m["w"][1] * (c["g2"] * mu[1]) + m["b"]
    sd = np.sqrt(m["w"][0] ** 2 * (c["a"] ** 2 + c["tau"] ** 2) + m["w"][1] ** 2 * c["g2"] ** 2)
    return mean, sd


def metrics(m, c):
    (m1, s1), (m0, s0) = score_dist(m, c, 1), score_dist(m, c, 0)
    t = m["lpThr"]
    sens, spec = stats.norm.sf(t, m1, s1), stats.norm.cdf(t, m0, s0)
    pi = c["pi"]
    flag = pi * sens + (1 - pi) * (1 - spec)
    auc = stats.norm.cdf((m1 - m0) / np.hypot(s1, s0))
    ln = lambda mu, sd: stats.norm.expect(lambda z: special.expit(mu + sd * z), epsabs=1e-13, epsrel=1e-12)
    meanP = pi * ln(m1, s1) + (1 - pi) * ln(m0, s0)
    return dict(sens=sens, spec=spec, flag=flag, ppv=pi * sens / flag, npv=(1 - pi) * spec / (1 - flag), auc=auc, meanP=meanP)


def check_core(core):
    m = core["model"]
    b = -(m["mu1"][0] ** 2 + m["mu1"][1] ** 2) / 2 + np.log(m["pi0"] / (1 - m["pi0"]))
    compare("model intercept = Bayes posterior for N(0,I) vs N(mu1,I)", m["b"], b, 1e-12)
    sthr = np.dot(m["w"], m["mu1"]) - stats.norm.ppf(m["sTarget"]) * np.hypot(*m["w"])
    compare("threshold for 90% sensitivity", m["lpThr"], sthr + b, 1e-9)
    x, p = np.array(core["Phi"]).T
    compare("normal CDF (absolute)", p, stats.norm.cdf(x), 1e-8)
    q, z = np.array(core["PhiInv"]).T
    compare("normal quantile", z, stats.norm.ppf(q), 1e-8, rel=True)
    a = np.array(core["chi2sf"])
    compare("chi-square upper tail", a[:, 2], stats.chi2.sf(a[:, 0], a[:, 1]), 1e-10, rel=True)
    a = np.array(core["binomSF"])
    compare("binomial P(X >= k)", a[:, 3], stats.binom.sf(a[:, 0] - 1, a[:, 1], a[:, 2]), 1e-10, rel=True)
    w = np.array(core["wilson"])
    want = [stats.binomtest(int(k), int(n)).proportion_ci(method="wilson") for k, n in w[:, :2]]
    compare("Wilson 95% interval", w[:, 2:], [[c.low, c.high] for c in want], 1e-9)
    for i, e in enumerate(core["metrics"]):
        mine = metrics(m, e["cond"])
        compare(f"exact metrics, condition {i} (sens, spec, flag, PPV, NPV, AUC)", [e["m"][k] for k in ("sens", "spec", "flag", "ppv", "npv", "auc")], [mine[k] for k in ("sens", "spec", "flag", "ppv", "npv", "auc")], 1e-8)
        compare(f"mean predicted probability, condition {i}", e["m"]["meanP"], mine["meanP"], 1e-8)


# ----------------------------------------------------------------- stations
def ks_p(D, n1, n2):
    en = np.sqrt(n1 * n2 / (n1 + n2))
    return stats.kstwobign.sf((en + 0.12 + 0.11 / en) * D)


def s1(e):
    month = e["values"]["month"]
    mo = e["months"][month - 1]
    r = stats.ks_2samp(e["monthX1"], e["refX1"], method="asymp")
    compare("s1 KS statistic, month of the change", mo["ksD"], r.statistic, 1e-12)
    compare("s1 KS p-value (Stephens asymptotic)", mo["ksP"], ks_p(r.statistic, len(e["monthX1"]), len(e["refX1"])), 1e-9)
    exact = stats.ks_2samp(e["monthX1"], e["refX1"], method="exact").pvalue
    print(f"      note: exact KS p = {exact:.4g}, lab = {mo['ksP']:.4g}")


def mmd2(X, Y, sigma):
    Z = np.vstack([X, Y]); D2 = ((Z[:, None, :] - Z[None, :, :]) ** 2).sum(-1); K = np.exp(-D2 / (2 * sigma ** 2))
    m, n = len(X), len(Y)
    kxx, kyy, kxy = K[:m, :m], K[m:, m:], K[:m, m:]
    return (kxx.sum() - m) / (m * (m - 1)) + (kyy.sum() - n) / (n * (n - 1)) - 2 * kxy.mean(), np.median(np.sqrt(D2[np.triu_indices(m + n, 1)]))


def s2(e):
    ref, cur = e["ref"], e["cur"]
    for k, a, b in (("score", ref["lp"], cur["lp"]), ("x1", ref["x1"], cur["x1"]), ("x2", ref["x2"], cur["x2"])):
        r = stats.ks_2samp(a, b, method="asymp")
        compare(f"s2 KS statistic on {k}", e["ks"][k]["D"], r.statistic, 1e-12)
    X, Y = np.c_[ref["x1"], ref["x2"]], np.c_[cur["x1"], cur["x2"]]
    v, sig = mmd2(X, Y, e["mmd"]["sigma"])
    compare("s2 MMD kernel width (median heuristic)", e["mmd"]["sigma"], sig, 1e-9, rel=True)
    compare("s2 MMD^2 unbiased statistic", e["mmd"]["mmd2"], v, 1e-10)
    # Classifier two-sample test: same split, quadratic features, ridge 0.01 on slopes = sklearn alpha 0.01.
    n = len(ref["x1"]); P = np.vstack([X, Y]); lab = np.r_[np.zeros(n), np.ones(n)]
    F = np.c_[P, P[:, 0] ** 2, P[:, 1] ** 2, P[:, 0] * P[:, 1]]
    tr, te = np.array(e["c2st"]["train"]), np.array(e["c2st"]["test"])
    mu, sd = F[tr].mean(0), F[tr].std(0, ddof=1)
    Zs = (F - mu) / sd
    clf = LogisticRegression(alpha=0.01, tol=1e-12, max_iter=10000).fit(Zs[tr], lab[tr])
    compare("s2 domain classifier coefficients vs scikit-learn", e["c2st"]["beta"], np.r_[clf.intercept_, clf.coef_[0]], 1e-5)
    k = int(((Zs[te] @ clf.coef_[0] + clf.intercept_[0] >= 0) == lab[te]).sum())
    compare("s2 domain classifier correct test predictions", e["c2st"]["k"], k, 0)
    compare("s2 domain classifier binomial p-value", e["c2st"]["p"], stats.binomtest(k, len(te), 0.5, alternative="greater").pvalue, 1e-9, rel=True)


def s3(e):
    ps, ys = np.array(e["src"]["p"]), np.array(e["src"]["y"])
    pt, yt = np.array(e["tgt"]["p"]), np.array(e["tgt"]["y"])
    conf = lambda p: np.maximum(p, 1 - p)
    aS, aT = np.mean((ps >= 0.5) == ys), np.mean((pt >= 0.5) == yt)
    compare("s3 accuracy (source, target)", [e["aS"], e["aT"]], [aS, aT], 1e-12)
    cs = np.sort(conf(ps)); k = int(round((1 - aS) * len(cs))); t = cs[k - 1]
    compare("s3 ATC threshold", e["t"], t, 1e-12)
    compare("s3 ATC, AC and DOC estimates", [e["atc"], e["ac"], e["doc"]], [np.mean(conf(pt) > t), conf(pt).mean(), aS - (conf(ps).mean() - conf(pt).mean())], 1e-12)


def s4(e):
    T, c = e["values"]["T"], e["cases"]
    t, conf, y, f = map(np.array, (c["t"], c["conf"], c["y"], c["flag"]))
    n, m0 = e["values"]["n"], e["values"]["m0"]
    known = (t <= T) & (conf <= T); month = np.arange(len(t)) // n + 1
    post = known & (month >= m0) & (month - 1 < T)
    sens = np.sum(post & (y == 1) & (f == 1)) / np.sum(post & (y == 1))
    spec = np.sum(post & (y == 0) & (f == 0)) / np.sum(post & (y == 0))
    compare("s4 pooled measured sensitivity and specificity since the drift", [e["poolSens"], e["poolSpec"]], [sens, spec], 1e-12)
    ppv = []
    for k in range(1, 25):
        s = known & (month == k) & (f == 1); tp = np.sum(s & (y == 1))
        ppv.append(tp / s.sum() if tp >= 0 and s.sum() >= 10 else np.nan)
    lab = np.array([np.nan if mo["mppv"] is None else mo["mppv"] for mo in e["months"]], float)
    ok = ~np.isnan(np.array(ppv)) & ~np.isnan(lab)
    compare("s4 measured PPV per month (verification-biased)", lab[ok], np.array(ppv)[ok], 1e-12)


def s5(e, model):
    p, y = np.array(e["p"]), np.array(e["y"]); pi0 = model["pi0"]
    adj = lambda p, q: (q / pi0 * p) / (q / pi0 * p + (1 - q) / (1 - pi0) * (1 - p))
    # Independent estimate: maximise the label-shift likelihood directly instead of iterating EM.
    nll = lambda q: -np.sum(np.log(q / pi0 * p + (1 - q) / (1 - pi0) * (1 - p)))
    q = optimize.minimize_scalar(nll, bounds=(1e-6, 1 - 1e-6), method="bounded", options={"xatol": 1e-12}).x
    compare("s5 prevalence estimated without labels (EM vs direct MLE)", e["em"]["pi"], q, 1e-6)
    def ece(pp):
        b = np.minimum(9, np.floor(pp * 10)).astype(int)
        return sum(np.sum(b == k) / len(pp) * abs(pp[b == k].mean() - y[b == k].mean()) for k in range(10) if np.any(b == k))
    compare("s5 calibration error before and after correction", [e["ece0"], e["ece1"]], [ece(p), ece(adj(p, e["em"]["pi"]))], 1e-9)


def s6(e):
    for k in ("sub", "rest", "all"):
        ci = stats.binomtest(e[k]["x"], e[k]["n"]).proportion_ci(method="wilson")
        compare(f"s6 Wilson interval, {k}", [e[k]["lo"], e[k]["hi"]], [ci.low, ci.high], 1e-9)


def s7(e):
    lp, y, yo, h = map(np.array, (e["lp"], e["y"], e["yObs"], e["hold"]))
    compare("s7 true, observed and holdout AUC vs scikit-learn", [e["trueAUC"], e["obsAUC"], e["holdAUC"]], [roc_auc_score(y, lp), roc_auc_score(yo, lp), roc_auc_score(yo[h == 1], lp[h == 1])], 1e-12)
    X = np.c_[e["x1"], e["x2"]]
    clf = LogisticRegression(alpha=0, tol=1e-12, max_iter=10000).fit(X, yo)
    compare("s7 naive retraining coefficients vs scikit-learn", e["re"]["beta"], np.r_[clf.intercept_, clf.coef_[0]], 1e-5)


def cusum_arl0(p0, pA, h, states=100000):
    """Average run length (in cases) of the Bernoulli CUSUM under p0, started at S = 0.

    Markov chain of Brook and Evans (1972) on the lattice k*h/states, rounding each new value to the nearest
    lattice point (rounding down would bias every small downward step and lengthen the run).
    """
    import scipy.sparse as sp
    import scipy.sparse.linalg as sl
    wy, wn = np.log(pA / p0), np.log((1 - pA) / (1 - p0))
    step = h / states; g = np.arange(states + 1) * step
    rows, cols, vals = [], [], []
    for w, pr in ((wy, p0), (wn, 1 - p0)):
        x = np.maximum(0.0, g + w); ok = x <= h; j = np.minimum(states, np.rint(x / step).astype(int))
        rows.append(np.nonzero(ok)[0]); cols.append(j[ok]); vals.append(np.full(ok.sum(), pr))
    Q = sp.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(states + 1, states + 1))
    return sl.spsolve((sp.eye(states + 1) - Q).tocsc(), np.ones(states + 1))[0]


def s8(e):
    v, mc = e["values"], e["export"]["mc"] if "export" in e else e["mc"]
    arl = cusum_arl0(0.05, v["pA"], v["h"])
    expected = 364 * v["nDay"] / arl
    se = np.sqrt(expected / mc["R"])  # alarms per year are roughly Poisson
    print(f"      note: Markov-chain ARL0 = {arl:.0f} cases -> {expected:.3f} false alarms/year; simulation {mc['faC']:.3f}")
    compare("s8 CUSUM false alarms per year: simulation vs Markov chain (in SE)", abs(mc["faC"] - expected) / se, 0, 3)
    nW = 7 * v["nDay"]; ucl = 0.05 + 3 * np.sqrt(0.05 * 0.95 / nW)
    pw = stats.binom.sf(np.floor(ucl * nW + 1e-9), nW, 0.05)
    compare("s8 p-chart limit", e["ucl"], ucl, 1e-12)
    exp_p = 52 * pw; se_p = np.sqrt(exp_p / mc["R"])
    print(f"      note: exact p-chart false alarms/year = {exp_p:.3f}; simulation {mc['faP']:.3f}")
    compare("s8 p-chart false alarms per year: simulation vs binomial (in SE)", abs(mc["faP"] - exp_p) / max(se_p, 1e-9), 0, 3)


def logit_fit(X, y, offset=None):
    X = np.c_[np.ones(len(y)), X] if X is not None else np.ones((len(y), 1))
    off = np.zeros(len(y)) if offset is None else offset
    f = lambda b: -np.sum(y * (X @ b + off) - np.logaddexp(0, X @ b + off))
    g = lambda b: -X.T @ (y - 1 / (1 + np.exp(-(X @ b + off))))
    r = optimize.minimize(f, np.zeros(X.shape[1]), jac=g, method="BFGS", options={"gtol": 1e-11, "maxiter": 10000})
    return r.x, -r.fun


def s9(e, tag):
    U, T = e["update"], e["testSet"]
    y, lp, x1, x2 = (np.array(U[k], float) for k in ("y", "lp", "x1", "x2"))
    ll0 = float(np.sum(y * lp - np.logaddexp(0, lp)))
    b1, ll1 = logit_fit(None, y, lp)
    b2, ll2 = logit_fit(lp[:, None], y)
    b3, ll3 = logit_fit(np.c_[x1, x2], y)
    compare(f"s9 {tag}: log-likelihoods of M0..M3 (M3 has a 1e-4 ridge)", e["lls"], [ll0, ll1, ll2, ll3], 1e-3)
    compare(f"s9 {tag}: coefficients of M1 and M2", np.r_[e["betas"][1], e["betas"][2]], np.r_[b1, b2], 1e-5)
    ps = [stats.chi2.sf(2 * (ll3 - l), d) for l, d in ((ll0, 3), (ll1, 2), (ll2, 1))]
    chosen = next((k for k, p in enumerate(ps) if p >= 0.05), 3)
    compare(f"s9 {tag}: closed-test p-values", [t["p"] for t in e["tests"]], ps, 1e-4, rel=True)
    compare(f"s9 {tag}: model chosen by the closed test", e["chosen"], chosen, 0)
    ty, tl, t1, t2 = (np.array(T[k], float) for k in ("y", "lp", "x1", "x2"))
    eta = [tl, b1[0] + tl, b2[0] + b2[1] * tl, np.array(e["betas"][3])[0] + np.array(e["betas"][3])[1] * t1 + np.array(e["betas"][3])[2] * t2]
    want = []
    for et in eta:
        p = 1 / (1 + np.exp(-et))
        citl = logit_fit(None, ty, et)[0][0]
        slope = logit_fit(et[:, None], ty)[0][1]
        want.append([-np.mean(ty * et - np.logaddexp(0, et)), np.mean((p - ty) ** 2), citl, slope, roc_auc_score(ty, et)])
    got = [[t[k] for k in ("logloss", "brier", "citl", "slope", "auc")] for t in e["test"]]
    compare(f"s9 {tag}: test log-loss, Brier, calibration intercept/slope, AUC", got, want, 1e-4)


def main(path):
    data = json.loads(Path(path).read_text())
    print(f"Lab version {data['version']} in {data['browser']}\n{data['ua']}\n")
    check_core(data["core"])
    model = data["core"]["model"]
    for case in data["stations"]:
        e, sid = case["export"], case["id"]
        if sid == "s1": s1(e)
        elif sid == "s2": s2(e)
        elif sid == "s3": s3(e)
        elif sid == "s4": s4(e)
        elif sid == "s5": s5(e, model)
        elif sid == "s6": s6(e)
        elif sid == "s7": s7(e)
        elif sid == "s8": s8(e)
        elif sid == "s9": s9(e, case["values"]["type"])
    compare("no console errors and no network requests", len(data["errors"]) + len(data["requests"]), 0, 0)
    n_ok = sum(r["ok"] for r in RES)
    print(f"\n{n_ok} of {len(RES)} comparisons within tolerance")
    out = Path(path).with_name(Path(path).name.replace("export_", "check_"))
    out.write_text(json.dumps({"browser": data["browser"], "version": data["version"], "passed": n_ok, "total": len(RES), "results": RES}, indent=1))
    return 0 if n_ok == len(RES) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "verify/results/export_chromium.json"))
