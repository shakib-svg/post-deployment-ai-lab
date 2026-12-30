# Changelog

## 1.0.2 — 30 December 2026

- French text: corrected the numbers in the find-the-error cases of stations 3 and 7 so that they match the
  English version and the lab (90% of diseased cases in the new subtype, accuracy down about 4 points, ATC
  about 96%; observed AUC down about 8 points).
- Verification results regenerated for 1.0.2 in Chromium, Firefox and WebKit.

## 1.0.1 — 30 December 2026

- Archive metadata for Zenodo (`.zenodo.json`), so that each release receives a DOI. No change to the
  content or behaviour of the lab.

## 1.0.0 — 30 December 2026

First public release.

- Ten stations in English and French, each with a task, live readouts, success criteria, bench notes with
  equations and references, questions, and a find-the-error case; a timed exam across the lab.
- One self-contained HTML file (about 240 kB), no external resources or network requests.
- Verification: 55 independent recomputations with SciPy and scikit-learn, an interface test of every
  station, language and mode, and reachability of all 34 success criteria, in Chromium, Firefox and WebKit;
  all 35 DOIs checked against Crossref or DataCite.
