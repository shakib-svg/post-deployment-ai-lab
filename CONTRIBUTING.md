# Contributing

Corrections and suggestions are welcome, especially from teachers who use the lab.

- **Found an error?** Open an issue with the station number, the language, the settings you used and what you
  expected. Errors in the science or in a reference are the most valuable reports.
- **Translations.** The lab is written in English and French. Every text is a pair `L('English', 'Français')`
  in `src/stations/sNN.js`; a new language would add a third field.
- **Code changes.** Edit the files in `src/`, then run `python3 tools/build.py` and `./run_all.sh`.
  Pull requests must keep every check passing and the page free of external resources.
- **New stations** should come with a statement of what is exact and what is simulated, at least one
  independent recomputation in `verify/check.py`, targeted settings in `verify/lib.cjs` that meet every success
  criterion, and peer-reviewed references with DOIs.

By contributing you agree that your code is released under the MIT License and your text under CC BY 4.0.
