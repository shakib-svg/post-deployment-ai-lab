// Station 8: false alarms per year and median detection delay of the CUSUM for a grid of thresholds h,
// against the weekly p-chart, using the laboratory's own simulation (1000 years per point).
// Usage: node verify/s8_tradeoff.cjs   (writes verify/results/s8_tradeoff.json)
// Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
'use strict';
const fs = require('fs');
const path = require('path');
const { open, ROOT } = require('./lib.cjs');

(async () => {
  const { browser, page, log } = await open('?lang=en&theme=light');
  const rows = await page.evaluate(() => {
    const d = LAB.stations.find((s) => s.id === 's8'); const out = [];
    for (const pA of [0.07, 0.1]) for (let i = 0; i <= 36; i++) {
      const h = 1 + 0.25 * i;
      PDL.set('s8', { p1: 0.07, nDay: 40, d0: 150, pA, h }); PDL.run('s8', 'mc');
      const m = d.ctx.extra.mc; out.push({ pA, h, faCusum: m.faC, delayCusum: m.delC, faPchart: m.faP, delayPchart: m.delP });
    }
    return out;
  });
  const p = rows[0];
  const match = rows.filter((r) => r.pA === 0.07 && r.faCusum <= p.faPchart + 0.02).sort((a, b) => a.h - b.h)[0];
  fs.writeFileSync(path.join(ROOT, 'verify', 'results', 's8_tradeoff.json'), JSON.stringify({ rows, pchart: { fa: p.faPchart, delay: p.delayPchart }, matched: match }, null, 1));
  console.log(`p-chart: ${p.faPchart.toFixed(2)} false alarms/year, median delay ${p.delayPchart} d; CUSUM (tuned 7%) at h=${match.h}: ${match.faCusum.toFixed(2)}/year, ${match.delayCusum} d; ${log.errors.length} errors`);
  await browser.close();
})();
