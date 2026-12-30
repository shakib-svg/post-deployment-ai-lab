// Interface test: every station, both languages, all modes, every control at its limits.
// Usage: BR=chromium|firefox|webkit node verify/ui_test.cjs   Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0.
'use strict';
const fs = require('fs');
const path = require('path');
const { open, TARGETS, BROWSER, ROOT } = require('./lib.cjs');

const BAD = /\bNaN\b|undefined|Infinity|\[object |null\b/;

(async () => {
  const t0 = Date.now(), { browser, page, log } = await open();
  const problems = [], note = (where, what) => problems.push(`${where}: ${what}`);
  const ids = await page.evaluate(() => PDL.list());
  const text = () => page.evaluate(() => document.querySelector('#main').innerText + '\n' + document.querySelector('#notes').innerText);
  const scan = async (where) => { const t = await text(); const m = t.match(BAD); if (m) note(where, `suspicious text “${m[0]}” near “${t.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ')}”`); };
  let checks = 0;

  for (const lang of ['en', 'fr']) {
    await page.evaluate((l) => { PDL.mode('learn'); PDL.lang(l); }, lang);
    for (const id of ids) {
      await page.evaluate((i) => { PDL.go(i); PDL.reset(i); }, id);
      await scan(`${id}/${lang}/default`); checks++;
      const ctls = await page.evaluate((i) => PDL.controls(i), id);
      for (const c of ctls) {
        const tries = c.type === 'range' ? [c.min, c.max] : c.type === 'toggle' ? [true, false] : c.type === 'select' ? c.options : [];
        for (const x of tries) { await page.evaluate(([i, k, v]) => PDL.set(i, { [k]: v }), [id, c.id, x]); await scan(`${id}/${lang}/${c.id}=${x}`); checks++; }
        if (c.type === 'button' && lang === 'en') { await page.evaluate(([i, a]) => PDL.run(i, a), [id, c.action]); await scan(`${id}/${lang}/button:${c.action}`); checks++; }
      }
      await page.evaluate((i) => PDL.reset(i), id);
      // Quiz: click every option of every question.
      const nq = await page.locator('.quiz fieldset').count();
      for (let q = 0; q < nq; q++) { const opts = page.locator('.quiz fieldset').nth(q).locator('.opt'); const k = await opts.count(); for (let o = 0; o < k; o++) await opts.nth(o).click(); }
      await scan(`${id}/${lang}/quiz`); checks++;
    }
    // Find-the-error mode: every fault, every option.
    await page.evaluate(() => PDL.mode('fault'));
    for (const id of ids) {
      await page.evaluate((i) => PDL.go(i), id);
      const nf = await page.evaluate((i) => PDL.faults(i), id);
      for (let f = 0; f < nf; f++) {
        const opts = page.locator('.fault .opt'), k = await opts.count();
        if (!k) note(`${id}/${lang}/fault${f}`, 'no options shown');
        for (let o = 0; o < k; o++) await opts.nth(o).click();
        await scan(`${id}/${lang}/fault${f}`); checks++;
        if (nf > 1) await page.locator('.fault button.act').click();
      }
    }
    // Exam mode.
    await page.evaluate(() => PDL.examStart(12345));
    const nE = await page.locator('.exam fieldset').count();
    if (nE !== 10) note(`exam/${lang}`, `${nE} questions instead of 10`);
    for (let q = 0; q < nE; q++) await page.locator('.exam fieldset').nth(q).locator('.opt').first().click();
    await page.locator('#examSubmit').click();
    if (!(await page.locator('#examScore').count())) note(`exam/${lang}`, 'no score shown');
    await scan(`exam/${lang}`); checks++;
    await page.evaluate(() => PDL.mode('learn'));
  }

  // Every success criterion is reachable.
  const reach = {};
  for (const id of ids) {
    const met = new Array(await page.evaluate((i) => PDL.criteria(i).length, id)).fill(false);
    for (const [vals, action, seed] of TARGETS[id] || []) {
      const m = await page.evaluate(([i, v, a, s]) => { PDL.reset(i); PDL.set(i, v, s); if (a) PDL.run(i, a); return PDL.criteria(i); }, [id, vals, action, seed]);
      m.forEach((x, k) => { met[k] = met[k] || x; });
    }
    reach[id] = met; met.forEach((x, k) => { if (!x) note(id, `criterion ${k + 1} not reached by the targeted settings`); });
  }

  // Light and dark themes and the about dialog render without errors.
  await page.click('#theme'); await page.click('#aboutBtn'); await page.keyboard.press('Escape');

  for (const e of log.errors) note('console', e);
  for (const r of log.requests) note('network', r);
  const out = { browser: BROWSER, version: await page.evaluate(() => PDL.version()), checks, criteria: Object.values(reach).flat().length, reached: Object.values(reach).flat().filter(Boolean).length, problems, seconds: Math.round((Date.now() - t0) / 1000) };
  fs.mkdirSync(path.join(ROOT, 'verify', 'results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'verify', 'results', `ui_${BROWSER}.json`), JSON.stringify(out, null, 1));
  console.log(`${BROWSER}: ${checks} screens checked, ${out.reached}/${out.criteria} criteria reached, ${problems.length} problems, ${out.seconds} s`);
  problems.slice(0, 30).forEach((p) => console.log('  - ' + p));
  await browser.close();
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
