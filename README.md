# Post-Deployment AI Lab

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25796594.svg)](https://doi.org/10.5281/zenodo.25796594) [![checks](https://github.com/shakib-svg/post-deployment-ai-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/shakib-svg/post-deployment-ai-lab/actions/workflows/ci.yml)

**What happens to a medical AI model after it goes live, in ten interactive stations.**
Free, bilingual (English / French), one self-contained HTML file that runs offline in any modern browser.

**[Open the lab](https://shakib-svg.github.io/post-deployment-ai-lab/lab/post-deployment-ai-lab.html?lang=en)** · **[Ouvrir le labo (FR)](https://shakib-svg.github.io/post-deployment-ai-lab/lab/post-deployment-ai-lab.html?lang=fr)** · [Project page](https://shakib-svg.github.io/post-deployment-ai-lab/)

![Station 1: after a scanner change, sensitivity (orange) falls by about 15 points while the share of flagged studies (blue) stays the same](films/silent-failure_en.gif)

*Station 1: the new scanner lowers contrast. Sensitivity (orange) falls by about 15 points, yet the share of flagged studies (blue) barely moves.*

By **Shakib Youssef**, Eng. (Univ Brest, LaTIM, INSERM UMR 1101) with **Hussein Harb**, PhD (University of California, Davis).

## Why

Teaching on medical AI usually stops at the acceptance test. After deployment, models meet new scanners, new
patients and new clinical pathways, and the evidence about their performance arrives late and biased.
Post-market monitoring is now required for AI medical devices, but few people get to try it. This lab lets
students in medical physics, radiology, biomedical engineering and health data science experiment with it.

## In action

<table>
<tr>
<td width="33%"><img src="films/late-labels_en.gif" alt="Station 4: as months pass, the measured sensitivity, specificity and PPV catch up with the truth"></td>
<td width="33%"><img src="films/feedback-loop_en.gif" alt="Station 7: as more alerts are acted upon, the observed AUC falls although the model is unchanged"></td>
<td width="33%"><img src="films/cusum-threshold_en.gif" alt="Station 8: raising the CUSUM threshold removes false alarms but delays detection"></td>
</tr>
<tr>
<td><b>Labels that arrive late.</b> As the months pass, diagnoses are confirmed and what can be measured catches up with the truth.</td>
<td><b>A model that changes its own data.</b> The more alerts lead to treatment, the worse the unchanged model looks.</td>
<td><b>Fast but quiet alarms.</b> A higher CUSUM threshold removes false alarms, at the price of a later detection.</td>
</tr>
</table>

The animations are recorded from the lab itself with [`tools/record_films.cjs`](tools/record_films.cjs) and
[`tools/make_films.py`](tools/make_films.py); French versions are in [`films/`](films/).

## The ten stations

| # | Station | What the student explores |
|---|---------|---------------------------|
| 1 | A new scanner, and nobody notices | A silent failure: sensitivity falls while the flag rate is unchanged; an input monitor (KS test) |
| 2 | Detecting drift without labels | KS on the score and on each input, kernel MMD test, domain classifier; power and false alarms |
| 3 | Estimating accuracy before the labels arrive | Mean confidence, DOC and ATC under case-mix, noise, prevalence and concept change |
| 4 | Labels that arrive late | Follow-up delays, asymmetric confirmation, verification bias in the measured PPV |
| 5 | When the prevalence changes | Predictive values, calibration, EM estimate of the new prevalence, prior correction |
| 6 | A failure hidden in a subgroup | Hidden stratification, Wilson intervals, pooling months |
| 7 | A model that changes its own data | Performativity: effective alerts lower the observed AUC; holdouts; naive retraining |
| 8 | Alarms that are fast but not trigger-happy | Bernoulli CUSUM vs weekly p-chart: false alarms per year and detection delay |
| 9 | Recalibrate, revise or leave alone? | Intercept, slope and full updates chosen by a closed test, checked on a test set |
| 10 | Who decides when the model changes? | Change control plans, substantial modifications, deployer checks, vigilance |

Each station has three modes: **Learn** (task, live readouts, success criteria, bench notes with equations and
40 verified references, questions), **Find the error** (a plausible but wrong conclusion to diagnose) and a
timed **Exam**. Progress is stored only in the browser.

## Verification

Everything shown is either an exact formula or a simulation that is recomputed independently.
The scripts in [`verify/`](verify/) run the real page in three browser engines:

| Check | Chromium | Firefox | WebKit |
|-------|----------|---------|--------|
| Independent recomputation with SciPy / scikit-learn ([`check.py`](verify/check.py)) | 55 / 55 | 55 / 55 | 55 / 55 |
| Interface: 10 stations × EN/FR × 3 modes, every control at its limits ([`ui_test.cjs`](verify/ui_test.cjs)) | 0 problems | 0 problems | 0 problems |
| All 34 success criteria reachable | yes | yes | yes |
| Console errors / network requests | 0 / 0 | 0 / 0 | 0 / 0 |

The same checks pass in an installed Google Chrome 159 (`CHANNEL=chrome`), and the interface and layout tests
([`layout_test.cjs`](verify/layout_test.cjs): nothing wider than the screen) pass in emulations of an
iPhone SE, iPhone 13, iPad, Pixel 7, Galaxy S9+ and Galaxy Tab S4 (`DEVICE='iPhone SE'`). Emulation is not a
physical device. [`s8_tradeoff.cjs`](verify/s8_tradeoff.cjs) computes the false-alarm/delay trade-off of
station 8 over CUSUM thresholds: at the p-chart's false-alarm rate (0.23 per year) the CUSUM tuned for 7%
detects the rise in a median of 25 days, against 42.

The recomputation covers the shared model (exact metrics against `scipy.stats`), every statistical test
(KS, MMD, classifier two-sample test, binomial and χ² tails, Wilson intervals), ATC, verification-biased PPV,
the EM prevalence estimate (against a direct maximum-likelihood fit), AUC and logistic fits (against
scikit-learn), the closed-testing procedure, and the CUSUM false-alarm rate against a Markov-chain computation
of its run length. [`check_refs.py`](verify/check_refs.py) resolves every DOI with Crossref or DataCite and
compares the registered title and year with the citation (35 DOIs, 0 problems).

To repeat everything (Node 18+, Python 3.10+):

```bash
./run_all.sh
```

## Use it in a course

The lab needs nothing but a browser. A suggested 90-minute session is in
[`docs/TEACHING_GUIDE.md`](docs/TEACHING_GUIDE.md); the design and the model behind all stations are described
in [`docs/DESIGN.md`](docs/DESIGN.md). Direct links open a station, a language or a mode, for example
`lab/post-deployment-ai-lab.html?station=s7&lang=fr&mode=fault`.

## Build from source

The page is built from the files in [`src/`](src/) with `python3 tools/build.py` (no dependencies).
`python3 tools/build.py --check` fails if the committed page is out of date.

## Cite

See [`CITATION.cff`](CITATION.cff) or use:

> Youssef S, Harb H. *Post-Deployment AI Lab: an interactive bilingual laboratory on monitoring medical AI after
> deployment.* Version 1.0.3, 2026. Zenodo. https://doi.org/10.5281/zenodo.25796594

This DOI always points to the latest version.

## Licence

Code: [MIT License](LICENSE). Text, figures and teaching content: [CC BY 4.0](LICENSE-CONTENT.md).
You may reuse and adapt the lab, including in paid courses, as long as you credit the authors.
The embedded fonts (IBM Plex Serif and Mono, Atkinson Hyperlegible Next) are under the
[SIL Open Font License 1.1](LICENSE-FONTS.txt).

The visual design follows [AI Labs](https://github.com/harbhussein/ai-labs) by Hussein Harb, PhD, and is used
here with his permission.

**For teaching only.** The models are deliberately small and synthetic. This is not a medical device and
nothing here is legal or regulatory advice; check current regulations with your regulatory affairs team.

---

### En français

**Labo de l’IA après la mise en service** : dix stations interactives sur ce qui arrive à un modèle d’IA
médicale après son déploiement (défaillance silencieuse, détection de dérive sans étiquettes, étiquettes
tardives, changement de prévalence, sous-groupes, boucles de rétroaction, alarmes CUSUM, mise à jour du modèle,
gestion des changements). Gratuit, en anglais et en français, un seul fichier HTML qui fonctionne hors ligne.
Chaque chiffre est soit exact, soit recalculé de façon indépendante ; les tests passent dans Chromium, Firefox
et WebKit. Auteurs : **Shakib Youssef**, Ing. (Univ Brest, LaTIM, INSERM UMR 1101), avec Hussein Harb, PhD.
