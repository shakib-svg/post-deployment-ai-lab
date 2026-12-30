// Layout check on phones and tablets: every station, both languages, no horizontal scrolling of the page and
// no element wider than the screen. Usage: DEVICE='iPhone 13' BR=webkit node verify/layout_test.cjs
// Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
'use strict';
const fs = require('fs');
const path = require('path');
const { open, BROWSER, ROOT } = require('./lib.cjs');

(async () => {
  const { browser, page, log } = await open('?lang=en&theme=light');
  const ids = await page.evaluate(() => PDL.list());
  const problems = [];
  const shots = path.join(ROOT, 'verify', 'results', 'layout_' + BROWSER);
  fs.mkdirSync(shots, { recursive: true });
  for (const lang of ['en', 'fr']) {
    for (const id of ids) {
      await page.evaluate(([id, lang]) => { PDL.lang(lang); PDL.go(id); window.scrollTo(0, 0); }, [id, lang]);
      await page.waitForTimeout(150);
      const shown = await page.evaluate(() => document.querySelector('#main h1').textContent);
      if (!shown) problems.push(`${id} ${lang}: no title`);
      const r = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const wide = [...document.querySelectorAll('body *')].filter((e) => {
          const b = e.getBoundingClientRect();
          if (!b.width || getComputedStyle(e).position === 'fixed') return false;
          let p = e.parentElement; // content inside a scrollable box (for example a wide table) is allowed
          while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return false; p = p.parentElement; }
          return b.right > W + 1 || b.left < -1;
        }).slice(0, 3).map((e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''));
        return { page: document.documentElement.scrollWidth - W, wide };
      });
      if (r.page > 1 || r.wide.length) problems.push(`${id} ${lang}: page wider by ${r.page}px; ${r.wide.join(', ')}`);
      if (lang === 'fr' && ['s1', 's8', 's10'].includes(id)) await page.screenshot({ path: path.join(shots, `${id}_${lang}.png`), fullPage: false });
    }
  }
  problems.push(...log.errors, ...log.requests.map((u) => 'network: ' + u));
  console.log(`${BROWSER}: ${ids.length * 2} screens, ${problems.length} layout problems` + (problems.length ? '\n  ' + problems.slice(0, 12).join('\n  ') : ''));
  await browser.close();
  process.exit(problems.length ? 1 : 0);
})();
