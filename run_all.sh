#!/usr/bin/env bash
# Repeat every check of the Post-Deployment AI Lab in Chromium, Firefox and WebKit.
# Needs Node 18+ and Python 3.10+. Set SKIP_REFS=1 to skip the DOI check (it needs network access).
set -euo pipefail
cd "$(dirname "$0")"

python3 tools/build.py --check
[ -d node_modules/playwright ] || npm install --no-audit --no-fund
npx playwright install chromium firefox webkit >/dev/null
if [ ! -x .venv/bin/python ]; then python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt; fi

status=0
for br in chromium firefox webkit; do
  BR=$br node verify/ui_test.cjs || status=1
  BR=$br node verify/export.cjs || status=1
  .venv/bin/python verify/check.py "verify/results/export_$br.json" | tail -1 || status=1
done
DEVICE="iPhone SE" BR=webkit node verify/layout_test.cjs || status=1
DEVICE="Pixel 7" BR=chromium node verify/layout_test.cjs || status=1
node verify/s8_tradeoff.cjs || status=1
if [ "${SKIP_REFS:-0}" != 1 ]; then .venv/bin/python verify/check_refs.py | tail -1 || status=1; fi
exit $status
