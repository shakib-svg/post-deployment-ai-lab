/* Station 8: alarms that are fast but not trigger-happy. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const P0 = 0.05, DAYS = 364;
  // Simulate one year of daily cases. Returns daily counts and the alarm days of each chart.
  function year(r, v, change, d0) {
    const wy = Math.log(v.pA / P0), wn = Math.log((1 - v.pA) / (1 - P0)), nW = 7 * v.nDay, ucl = P0 + 3 * Math.sqrt(P0 * (1 - P0) / nW);
    let S = 0, wk = 0; const daily = [], cus = [], alC = [], alP = [], weekly = [];
    for (let d = 0; d < DAYS; d++) {
      const p = change && d >= d0 ? v.p1 : P0; let k = 0, hit = false;
      for (let i = 0; i < v.nDay; i++) { const y = r.u() < p ? 1 : 0; k += y; S = Math.max(0, S + (y ? wy : wn)); if (S > v.h) { hit = true; S = 0; } }
      daily.push(k); cus.push(S); if (hit) alC.push(d); wk += k;
      if (d % 7 === 6) { const pw = wk / nW; weekly.push(pw); if (pw > ucl) alP.push(d); wk = 0; }
    }
    return { daily, cus, alC, alP, weekly, ucl };
  }
  LAB.def({
    id: 's8', seed: 81,
    group: L('Acting on what you find', 'Agir sur ce qu’on trouve'),
    title: L('Alarms that are fast but not trigger-happy', 'Des alarmes rapides mais pas nerveuses'),
    message: L('Every day the AI’s output is compared with the radiologist’s final report. A control chart decides when the rate of disagreement has really risen.',
      'Chaque jour, la sortie de l’IA est comparée au compte rendu final du radiologue. Une carte de contrôle décide quand le taux de désaccord a vraiment augmenté.'),
    task: L('Compare a CUSUM chart with a weekly p-chart. Run a year without any change to count false alarms, then a year where disagreement rises, to measure the delay. Tune the CUSUM so it is both quick and quiet.',
      'Comparez une carte CUSUM avec une carte p hebdomadaire. Simulez une année sans changement pour compter les fausses alarmes, puis une année où le désaccord augmente, pour mesurer le délai. Réglez la CUSUM pour qu’elle soit à la fois rapide et calme.'),
    controls: [
      { id: 'p1', type: 'range', label: L('Disagreement rate after the change (before: 5%)', 'Taux de désaccord après le changement (avant : 5 %)'), min: 0.05, max: 0.2, step: 0.005, value: 0.07, fmt: (x, H) => H.pct(x, 1) },
      { id: 'd0', type: 'range', label: L('Day of the change', 'Jour du changement'), min: 30, max: 300, step: 1, value: 150 },
      { id: 'nDay', type: 'range', label: L('Studies compared per day', 'Examens comparés par jour'), min: 10, max: 100, step: 5, value: 40 },
      { id: 'pA', type: 'range', label: L('CUSUM tuned to detect a rate of', 'CUSUM réglée pour détecter un taux de'), min: 0.06, max: 0.2, step: 0.005, value: 0.1, fmt: (x, H) => H.pct(x, 1) },
      { id: 'h', type: 'range', label: L('CUSUM threshold h', 'Seuil h de la CUSUM'), min: 1, max: 10, step: 0.25, value: 3 },
      { type: 'button', label: L('Simulate 1000 years', 'Simuler 1000 années'), action: 'mc' },
      { type: 'button', label: L('New year', 'Nouvelle année'), action: 'resample' }
    ],
    actions: {
      resample: (ctx) => { ctx.seed += 1; },
      mc: function* (ctx, v) {
        const R = ctx.runs || 1000, r = C.rng(80000 + ctx.seed), fa = { c: 0, p: 0 }, dl = { c: [], p: [] };
        for (let k = 0; k < R; k++) {
          const a = year(r, v, false); fa.c += a.alC.length; fa.p += a.alP.length;
          const b = year(r, v, true, 0), fc = b.alC[0], fp = b.alP[0];
          dl.c.push(fc === undefined ? DAYS : fc + 1); dl.p.push(fp === undefined ? DAYS : fp + 1);
          ctx.extra.progress = (k + 1) / R; if (k % 4 === 3) yield;
        }
        ctx.extra.mc = { key: `${v.p1}|${v.nDay}|${v.pA}|${v.h}`, R, faC: fa.c / R, faP: fa.p / R, delC: C.median(dl.c), delP: C.median(dl.p), dl };
        ctx.extra.progress = null;
      }
    },
    compute(v, ctx) {
      const y = year(C.rng(8000 + ctx.seed), v, true, v.d0), mc = ctx.extra.mc && ctx.extra.mc.key === `${v.p1}|${v.nDay}|${v.pA}|${v.h}` ? ctx.extra.mc : null;
      const after = (al) => { const x = al.find((d) => d >= v.d0); return x === undefined ? null : x - v.d0 + 1; };
      return { y, mc, delC: after(y.alC), delP: after(y.alP), falseC: y.alC.filter((d) => d < v.d0).length, falseP: y.alP.filter((d) => d < v.d0).length, busy: ctx.busy, progress: ctx.extra.progress };
    },
    charts: [
      { wide: true, aspect: 0.3, alt: L('CUSUM statistic over the year', 'Statistique CUSUM sur l’année'), draw(P, st, v, H) {
        const F = H.fr(), ds = st.y.cus.map((_, i) => i + 1), top = Math.max(v.h * 1.3, Math.max.apply(null, st.y.cus) * 1.05);
        P.frame({ x: [0, DAYS + 1], y: [0, top], xlabel: F ? 'Jour' : 'Day', ylabel: 'CUSUM', title: F ? 'CUSUM : chaque examen ajoute ou retire un peu de preuve' : 'CUSUM: each study adds or removes a little evidence' });
        P.vband(v.d0, DAYS + 1, { color: P.constructor.color(2), alpha: 0.07 });
        P.line(ds, st.y.cus, { color: P.constructor.color(1), width: 1.4 });
        P.hline(v.h, { color: P.constructor.color(2), dash: [5, 3] });
        st.y.alC.forEach((d) => P.vline(d + 1, { color: P.constructor.color(2), dash: [1, 3] }));
      } },
      { wide: true, aspect: 0.3, alt: L('Weekly disagreement rate with control limit', 'Taux de désaccord hebdomadaire et limite de contrôle'), draw(P, st, v, H) {
        const F = H.fr(), ws = st.y.weekly.map((_, i) => 7 * (i + 1));
        P.frame({ x: [0, DAYS + 1], y: [0, Math.max(0.2, v.p1 * 1.6)], xlabel: F ? 'Jour' : 'Day', ylabel: F ? 'Désaccord' : 'Disagreement', yfmt: (y) => Math.round(100 * y) + '%', title: F ? 'Carte p hebdomadaire avec limite à 3 écarts-types' : 'Weekly p-chart with a 3-sigma limit' });
        P.vband(v.d0, DAYS + 1, { color: P.constructor.color(2), alpha: 0.07 });
        P.hline(P0, { color: P.col.muted }); P.hline(st.y.ucl, { color: P.constructor.color(2), dash: [5, 3] });
        P.line(ws, st.y.weekly, { color: P.constructor.color(3) }); P.dots(ws, st.y.weekly, { color: P.constructor.color(3), r: 3 });
        st.y.alP.forEach((d) => P.dots([d + 1], [st.y.weekly[Math.floor(d / 7)]], { color: P.constructor.color(2), r: 6, hollow: true, width: 2 }));
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), dd = (x) => (x === null ? (F ? 'pas d’alarme' : 'no alarm') : x + (F ? ' j' : ' d')), m = st.mc;
      const out = [
        { label: F ? 'Cette année : délai CUSUM / carte p' : 'This year: CUSUM / p-chart delay', value: `${dd(st.delC)} / ${dd(st.delP)}` },
        { label: F ? 'Cette année : fausses alarmes avant le changement' : 'This year: false alarms before the change', value: `${st.falseC} / ${st.falseP}` },
        { label: F ? 'Limite de la carte p' : 'p-chart limit', value: H.pct(st.y.ucl) }
      ];
      if (m) out.push(
        { label: F ? `Fausses alarmes par an (${m.R} années)` : `False alarms per year (${m.R} years)`, value: `${H.num(m.faC, 2)} / ${H.num(m.faP, 2)}`, note: F ? 'CUSUM / carte p' : 'CUSUM / p-chart', tone: m.faC > 1 ? 'bad' : 'ok' },
        { label: F ? 'Délai médian de détection' : 'Median detection delay', value: `${m.delC} / ${m.delP} ${F ? 'j' : 'd'}`, note: F ? 'CUSUM / carte p, changement au jour 0' : 'CUSUM / p-chart, change at day 0' });
      else out.push({ label: F ? 'Simulation' : 'Simulation', value: st.busy ? Math.round(100 * (st.progress || 0)) + '%' : '–', note: F ? 'cliquez sur « Simuler 1000 années »' : 'click “Simulate 1000 years”' });
      return out;
    },
    criteria: [
      { id: 'noisy', text: L('Lower the CUSUM threshold until it gives at least 4 false alarms per year.', 'Baissez le seuil de la CUSUM jusqu’à obtenir au moins 4 fausses alarmes par an.'), test: (st) => st.mc && st.mc.faC >= 4 },
      { id: 'quiet', text: L('For a rise from 5% to 7%, make the CUSUM at least as quiet as the weekly p-chart (no more false alarms per year) and still quicker to detect.', 'Pour une hausse de 5 % à 7 %, rendez la CUSUM au moins aussi calme que la carte p hebdomadaire (pas plus de fausses alarmes par an) et pourtant plus rapide à détecter.'), test: (st, v) => st.mc && Math.abs(v.p1 - 0.07) < 1e-9 && st.mc.faC <= st.mc.faP && st.mc.delC < st.mc.delP },
      { id: 'beat', text: L('With at most one false alarm per year, make the CUSUM detect a rise to 7% at least twice as fast as the weekly p-chart.', 'Avec au plus une fausse alarme par an, faites détecter à la CUSUM une hausse à 7 % au moins deux fois plus vite que la carte p hebdomadaire.'), test: (st, v) => st.mc && Math.abs(v.p1 - 0.07) < 1e-9 && st.mc.faC <= 1 && 2 * st.mc.delC <= st.mc.delP }
    ],
    notes: {
      en: `<p>Confirmed diagnoses arrive late (station 4), but a quicker signal is often available: whether the AI agrees with the radiologist’s final report. A rise in disagreement does not prove that the AI got worse, but it is a reason to look.</p>
<p><b>The weekly p-chart</b> plots the proportion of disagreements each week, and raises an alarm when it exceeds p₀ + 3√(p₀(1 − p₀)/n), here with p₀ = 5% and n the studies per week. It is simple, but it forgets everything at the end of each week.</p>
<p><b>The Bernoulli CUSUM</b> (Page 1954; Reynolds and Stoumbos 1999) accumulates evidence study by study. Each study adds the log-likelihood ratio between the rate p₁ it is tuned to detect and the normal rate p₀:</p>
<span class="eq">S = max(0, S + y·ln(p₁/p₀) + (1 − y)·ln((1 − p₁)/(1 − p₀)))</span>
<p>An agreement removes a little evidence, a disagreement adds more; the chart alarms when S exceeds h and then restarts. A high h means fewer false alarms but a longer delay. It works best for a sustained change close to the rate it is tuned for, and it is widely used to monitor clinical outcomes such as surgical results (Steiner et al. 2000).</p>
<p>The average time to a false alarm can be computed exactly with a Markov chain (Brook and Evans 1972); the verification of this lab does so and compares it with the simulation.</p>
<div class="box">The delays here are measured from a change on day 0, starting from S = 0. A change that happens after a long quiet period starts from a smaller S on average and is detected a little faster.</div>`,
      fr: `<p>Les diagnostics confirmés arrivent tard (station 4), mais on dispose souvent d’un signal plus rapide : l’IA est-elle d’accord avec le compte rendu final du radiologue ? Une hausse du désaccord ne prouve pas que l’IA s’est dégradée, mais c’est une raison d’aller voir.</p>
<p><b>La carte p hebdomadaire</b> trace la proportion de désaccords de chaque semaine, et déclenche une alarme quand elle dépasse p₀ + 3√(p₀(1 − p₀)/n), ici avec p₀ = 5 % et n les examens de la semaine. Elle est simple, mais elle oublie tout à la fin de chaque semaine.</p>
<p><b>La CUSUM de Bernoulli</b> (Page 1954 ; Reynolds et Stoumbos 1999) accumule les preuves examen par examen. Chaque examen ajoute le logarithme du rapport de vraisemblance entre le taux p₁ qu’elle doit détecter et le taux normal p₀ :</p>
<span class="eq">S = max(0, S + y·ln(p₁/p₀) + (1 − y)·ln((1 − p₁)/(1 − p₀)))</span>
<p>Un accord retire un peu de preuve, un désaccord en ajoute davantage ; la carte déclenche une alarme quand S dépasse h, puis repart de zéro. Un h élevé donne moins de fausses alarmes mais un délai plus long. Elle fonctionne au mieux pour un changement durable proche du taux pour lequel elle est réglée, et elle est très utilisée pour surveiller des résultats cliniques comme ceux de la chirurgie (Steiner et al. 2000).</p>
<p>Le temps moyen avant une fausse alarme peut se calculer exactement par une chaîne de Markov (Brook et Evans 1972) ; la vérification de ce labo le fait et le compare à la simulation.</p>
<div class="box">Les délais sont mesurés ici depuis un changement au jour 0, avec S = 0 au départ. Un changement qui survient après une longue période calme part en moyenne d’un S plus petit et est détecté un peu plus vite.</div>`
    },
    refs: ['page1954', 'reynolds1999', 'steiner2000', 'brook1972', 'feng2022'],
    quiz: [
      { q: L('Why does a CUSUM usually detect a small sustained change faster than a weekly p-chart with a similar false-alarm rate?', 'Pourquoi une CUSUM détecte-t-elle en général un petit changement durable plus vite qu’une carte p hebdomadaire au même taux de fausses alarmes ?'),
        options: [L('It uses more data.', 'Elle utilise plus de données.'), L('It accumulates evidence across weeks instead of judging each week alone.', 'Elle accumule les preuves d’une semaine à l’autre au lieu de juger chaque semaine isolément.'), L('It has no threshold.', 'Elle n’a pas de seuil.'), L('It ignores agreements.', 'Elle ignore les accords.')], answer: 1,
        why: L('A small rise rarely pushes one week above the 3-sigma limit, but its evidence adds up in the CUSUM.', 'Une petite hausse fait rarement passer une semaine au-dessus de la limite à 3 sigma, mais ses preuves s’additionnent dans la CUSUM.') },
      { q: L('What happens if you raise the CUSUM threshold h?', 'Que se passe-t-il si l’on augmente le seuil h de la CUSUM ?'),
        options: [L('Fewer false alarms and longer delays.', 'Moins de fausses alarmes et des délais plus longs.'), L('More false alarms and shorter delays.', 'Plus de fausses alarmes et des délais plus courts.'), L('Nothing.', 'Rien.'), L('It detects any change immediately.', 'Elle détecte tout changement immédiatement.')], answer: 0,
        why: L('More evidence is needed before an alarm, whether the change is real or not.', 'Il faut plus de preuves avant une alarme, que le changement soit réel ou non.') }
    ],
    faults: [
      { set: { p1: 0.07, d0: 150, nDay: 40, pA: 0.1, h: 1 },
        report: L('“Our CUSUM alarms several times a week, so the AI is clearly unstable and we have stopped trusting it.”', '« Notre CUSUM déclenche plusieurs alarmes par semaine : l’IA est clairement instable et nous ne lui faisons plus confiance. »'),
        options: [L('Right: frequent alarms mean an unstable AI.', 'Exact : des alarmes fréquentes signifient une IA instable.'), L('With h = 1 the chart alarms often even when nothing changes; the threshold must be set for an acceptable false-alarm rate.', 'Avec h = 1, la carte déclenche souvent même quand rien ne change ; il faut régler le seuil pour un taux de fausses alarmes acceptable.'), L('CUSUM charts cannot be used for AI.', 'Les cartes CUSUM ne conviennent pas à l’IA.'), L('The disagreement rate should be 0%.', 'Le taux de désaccord devrait être de 0 %.')], answer: 1,
        why: L('Simulate 1000 years without change: h = 1 gives about 150 false alarms per year. Alarm fatigue then makes real alarms ignored.', 'Simulez 1000 années sans changement : h = 1 donne environ 150 fausses alarmes par an. La lassitude fait ensuite ignorer les vraies alarmes.') }
    ],
    export(st, v) { return { values: v, daily: st.y.daily, cus: st.y.cus, alC: st.y.alC, alP: st.y.alP, weekly: st.y.weekly, ucl: st.y.ucl, mc: st.mc ? { R: st.mc.R, faC: st.mc.faC, faP: st.mc.faP, delC: st.mc.delC, delP: st.mc.delP } : null }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
