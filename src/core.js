/* Post-Deployment AI Lab: numerical core.
   Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0 (see LICENSE).
   Pure functions only: no DOM, no network. Every station builds on these. */
(function (G) {
  'use strict';
  const C = {};

  /* ---------- random numbers (seeded, reproducible) ---------- */
  C.rng = function (seed) {
    let a = (seed >>> 0) || 1;
    const u = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    const n = () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let u1; do { u1 = u(); } while (u1 <= 1e-300);
      const u2 = u(), r = Math.sqrt(-2 * Math.log(u1));
      spare = r * Math.sin(2 * Math.PI * u2);
      return r * Math.cos(2 * Math.PI * u2);
    };
    return {
      u, n,
      bern: (p) => (u() < p ? 1 : 0),
      int: (k) => Math.floor(u() * k),
      shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; },
      lognormal: (mu, s) => Math.exp(mu + s * n()),
      binom(nn, p) { let k = 0; for (let i = 0; i < nn; i++) if (u() < p) k++; return k; }
    };
  };

  /* ---------- special functions ---------- */
  // Standard normal CDF, Hart (1968) double-precision algorithm as given by West (2005).
  C.Phi = function (x) {
    const z = Math.abs(x); let c;
    if (z > 37) c = 0;
    else {
      const e = Math.exp(-z * z / 2);
      if (z < 7.07106781186547) {
        let b = 3.52624965998911e-02 * z + 0.700383064443688;
        b = b * z + 6.37396220353165; b = b * z + 33.912866078383; b = b * z + 112.079291497871;
        b = b * z + 221.213596169931; b = b * z + 220.206867912376; c = e * b;
        b = 8.83883476483184e-02 * z + 1.75566716318264; b = b * z + 16.064177579207;
        b = b * z + 86.7807322029461; b = b * z + 296.564248779674; b = b * z + 637.333633378831;
        b = b * z + 793.826512519948; b = b * z + 440.413735824752; c = c / b;
      } else {
        let b = z + 0.65; b = z + 4 / b; b = z + 3 / b; b = z + 2 / b; b = z + 1 / b;
        c = e / b / 2.506628274631;
      }
    }
    return x > 0 ? 1 - c : c;
  };
  C.phi = (x) => Math.exp(-x * x / 2) / 2.5066282746310002;
  // Inverse normal CDF: Acklam's rational approximation, then one Halley step.
  C.PhiInv = function (p) {
    if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const pl = 0.02425; let q, r, x;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p <= 1 - pl) { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    else { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    const e = C.Phi(x) - p, u = e * 2.5066282746310002 * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  };
  C.sigmoid = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
  C.logit = (p) => Math.log(p / (1 - p));
  // log Gamma, Lanczos (g = 7, n = 9).
  C.lgamma = function (x) {
    const g = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - C.lgamma(1 - x);
    x -= 1; let s = g[0]; for (let i = 1; i < 9; i++) s += g[i] / (x + i);
    const t = x + 7.5; return 0.9189385332046727 + (x + 0.5) * Math.log(t) - t + Math.log(s);
  };
  // Regularised upper incomplete gamma Q(a, x) (Numerical Recipes: series or continued fraction).
  C.gammaQ = function (a, x) {
    if (x <= 0) return 1;
    const gl = C.lgamma(a);
    if (x < a + 1) {
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 0; n < 500; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-15) break; }
      return 1 - sum * Math.exp(-x + a * Math.log(x) - gl);
    }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (let i = 1; i < 500; i++) {
      const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-15) break;
    }
    return Math.exp(-x + a * Math.log(x) - gl) * h;
  };
  C.chi2sf = (x, df) => C.gammaQ(df / 2, x / 2);
  // P(X >= k) for X ~ Binomial(n, p), summed in log space.
  C.binomSF = function (k, n, p) {
    if (k <= 0) return 1; if (k > n) return 0;
    const lc = (j) => C.lgamma(n + 1) - C.lgamma(j + 1) - C.lgamma(n - j + 1) + j * Math.log(p) + (n - j) * Math.log(1 - p);
    let m = -Infinity; const t = [];
    for (let j = k; j <= n; j++) { const v = lc(j); t.push(v); if (v > m) m = v; }
    let s = 0; for (const v of t) s += Math.exp(v - m);
    return Math.min(1, Math.exp(m) * s);
  };
  // Gauss-Hermite nodes and weights (Numerical Recipes 'gauher'), for E[f(Z)], Z ~ N(0,1).
  C.gaussHermite = (function () {
    const cache = {};
    return function (n) {
      if (cache[n]) return cache[n];
      const x = new Array(n), w = new Array(n), m = (n + 1) >> 1, PIM4 = 0.7511255444649425;
      let z = 0;
      for (let i = 0; i < m; i++) {
        if (i === 0) z = Math.sqrt(2 * n + 1) - 1.85575 * Math.pow(2 * n + 1, -0.16667);
        else if (i === 1) z -= 1.14 * Math.pow(n, 0.426) / z;
        else if (i === 2) z = 1.86 * z - 0.86 * x[0];
        else if (i === 3) z = 1.91 * z - 0.91 * x[1];
        else z = 2 * z - x[i - 2];
        let pp = 0;
        for (let it = 0; it < 100; it++) {
          let p1 = PIM4, p2 = 0;
          for (let j = 0; j < n; j++) { const p3 = p2; p2 = p1; p1 = z * Math.sqrt(2 / (j + 1)) * p2 - Math.sqrt(j / (j + 1)) * p3; }
          pp = Math.sqrt(2 * n) * p2; const z1 = z; z = z1 - p1 / pp; if (Math.abs(z - z1) < 1e-14) break;
        }
        x[i] = z; x[n - 1 - i] = -z; w[i] = 2 / (pp * pp); w[n - 1 - i] = w[i];
      }
      // convert from weight exp(-t^2) to the standard normal: E f(Z) = sum w_i f(sqrt2 t_i) / sqrt(pi)
      const out = { x: x.map((t) => Math.SQRT2 * t), w: w.map((v) => v / Math.sqrt(Math.PI)) };
      cache[n] = out; return out;
    };
  })();
  // E[sigmoid(m + s Z)], Z ~ N(0,1)
  // E[sigmoid(m + s Z)], Z ~ N(0,1). The trapezoid rule on [-12, 12] converges geometrically for this smooth,
  // fast-decaying integrand; Gauss-Hermite with 48 nodes was only accurate to about 1e-8 for wide scores.
  C.logisticNormalMean = function (m, s) {
    const h = 0.02, K = 600, c = 1 / Math.sqrt(2 * Math.PI); let e = 0;
    for (let k = -K; k <= K; k++) { const z = k * h; e += Math.exp(-z * z / 2) * C.sigmoid(m + s * z); }
    return e * h * c;
  };

  /* ---------- descriptive statistics ---------- */
  C.mean = (a) => { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : NaN; };
  C.sd = (a) => { const m = C.mean(a); let s = 0; for (const v of a) s += (v - m) * (v - m); return Math.sqrt(s / (a.length - 1)); };
  C.quantile = (a, q) => { const s = Float64Array.from(a).sort(); const h = (s.length - 1) * q, lo = Math.floor(h); return s[lo] + (h - lo) * ((s[Math.min(lo + 1, s.length - 1)]) - s[lo]); };
  C.median = (a) => C.quantile(a, 0.5);

  /* ---------- two-sample tests ---------- */
  // Kolmogorov distribution survival function Q(lambda) = 2 sum (-1)^(k-1) exp(-2 k^2 lambda^2)
  C.kolmogorovQ = function (lam) {
    if (lam < 0.2) return 1;
    let s = 0;
    for (let k = 1; k <= 200; k++) { const t = 2 * (k % 2 ? 1 : -1) * Math.exp(-2 * k * k * lam * lam); s += t; if (Math.abs(t) < 1e-16) break; }
    return Math.min(1, Math.max(0, s));
  };
  // Two-sample KS: statistic D and asymptotic p-value with Stephens' (1970) small-sample correction.
  C.ks2 = function (a, b) {
    const x = Float64Array.from(a).sort(), y = Float64Array.from(b).sort();
    const n = x.length, m = y.length; let i = 0, j = 0, d = 0;
    while (i < n && j < m) {
      const v = Math.min(x[i], y[j]);
      while (i < n && x[i] <= v) i++;
      while (j < m && y[j] <= v) j++;
      const diff = Math.abs(i / n - j / m); if (diff > d) d = diff;
    }
    const en = Math.sqrt(n * m / (n + m));
    return { D: d, p: C.kolmogorovQ((en + 0.12 + 0.11 / en) * d), lambda: (en + 0.12 + 0.11 / en) * d };
  };
  // Area under the ROC curve (Mann-Whitney U with mid-ranks for ties).
  C.auc = function (score, y) {
    const n = score.length, idx = Array.from({ length: n }, (_, i) => i).sort((p, q) => score[p] - score[q]);
    const rank = new Float64Array(n);
    for (let i = 0; i < n;) { let j = i; while (j + 1 < n && score[idx[j + 1]] === score[idx[i]]) j++; const r = (i + j) / 2 + 1; for (let k = i; k <= j; k++) rank[idx[k]] = r; i = j + 1; }
    let n1 = 0, sr = 0; for (let i = 0; i < n; i++) if (y[i]) { n1++; sr += rank[i]; }
    const n0 = n - n1; if (!n1 || !n0) return NaN;
    return (sr - n1 * (n1 + 1) / 2) / (n1 * n0);
  };
  // Wilson score interval for a proportion.
  C.wilson = function (k, n, z) {
    z = z || 1.959963984540054; if (!n) return [0, 1];
    const p = k / n, z2 = z * z, den = 1 + z2 / n, c = (p + z2 / (2 * n)) / den;
    const h = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / den;
    return [Math.max(0, c - h), Math.min(1, c + h)];
  };
  // Squared distances, Gaussian-kernel MMD^2 (unbiased) and permutation test.
  C.mmdTest = function (X, Y, nPerm, rng) {
    const P = X.concat(Y), N = P.length, m = X.length, d = P[0].length;
    const D2 = new Float64Array(N * N); const dl = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { let s = 0; for (let k = 0; k < d; k++) { const t = P[i][k] - P[j][k]; s += t * t; } D2[i * N + j] = s; D2[j * N + i] = s; dl.push(s); }
    const sigma2 = C.median(dl.map(Math.sqrt)) ** 2;   // median heuristic on the pooled sample
    const K = new Float64Array(N * N); for (let i = 0; i < N * N; i++) K[i] = Math.exp(-D2[i] / (2 * sigma2));
    let S = 0; for (let i = 0; i < N * N; i++) S += K[i];          // includes the diagonal (k = 1)
    const n = N - m, ix = new Int32Array(m), iy = new Int32Array(n);
    const stat = (lab) => {
      let a = 0, b = 0; for (let i = 0; i < N; i++) { if (lab[i]) ix[a++] = i; else iy[b++] = i; }
      let sxx = 0, syy = 0;
      for (let p = 0; p < m; p++) { const r = ix[p] * N; for (let q = 0; q < m; q++) sxx += K[r + ix[q]]; }
      for (let p = 0; p < n; p++) { const r = iy[p] * N; for (let q = 0; q < n; q++) syy += K[r + iy[q]]; }
      const sxy = (S - sxx - syy) / 2;
      return (sxx - m) / (m * (m - 1)) + (syy - n) / (n * (n - 1)) - 2 * sxy / (m * n);
    };
    const lab = new Uint8Array(N); for (let i = 0; i < m; i++) lab[i] = 1;
    const obs = stat(lab); let ge = 0; const perm = Array.from(lab);
    for (let r = 0; r < nPerm; r++) { rng.shuffle(perm); if (stat(perm) >= obs - 1e-12) ge++; }
    return { mmd2: obs, sigma: Math.sqrt(sigma2), p: (1 + ge) / (1 + nPerm) };
  };

  /* ---------- linear algebra and logistic regression ---------- */
  C.solve = function (A, b) { // Gaussian elimination with partial pivoting (small systems)
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      const t = M[c]; M[c] = M[p]; M[p] = t; if (Math.abs(M[c][c]) < 1e-300) return null;
      for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
    return x;
  };
  /* Logistic regression by Newton-Raphson (IRLS).
     X: rows of covariates (no intercept column), y: 0/1, opts.offset: fixed term per row,
     opts.lambda: ridge penalty on the slopes (not the intercept), opts.intercept (default true).
     Minimises  -loglik + lambda/2 * |slopes|^2. */
  C.fitLogistic = function (X, y, opts) {
    opts = opts || {}; const n = y.length, k = X.length ? X[0].length : 0;
    const icp = opts.intercept !== false, p = k + (icp ? 1 : 0), lam = opts.lambda || 0, off = opts.offset;
    let beta = new Array(p).fill(0); let ll = -Infinity, it = 0;
    const row = (i) => (icp ? [1].concat(X[i]) : X[i]);
    for (it = 0; it < 100; it++) {
      const H = Array.from({ length: p }, () => new Array(p).fill(0)), g = new Array(p).fill(0); let L = 0;
      for (let i = 0; i < n; i++) {
        const r = row(i); let eta = off ? off[i] : 0; for (let j = 0; j < p; j++) eta += beta[j] * r[j];
        const mu = C.sigmoid(eta), wv = Math.max(mu * (1 - mu), 1e-12);
        L += y[i] ? -Math.log1p(Math.exp(-eta)) : -Math.log1p(Math.exp(eta));
        if (!isFinite(L)) L = y[i] ? eta : -eta; // guard (never reached for moderate eta)
        for (let j = 0; j < p; j++) { g[j] += (y[i] - mu) * r[j]; for (let l = j; l < p; l++) H[j][l] += wv * r[j] * r[l]; }
      }
      for (let j = icp ? 1 : 0; j < p; j++) { g[j] -= lam * beta[j]; H[j][j] += lam; L -= lam / 2 * beta[j] * beta[j]; }
      for (let j = 0; j < p; j++) for (let l = 0; l < j; l++) H[j][l] = H[l][j];
      const step = C.solve(H, g); if (!step) break;
      let t = 1, nb;
      for (let h = 0; h < 30; h++) { nb = beta.map((b, j) => b + t * step[j]); if (C.logLik(X, y, nb, icp, off, lam) >= L - 1e-12) break; t /= 2; }
      beta = nb; const nl = C.logLik(X, y, beta, icp, off, lam);
      if (Math.abs(nl - ll) < 1e-11 * (1 + Math.abs(nl))) { ll = nl; break; } ll = nl;
    }
    return { beta, logLik: C.logLik(X, y, beta, icp, off, 0), iterations: it + 1 };
  };
  C.logLik = function (X, y, beta, icp, off, lam) {
    let L = 0;
    for (let i = 0; i < y.length; i++) {
      let eta = off ? off[i] : 0; const r = icp ? [1].concat(X[i] || []) : X[i];
      for (let j = 0; j < beta.length; j++) eta += beta[j] * r[j];
      L += y[i] ? -Math.log1p(Math.exp(-eta)) : -Math.log1p(Math.exp(eta));
    }
    if (lam) for (let j = icp ? 1 : 0; j < beta.length; j++) L -= lam / 2 * beta[j] * beta[j];
    return L;
  };

  /* ---------- the deployed model shared by the stations ----------
     Two image features measured at the acceptance site (standardised):
     x | y=0 ~ N((0,0), I),  x | y=1 ~ N((1.5,1.5), I),  prevalence 10 %.
     The deployed model is the exact posterior for that population, so it is perfectly
     calibrated there. A case is flagged when its predicted probability reaches the
     threshold chosen at the acceptance test for 90 % sensitivity. */
  const M = { mu1: [1.5, 1.5], pi0: 0.10, w: [1.5, 1.5] };
  M.b = -(M.mu1[0] * M.mu1[0] + M.mu1[1] * M.mu1[1]) / 2 + C.logit(M.pi0);
  M.sdScore = Math.sqrt(M.w[0] * M.w[0] + M.w[1] * M.w[1]);
  M.sTarget = 0.90;
  M.sThr = (M.w[0] * M.mu1[0] + M.w[1] * M.mu1[1]) - C.PhiInv(M.sTarget) * M.sdScore; // on w.x
  M.lpThr = M.sThr + M.b;
  M.pThr = C.sigmoid(M.lpThr);
  M.lp = (x1, x2) => M.w[0] * x1 + M.w[1] * x2 + M.b;
  C.MODEL = M;

  /* A "condition" describes the population and the measurement chain at a hospital:
     a: gain of feature 1 (image contrast), delta: offset of feature 1, tau: extra noise SD on feature 1,
     g2: gain of feature 2, pi: prevalence, m1: class-1 mean override (concept shift).
     All metrics below are exact for the binormal model. */
  C.cond = (o) => Object.assign({ a: 1, delta: 0, tau: 0, g2: 1, pi: M.pi0, m1: null }, o || {});
  C.scoreDist = function (c, y) { // distribution of the linear predictor lp given class y
    const mu = y ? (c.m1 || M.mu1) : [0, 0];
    const mean = M.w[0] * (c.a * mu[0] + c.delta) + M.w[1] * (c.g2 * mu[1]) + M.b;
    const v = M.w[0] * M.w[0] * (c.a * c.a + c.tau * c.tau) + M.w[1] * M.w[1] * c.g2 * c.g2;
    return { mean, sd: Math.sqrt(v) };
  };
  C.metrics = function (c, lpThr) {
    const t = lpThr === undefined ? M.lpThr : lpThr;
    const d1 = C.scoreDist(c, 1), d0 = C.scoreDist(c, 0);
    const sens = 1 - C.Phi((t - d1.mean) / d1.sd), spec = C.Phi((t - d0.mean) / d0.sd);
    const flag = c.pi * sens + (1 - c.pi) * (1 - spec);
    const ppv = c.pi * sens / flag, npv = (1 - c.pi) * spec / (1 - flag);
    const auc = C.Phi((d1.mean - d0.mean) / Math.sqrt(d1.sd * d1.sd + d0.sd * d0.sd));
    const meanP = c.pi * C.logisticNormalMean(d1.mean, d1.sd) + (1 - c.pi) * C.logisticNormalMean(d0.mean, d0.sd);
    return { sens, spec, flag, ppv, npv, auc, meanP, prev: c.pi };
  };
  C.REF = C.metrics(C.cond());
  // Draw n cases under condition c. Returns column arrays.
  C.sample = function (rng, n, c, opt) {
    const mu1 = c.m1 || M.mu1, out = { x1: new Float64Array(n), x2: new Float64Array(n), y: new Uint8Array(n), lp: new Float64Array(n), p: new Float64Array(n), flag: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const y = rng.u() < c.pi ? 1 : 0;
      const t1 = (y ? mu1[0] : 0) + rng.n(), t2 = (y ? mu1[1] : 0) + rng.n();
      const x1 = c.a * t1 + c.delta + c.tau * rng.n(), x2 = c.g2 * t2;
      const lp = M.lp(x1, x2);
      out.x1[i] = x1; out.x2[i] = x2; out.y[i] = y; out.lp[i] = lp; out.p[i] = C.sigmoid(lp); out.flag[i] = lp >= M.lpThr ? 1 : 0;
    }
    return out;
  };
  C.counts = function (s, idx) { // confusion counts over all cases or an index list
    let tp = 0, fn = 0, fp = 0, tn = 0; const n = idx ? idx.length : s.y.length;
    for (let k = 0; k < n; k++) { const i = idx ? idx[k] : k; if (s.y[i]) { if (s.flag[i]) tp++; else fn++; } else { if (s.flag[i]) fp++; else tn++; } }
    return { tp, fn, fp, tn, n, sens: tp / (tp + fn), spec: tn / (tn + fp), flag: (tp + fp) / n, ppv: tp / (tp + fp) };
  };

  G.PDLCore = C;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : this);
