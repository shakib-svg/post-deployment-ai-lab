# Design of the Post-Deployment AI Lab

## Aim and audience

The lab teaches what happens after a medical AI model passes its acceptance test: how its performance can
change, how that change can be detected with or without confirmed diagnoses, and what to do about it. It is
written for students and staff in medical physics, radiology, biomedical engineering and health data science.
No programming is needed.

## One shared model

All stations use the same deliberately small model, so that students learn one setting and every number can be
computed exactly.

- Each study has two measured features, *x₁* (contrast of the lesion) and *x₂* (irregularity of its shape).
- Healthy studies: *x* ~ N((0, 0), I). Diseased studies: *x* ~ N((1.5, 1.5), I). Prevalence at the acceptance
  site: π₀ = 10%.
- The deployed model is the exact Bayes posterior at the acceptance site:
  logit *p* = 1.5 *x₁* + 1.5 *x₂* − 2.25 + logit(0.10).
- A study is flagged when *p* ≥ 6.50%, the threshold that gives 90% sensitivity at the acceptance site.
  Reference values: sensitivity 90.0%, specificity 79.9%, flag rate 27.0%, PPV 33.3%, NPV 98.6%, AUC 0.933.

A hospital is described by a *condition*: a contrast gain *a*, an offset δ and extra noise τ on *x₁*
(the measurement chain), a gain on *x₂*, the prevalence π, and optionally a different mean for the diseased
class (a change of the disease itself). Because the score is linear in *x*, its distribution in each class stays
normal under every condition, so sensitivity, specificity, predictive values and AUC follow from the normal
distribution function. The mean predicted probability, needed for calibration, is a one-dimensional integral
computed by the trapezoid rule.

## Exact versus simulated

| Station | Exact | Simulated (seeded, reproducible) |
|---------|-------|----------------------------------|
| 1 | Sensitivity, specificity, flag rate before and after | Monthly samples, KS input monitor |
| 2 | — | Windows, KS / MMD / classifier tests, power runs |
| 3 | — | Source and target samples, AC / DOC / ATC |
| 4 | Reference metrics | Studies, confirmation delays, measured metrics |
| 5 | PPV, NPV, sensitivity, specificity at any prevalence | Unlabelled sample, EM estimate, ECE |
| 6 | True overall and subgroup sensitivity | Monthly counts, Wilson intervals |
| 7 | — | Alerts, actions, prevented events, holdout, retraining |
| 8 | p-chart limit | Daily cases, CUSUM and p-chart alarms, 1000-year runs |
| 9 | — | Update sample, four fitted models, 20 000-patient test set |
| 10 | Classification exercise | — |

Every simulation uses a seeded generator (mulberry32 with Box–Muller), so a given setting always shows the same
result, and a “new sample” button changes the seed.

## Methods implemented

Two-sample Kolmogorov–Smirnov test with Stephens’ correction of the asymptotic distribution; unbiased MMD²
with a Gaussian kernel (median heuristic) and a permutation test; a classifier two-sample test (ridge logistic
regression on quadratic features, held-out accuracy, exact binomial test); ATC, DOC and mean confidence;
Saerens’ EM estimate of a new prior; expected calibration error; Wilson score intervals; Bernoulli CUSUM and a
3-sigma p-chart; logistic regression by Newton–Raphson with step halving; likelihood-ratio closed testing of
model updates; calibration intercept and slope.

## Verification

`verify/check.py` recomputes the exported numbers with independent code: `scipy.stats` for distributions and
tests, scikit-learn for AUC and logistic fits, a direct maximum-likelihood fit for the EM prevalence, and a
Markov-chain run-length computation (Brook and Evans) for the CUSUM false-alarm rate. Tolerances are fixed in
the script. `verify/ui_test.cjs` drives every station, language, mode and control limit in three browser
engines, looks for errors, suspicious text and network requests, and confirms that every success criterion
can be met. `verify/check_refs.py` resolves every DOI.

## Limits

The model is two-dimensional and synthetic, chosen so that every effect can be computed and seen. Real image
models have thousands of features and drift is rarely a clean change of one parameter. The stations teach
mechanisms and methods; they do not show how often each problem occurs in practice. Station 10 simplifies the
regulatory framework and does not replace advice from a regulatory affairs team. The lab has not yet been
evaluated with students.
