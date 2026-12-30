/* Station 6: a failure hidden in a subgroup. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const MONTHS = 12;
  LAB.def({
    id: 's6', seed: 61,
    group: L('Measuring with confirmed diagnoses', 'Mesurer avec des diagnostics confirmés'),
    title: L('A failure hidden in a subgroup', 'Une défaillance cachée dans un sous-groupe'),
    message: L('The overall sensitivity can look fine while the model fails one group of patients. Small groups also have wide confidence intervals.',
      'La sensibilité globale peut sembler correcte alors que le modèle échoue pour un groupe de patients. Et les petits groupes ont des intervalles de confiance larges.'),
    task: L('A subgroup (for example studies from a mobile unit) gets images of lower contrast. Find a setting where the overall sensitivity barely moves while the subgroup loses 15 points or more. Then decide how many months you must pool to prove it.',
      'Un sous-groupe (par exemple les examens d’une unité mobile) reçoit des images de moindre contraste. Trouvez un réglage où la sensibilité globale bouge à peine alors que le sous-groupe perd 15 points ou plus. Décidez ensuite combien de mois il faut regrouper pour le prouver.'),
    controls: [
      { id: 'f', type: 'range', label: L('Share of studies in the subgroup', 'Part des examens dans le sous-groupe'), min: 0.02, max: 0.5, step: 0.01, value: 0.1, fmt: (x, H) => H.pct(x, 0) },
      { id: 'a', type: 'range', label: L('Lesion conspicuity in the subgroup (gain on both features)', 'Visibilité des lésions dans le sous-groupe (gain sur les deux caractéristiques)'), min: 0.4, max: 1, step: 0.05, value: 0.6 },
      { id: 'n', type: 'range', label: L('Studies per month', 'Examens par mois'), min: 200, max: 3000, step: 100, value: 1000 },
      { id: 'k', type: 'range', label: L('Months pooled', 'Mois regroupés'), min: 1, max: 12, step: 1, value: 1 },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const r = C.rng(6000 + ctx.seed), cSub = C.cond({ a: v.a, g2: v.a }), cRest = C.cond(), months = [];
      for (let m = 0; m < MONTHS; m++) {
        const nS = Math.round(v.n * v.f), S = C.sample(r, nS, cSub), R = C.sample(r, v.n - nS, cRest);
        const cs = C.counts(S), cr = C.counts(R);
        months.push({ s: cs, r: cr });
      }
      const pool = (key, k0, k1) => { const o = { tp: 0, fn: 0, fp: 0, tn: 0 }; for (let m = k0; m < k1; m++) for (const q in o) o[q] += months[m][key][q]; return o; };
      const last = MONTHS - v.k, sub = pool('s', last, MONTHS), rest = pool('r', last, MONTHS);
      const all = { tp: sub.tp + rest.tp, fn: sub.fn + rest.fn, fp: sub.fp + rest.fp, tn: sub.tn + rest.tn };
      const W = (o) => { const n = o.tp + o.fn, w = C.wilson(o.tp, n); return { x: o.tp, n, est: n ? o.tp / n : NaN, lo: w[0], hi: w[1] }; };
      const trueSub = C.metrics(cSub).sens, trueRest = C.REF.sens, trueAll = v.f * trueSub + (1 - v.f) * trueRest;
      const monthly = months.map((m) => W(m.s));
      return { sub: W(sub), rest: W(rest), all: W(all), trueSub, trueRest, trueAll, monthly };
    },
    charts: [
      { aspect: 0.66, alt: L('Sensitivity with 95% intervals', 'Sensibilité avec intervalles à 95 %'), draw(P, st, v, H) {
        const F = H.fr(), xs = [1, 2, 3], ests = [st.all, st.rest, st.sub];
        P.frame({ x: [0.4, 3.6], y: [0, 1], xticks: xs, xfmt: (x) => ['', F ? 'Tous' : 'All', F ? 'Reste' : 'Rest', F ? 'Sous-groupe' : 'Subgroup'][x], ylabel: F ? 'Sensibilité' : 'Sensitivity', yfmt: (y) => Math.round(100 * y) + '%', title: F ? `Sensibilité mesurée sur ${v.k} mois` : `Measured sensitivity over ${v.k} month${v.k > 1 ? 's' : ''}` });
        P.hline(C.REF.sens, { color: P.col.muted, dash: [4, 4] });
        ests.forEach((e, i) => { const col = P.constructor.color(i === 2 ? 2 : i === 1 ? 1 : 7); P.errbars([xs[i]], [e.lo], [e.hi], { color: col, width: 2 }); P.dots([xs[i]], [e.est], { color: col, r: 6 }); P.text(xs[i] + 0.12, e.est, H.pct(e.est, 0) + `  (n = ${e.n})`, { align: 'left' }); });
        P.dots(xs, [st.trueAll, st.trueRest, st.trueSub], { color: P.col.ink, r: 3, hollow: true, label: F ? 'Valeur vraie' : 'True value' });
        P.legend('left');
      } },
      { aspect: 0.66, alt: L('Subgroup sensitivity month by month', 'Sensibilité du sous-groupe mois par mois'), draw(P, st, v, H) {
        const F = H.fr(), ks = st.monthly.map((_, i) => i + 1);
        P.frame({ x: [0.5, MONTHS + 0.5], y: [0, 1], xlabel: F ? 'Mois' : 'Month', ylabel: F ? 'Sensibilité du sous-groupe' : 'Subgroup sensitivity', yfmt: (y) => Math.round(100 * y) + '%', title: F ? 'Un mois à la fois : intervalles à 95 %' : 'One month at a time: 95% intervals' });
        P.vband(MONTHS - v.k + 0.5, MONTHS + 0.5, { color: P.constructor.color(2), alpha: 0.08 });
        P.hline(C.REF.sens, { color: P.col.muted, dash: [4, 4] });
        P.errbars(ks, st.monthly.map((m) => m.lo), st.monthly.map((m) => m.hi), { color: P.constructor.color(2) });
        P.dots(ks, st.monthly.map((m) => m.est), { color: P.constructor.color(2), r: 3.5 });
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), ci = (e) => `${H.pct(e.lo, 0)} – ${H.pct(e.hi, 0)}`;
      return [
        { label: F ? 'Sensibilité globale mesurée' : 'Overall sensitivity measured', value: H.pct(st.all.est), note: (F ? 'IC 95 % ' : '95% CI ') + ci(st.all) },
        { label: F ? 'Sensibilité du sous-groupe mesurée' : 'Subgroup sensitivity measured', value: H.pct(st.sub.est), note: (F ? 'IC 95 % ' : '95% CI ') + ci(st.sub) + ` · n = ${st.sub.n}`, tone: st.sub.hi < C.REF.sens ? 'bad' : '' },
        { label: F ? 'Valeurs vraies : globale / sous-groupe' : 'True values: overall / subgroup', value: `${H.pct(st.trueAll)} / ${H.pct(st.trueSub)}` },
        { label: F ? 'Référence (test d’acceptation)' : 'Reference (acceptance test)', value: H.pct(C.REF.sens) }
      ];
    },
    criteria: [
      { id: 'hidden', text: L('Find a setting where the true overall sensitivity is within 3 points of the reference while the subgroup has lost at least 15 points.', 'Trouvez un réglage où la sensibilité globale vraie reste à moins de 3 points de la référence alors que le sous-groupe a perdu au moins 15 points.'), test: (st) => st.trueAll >= C.REF.sens - 0.03 && st.trueSub <= C.REF.sens - 0.15 },
      { id: 'unsure', text: L('With one month of data, see that the subgroup’s 95% interval still includes the reference value.', 'Avec un mois de données, constatez que l’intervalle à 95 % du sous-groupe contient encore la valeur de référence.'), test: (st, v) => v.k === 1 && st.trueSub <= C.REF.sens - 0.15 && st.sub.lo <= C.REF.sens && st.sub.hi >= C.REF.sens },
      { id: 'proof', text: L('Pool enough months that the whole 95% interval of the subgroup lies below the reference, with a subgroup of at most 10% of studies.', 'Regroupez assez de mois pour que tout l’intervalle à 95 % du sous-groupe soit sous la référence, avec un sous-groupe d’au plus 10 % des examens.'), test: (st, v) => v.f <= 0.1 && st.sub.hi < C.REF.sens }
    ],
    notes: {
      en: `<p>An average hides structure. If a subgroup makes up a share f of the diseased studies and its sensitivity falls by Δ, the overall sensitivity falls only by f·Δ. A group of 10% that loses 20 points moves the average by 2 points, within the month-to-month noise. Here the subgroup’s lesions are less conspicuous: both features, contrast and shape irregularity, are multiplied by the gain a, which shrinks the gap between diseased and healthy studies.</p>
<p>Oakden-Rayner et al. called this <b>hidden stratification</b>: a model can perform well on average and badly on a clinically important subset. Seyyed-Kalantari et al. found that chest X-ray classifiers more often missed disease in under-served groups of patients.</p>
<p><b>Small groups need wide intervals.</b> With only 10 diseased studies per month in the subgroup, one month cannot tell a sensitivity of 70% from 90%. The Wilson score interval, which behaves well for small counts and proportions near 0 or 1, is</p>
<span class="eq">(p̂ + z²/2n ± z·√(p̂(1−p̂)/n + z²/4n²)) / (1 + z²/n),  z = 1.96</span>
<p>Pooling months narrows the interval roughly as 1/√(months), but it also delays the alarm and assumes the subgroup did not change in the meantime.</p>
<div class="box">The subgroups to monitor must be defined before deployment, from what is known about the model and the site: scanner, site, age, sex, ethnicity, clinical pathway. A monitoring plan that only reports overall figures cannot detect this failure.</div>`,
      fr: `<p>Une moyenne cache la structure. Si un sous-groupe représente une part f des examens malades et que sa sensibilité baisse de Δ, la sensibilité globale ne baisse que de f·Δ. Un groupe de 10 % qui perd 20 points déplace la moyenne de 2 points, dans le bruit d’un mois à l’autre. Ici, les lésions du sous-groupe sont moins visibles : les deux caractéristiques, contraste et irrégularité de forme, sont multipliées par le gain a, ce qui réduit l’écart entre examens malades et sains.</p>
<p>Oakden-Rayner et al. ont appelé cela la <b>stratification cachée</b> : un modèle peut être bon en moyenne et mauvais sur un sous-ensemble cliniquement important. Seyyed-Kalantari et al. ont montré que des classifieurs de radiographies thoraciques manquaient plus souvent la maladie chez des groupes de patients défavorisés.</p>
<p><b>Les petits groupes ont des intervalles larges.</b> Avec seulement 10 examens malades par mois dans le sous-groupe, un mois ne permet pas de distinguer une sensibilité de 70 % d’une sensibilité de 90 %. L’intervalle de score de Wilson, qui se comporte bien pour de petits effectifs et des proportions proches de 0 ou 1, vaut</p>
<span class="eq">(p̂ + z²/2n ± z·√(p̂(1−p̂)/n + z²/4n²)) / (1 + z²/n),  z = 1,96</span>
<p>Regrouper des mois resserre l’intervalle à peu près comme 1/√(mois), mais retarde aussi l’alarme et suppose que le sous-groupe n’a pas changé entre-temps.</p>
<div class="box">Les sous-groupes à surveiller doivent être définis avant le déploiement, à partir de ce qu’on sait du modèle et du site : appareil, site, âge, sexe, origine, parcours clinique. Un plan de surveillance qui ne rapporte que des chiffres globaux ne peut pas détecter cette défaillance.</div>`
    },
    refs: ['oakden2020', 'seyyed2021', 'wilson1927', 'zech2018', 'collins2024'],
    quiz: [
      { q: L('A subgroup holds 10% of the diseased studies and its sensitivity falls by 20 points. How much does the overall sensitivity fall?', 'Un sous-groupe contient 10 % des examens malades et sa sensibilité baisse de 20 points. De combien baisse la sensibilité globale ?'),
        options: [L('20 points.', '20 points.'), L('10 points.', '10 points.'), L('2 points.', '2 points.'), L('It does not change.', 'Elle ne change pas.')], answer: 2,
        why: L('0.10 × 20 = 2 points, which is easy to miss in monthly noise.', '0,10 × 20 = 2 points, facile à manquer dans le bruit mensuel.') },
      { q: L('Why use the Wilson interval rather than p̂ ± 1.96·√(p̂(1−p̂)/n)?', 'Pourquoi utiliser l’intervalle de Wilson plutôt que p̂ ± 1,96·√(p̂(1−p̂)/n) ?'),
        options: [L('It is narrower.', 'Il est plus étroit.'), L('The simple interval misbehaves for small n and for proportions near 0 or 1, and can go beyond 100%.', 'L’intervalle simple se comporte mal pour de petits n et des proportions proches de 0 ou 1, et peut dépasser 100 %.'), L('It does not need the number of cases.', 'Il n’a pas besoin du nombre de cas.'), L('It is required by law.', 'Il est imposé par la loi.')], answer: 1,
        why: L('With 9 of 10 detected, the simple interval reaches 109%; the Wilson interval stays within 0–100%.', 'Avec 9 détections sur 10, l’intervalle simple atteint 109 % ; celui de Wilson reste entre 0 et 100 %.') }
    ],
    faults: [
      { set: { f: 0.08, a: 0.5, n: 1000, k: 3 },
        report: L('“Over the last quarter the sensitivity was 88%, within 2 points of the acceptance test. The model works for all our patients.”', '« Sur le dernier trimestre, la sensibilité était de 88 %, à 2 points du test d’acceptation. Le modèle fonctionne pour tous nos patients. »'),
        options: [L('Correct: 2 points is within the noise.', 'Exact : 2 points, c’est dans le bruit.'), L('An overall figure says nothing about each group; here the mobile-unit studies have lost more than 20 points.', 'Un chiffre global ne dit rien de chaque groupe ; ici les examens de l’unité mobile ont perdu plus de 20 points.'), L('A quarter is too short to measure sensitivity.', 'Un trimestre est trop court pour mesurer une sensibilité.'), L('The acceptance test was wrong.', 'Le test d’acceptation était faux.')], answer: 1,
        why: L('The 8% subgroup has a true sensitivity near 67%. Reporting by predefined subgroup would have shown it.', 'Le sous-groupe de 8 % a une sensibilité vraie proche de 67 %. Un rapport par sous-groupe défini à l’avance l’aurait montré.') }
    ],
    export(st, v) { return { values: v, sub: st.sub, rest: st.rest, all: st.all, trueSub: st.trueSub, trueAll: st.trueAll, monthly: st.monthly.map((m) => ({ x: m.x, n: m.n, lo: m.lo, hi: m.hi })) }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
