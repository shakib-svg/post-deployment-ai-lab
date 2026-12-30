#!/usr/bin/env node
// Record short animations of three stations for the README (GIF) and the home page (WebM + poster).
// Usage: node tools/record_films.cjs   (needs Playwright; writes JPEG frames to films/frames/<clip>/)
// Then: python3 tools/make_films.py
const path = require('path'), fs = require('fs'), pw = require('playwright');
const ROOT = path.resolve(__dirname, '..'), LAB = 'file://' + path.join(ROOT, 'lab', 'post-deployment-ai-lab.html');
const lerp = (a, b, t) => a + (b - a) * t;
const CLIPS = {
  // A scanner change: sensitivity (truth) falls while the flag rate stays flat; then the input monitor is switched on.
  'silent-failure': { st: 's1', start: { truth: true, monitor: false, a: 1, tau: 0, delta: 0 }, steps: [
    { n: 28, from: { a: 1, tau: 0 }, to: { a: 0.4, tau: 0.9 } }, { n: 10 }, { n: 1, set: { monitor: true } }, { n: 14 }] },
  // Labels arrive late: as 'today' moves on, the measured values catch up with the truth.
  'late-labels': { st: 's4', start: { type: 'fp', m0: 9, T: 10 }, steps: [
    { n: 14, from: { T: 10 }, to: { T: 24 } }, { n: 16 }] },
  // Effective alerts make the model look worse although nothing in it changed.
  'feedback-loop': { st: 's7', start: { c: 0, e: 0.6, h: 0, retrain: false }, steps: [
    { n: 28, from: { c: 0 }, to: { c: 1 } }, { n: 10 }, { n: 1, set: { h: 0.1 } }, { n: 14 }] },
  // Raising the CUSUM threshold trades false alarms for detection delay.
  'cusum-threshold': { st: 's8', start: { p1: 0.07, pA: 0.07, h: 1, nDay: 40, d0: 150 }, steps: [
    { n: 30, from: { h: 1 }, to: { h: 7 } }, { n: 16 }] }
};
(async () => {
  const b = await pw.chromium.launch();
  const page = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  for (const lang of ['en', 'fr']) for (const [name, clip] of Object.entries(CLIPS)) {
    await page.goto(`${LAB}?theme=dark&lang=${lang}&station=${clip.st}`); await page.evaluate(() => document.fonts.ready);
    const dir = path.join(ROOT, 'films', 'frames', `${name}_${lang}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    await page.evaluate(([id, v]) => PDL.set(id, v), [clip.st, clip.start]); await page.waitForTimeout(250);
    let k = 0; const shot = async () => { await page.waitForTimeout(70); await page.screenshot({ path: path.join(dir, String(k++).padStart(3, '0') + '.jpg'), type: 'jpeg', quality: 90 }); };
    await shot(); await shot(); await shot(); await shot();
    for (const s of clip.steps) {
      if (s.set) await page.evaluate(([id, v]) => PDL.set(id, v), [clip.st, s.set]);
      for (let i = 1; i <= s.n; i++) {
        if (s.from) { const v = {}; for (const key in s.from) v[key] = +lerp(s.from[key], s.to[key], i / s.n).toFixed(3); await page.evaluate(([id, v]) => PDL.set(id, v), [clip.st, v]); }
        await shot();
      }
    }
    console.log(`${name}_${lang}: ${k} frames`);
  }
  await b.close();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
})();
