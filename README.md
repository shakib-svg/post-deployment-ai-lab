# Post-Deployment AI Lab

A free interactive lab on what happens to a medical AI model after it goes live, in English and French. It runs in the browser, with nothing to install.

By Shakib Youssef, Eng. and Hussein Harb, PhD

![The Post-Deployment AI Lab: after a scanner change, sensitivity falls while the share of flagged studies stays the same](films/silent-failure_en.gif)

## What is inside

10 stations:

- **When the world changes**: a new scanner that nobody notices, drift detection without labels, and estimating accuracy before the diagnoses arrive
- **Measuring with confirmed diagnoses**: labels that arrive late, a change in prevalence, and a failure hidden in a subgroup
- **Acting on what you find**: a model that changes its own data, CUSUM alarms, recalibrating or revising the model, and who decides when it changes

Each station has a task, live readouts, success criteria, bench notes with the theory and the sources, and a quiz. There is also a find-the-error mode and an exam mode, and your progress stays in your browser.

## Use it offline

Download `lab/post-deployment-ai-lab.html` and open it in a browser. The whole lab is in that one file.

## Files

- `index.html`: the home page, with its films in `films/`
- `lab/post-deployment-ai-lab.html`: the lab
- `src/`: the source of the lab, built into one file by `tools/build.py`
- `verify/`: the scripts that recompute the lab's numbers and test it in Chromium, Firefox and WebKit

## For education only

Do not use this lab for clinical decisions, or to judge, buy or validate a medical AI product. All data are simulated, and the models are small and simplified. Regulations change, so read the current text, and nothing here is legal or regulatory advice.

## Licence

The lab is under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): free to share and adapt for non-commercial teaching, with credit.

The embedded fonts (IBM Plex and Atkinson Hyperlegible Next) keep their own licence, the [SIL Open Font License](LICENSE-FONTS.txt).
