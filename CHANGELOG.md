# Changelog

## 1.1.1 — 30 December 2026

- Licence changed to CC BY-NC 4.0 for the whole lab (code and content). Earlier versions keep their
  MIT and CC BY 4.0 licences.
- The home page no longer links to the source code and the DOI.

## 1.1.0 — 30 December 2026

- New look: IBM Plex Serif and Mono, a top strip
  with the station, lane and number of stations passed, a dark stage for the plots in both themes, criteria
  with green dots, the quiz in the notes column, and Previous / Next buttons. The fonts are embedded, so the
  page still works offline. No number, text or behaviour of the stations changes.
- New home page, with films of stations 1, 4 and 8.
- Animated GIFs in the README, recorded from the lab with `tools/record_films.cjs` and `tools/make_films.py`.
- The version comment at the top of the built page now matches the lab version.

## 1.0.3 — 30 December 2026

- Station 4: the notes, sliders and questions now state that the confirmation delay depends on the patient's
  true status, not on the AI output (cancer confirmed by pathology, absence of cancer only by follow-up), and
  that cancers missed by both reader and AI are not modelled. No number changes.
- Station 6: the slider and notes now say that the subgroup gain applies to both features. No number changes.
- New scripts: `verify/s8_tradeoff.cjs` (false alarms against detection delay over CUSUM thresholds) and
  `verify/layout_test.cjs` (no content wider than the screen on phones and tablets). The browser checks can
  now drive an installed Chrome (`CHANNEL=chrome`) and emulate devices (`DEVICE='iPhone 13'`).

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
