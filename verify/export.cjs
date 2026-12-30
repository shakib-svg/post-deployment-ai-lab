// Export the numbers shown by the running lab, for an independent recomputation by check.py.
// Usage: BR=chromium|firefox|webkit node verify/export.cjs   Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
'use strict';
const fs = require('fs');
const path = require('path');
const { open, BROWSER, ROOT } = require('./lib.cjs');

// Fixed settings for each recomputation (the seed is the station's default unless given).
const CASES = [
  ['s1', { a: 0.4, delta: 0, tau: 1.2, month: 10, n: 2000, monitor: true }],
  ['s2', { type: 'noise', s: 1, n: 200 }, 'power'],
  ['s3', { type: 'noise', s: 0.7, n: 2000 }],
  ['s4', { type: 'fp', m0: 9, T: 22, dPos: 1, dNeg: 12, n: 400 }],
  ['s5', { pi: 0.3, n: 2000, correct: true }],
  ['s6', { f: 0.1, a: 0.55, n: 1000, k: 6 }],
  ['s7', { c: 0.8, e: 0.6, h: 0.1, N: 10000, retrain: true }],
  ['s8', { p1: 0.07, d0: 150, nDay: 40, pA: 0.08, h: 5 }, 'mc'],
  ['s9', { type: 'slope', n: 500 }],
  ['s9', { type: 'concept', n: 1000 }]
];

(async () => {
  const { browser, page, log } = await open();
  const out = { browser: BROWSER, version: await page.evaluate(() => PDL.version()), ua: await page.evaluate(() => navigator.userAgent), stations: [] };
  out.core = await page.evaluate(() => {
    const C = PDLCore, xs = []; for (let x = -8; x <= 8; x += 0.25) xs.push(x);
    const ps = [1e-10, 1e-6, 0.001, 0.01, 0.025, 0.1, 0.3, 0.5, 0.7, 0.9, 0.975, 0.99, 0.999, 1 - 1e-6];
    const conds = [{}, { a: 0.4, tau: 0.9 }, { delta: 0.8 }, { pi: 0.3 }, { a: 0.55, g2: 0.55 }, { a: 1.3, delta: -0.5, tau: 0.4, pi: 0.05 }];
    return {
      model: C.MODEL, ref: C.REF,
      Phi: xs.map((x) => [x, C.Phi(x)]), PhiInv: ps.map((p) => [p, C.PhiInv(p)]),
      chi2sf: [[0.5, 1], [3.84, 1], [7.81, 3], [20, 2], [1e-3, 3], [50, 1]].map(([x, d]) => [x, d, C.chi2sf(x, d)]),
      binomSF: [[60, 100, 0.5], [3, 10, 0.2], [150, 200, 0.5], [0, 20, 0.3]].map(([k, n, p]) => [k, n, p, C.binomSF(k, n, p)]),
      wilson: [[9, 10], [0, 12], [55, 120], [400, 401]].map(([k, n]) => [k, n].concat(C.wilson(k, n))),
      metrics: conds.map((o) => ({ cond: C.cond(o), m: C.metrics(C.cond(o)) }))
    };
  });
  for (const [id, values, action] of CASES) {
    const e = await page.evaluate(([i, v, a]) => { PDL.reset(i); PDL.set(i, v); if (a) PDL.run(i, a); return PDL.export(i); }, [id, values, action]);
    out.stations.push({ id, values, export: e });
  }
  out.errors = log.errors; out.requests = log.requests;
  const dir = path.join(ROOT, 'verify', 'results'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `export_${BROWSER}.json`), JSON.stringify(out));
  console.log(`${BROWSER}: exported ${out.stations.length} cases (${log.errors.length} errors, ${log.requests.length} network requests)`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(2); });
