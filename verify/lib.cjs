// Shared helpers for the browser checks. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const pw = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const LAB = pathToFileURL(path.join(ROOT, 'lab', 'post-deployment-ai-lab.html')).href;
const ENGINE = process.env.BR || 'chromium';
// Optional: CHANNEL=chrome or msedge drives the installed Google Chrome or Edge instead of Playwright's
// Chromium; DEVICE='iPhone 13' (any Playwright device name) emulates a phone or tablet.
const CHANNEL = process.env.CHANNEL || '';
const DEVICE = process.env.DEVICE || '';
const BROWSER = [ENGINE, CHANNEL, DEVICE.replace(/[^A-Za-z0-9]+/g, '-')].filter(Boolean).join('_').toLowerCase();

// Open the lab and record every console error, page error and network request.
async function open(query) {
  const browser = await pw[ENGINE].launch(CHANNEL ? { channel: CHANNEL } : {});
  const page = await browser.newPage(DEVICE ? { ...pw.devices[DEVICE] } : { viewport: { width: 1400, height: 1000 } });
  const log = { errors: [], requests: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => log.errors.push('page: ' + e.message));
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) log.requests.push(r.url()); });
  await page.goto(LAB + (query || '?lang=en&theme=light'));
  await page.waitForFunction(() => window.PDL && document.querySelector('#main h1'));
  return { browser, page, log };
}

// Settings that meet every success criterion of every station (station id -> list of [values, action, seed]).
const TARGETS = {
  s1: [[{ a: 0.4, delta: 0, tau: 0.9, month: 10, n: 600, monitor: true }], [{ a: 0.4, delta: 0, tau: 1.2, month: 10, n: 2000, monitor: true }]],
  s2: [[{ type: 'offset', s: 0, n: 100 }, 'power'], [{ type: 'offset', s: 0.5, n: 150 }, 'power'], [{ type: 'noise', s: 1, n: 200 }, 'power'], [{ type: 'prev', s: 1, n: 200 }, 'power'], [{ type: 'hidden', s: 1, n: 200 }, 'power']],
  s3: [[{ type: 'casemix', s: 0.3, n: 2000 }], [{ type: 'noise', s: 0.7, n: 2000 }], [{ type: 'subtype', s: 1, n: 2000 }]],
  s4: [[{ type: 'fp', m0: 9, T: 22, dPos: 1, dNeg: 12, n: 400 }], [{ type: 'fn', m0: 9, T: 10, dPos: 1, dNeg: 12, n: 400 }]],
  s5: [[{ pi: 0.02, n: 2000, correct: false }], [{ pi: 0.3, n: 2000, correct: true }], [{ pi: 0.5, n: 2000, correct: true }]],
  s6: [[{ f: 0.1, a: 0.55, n: 1000, k: 1 }], [{ f: 0.1, a: 0.55, n: 1000, k: 6 }]],
  s7: [[{ c: 0.8, e: 0.6, h: 0.05, N: 10000, retrain: false }], [{ c: 0.8, e: 0.6, h: 0, N: 10000, retrain: true }]],
  s8: [[{ p1: 0.07, d0: 150, nDay: 40, pA: 0.1, h: 2 }, 'mc'], [{ p1: 0.07, d0: 150, nDay: 40, pA: 0.08, h: 6 }, 'mc'], [{ p1: 0.07, d0: 150, nDay: 40, pA: 0.07, h: 4 }, 'mc']],
  s9: [[{ type: 'intercept', n: 1000 }], [{ type: 'slope', n: 500 }], [{ type: 'concept', n: 1000 }], [{ type: 'intercept', n: 100 }]],
  s10: [[{ q1: 'A', q2: 'B', q3: 'C', q4: 'D', q5: 'B', q6: 'C', q7: 'C', check: true }]]
};

module.exports = { open, TARGETS, BROWSER, ROOT, LAB };
