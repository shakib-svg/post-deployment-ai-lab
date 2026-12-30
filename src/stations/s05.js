/* Station 5: when the prevalence changes. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const PI0 = C.MODEL.pi0;
  // Prior-shift adjustment of a probability (Saerens et al. 2002).
  const adjust = (p, pi1) => { const a = pi1 / PI0 * p, b = (1 - pi1) / (1 - PI0) * (1 - p); return a / (a + b); };
  // EM estimate of the new prevalence from unlabelled outputs.
  function emPrior(ps) {
    let pi = PI0, it = 0;
    for (it = 0; it < 1000; it++) { let s = 0; for (const p of ps) s += adjust(p, pi); const nx = s / ps.length; if (Math.abs(nx - pi) < 1e-12) { pi = nx; break; } pi = nx; }
    return { pi, it: it + 1 };
  }
  // Expected calibration error with 10 equal-width bins.
  function ece(ps, ys) { const B = 10, n = new Array(B).fill(0), sp = new Array(B).fill(0), sy = new Array(B).fill(0); ps.forEach((p, i) => { const b = Math.min(B - 1, Math.floor(p * B)); n[b]++; sp[b] += p; sy[b] += ys[i]; }); let e = 0; for (let b = 0; b < B; b++) if (n[b]) e += n[b] / ps.length * Math.abs(sp[b] / n[b] - sy[b] / n[b]); return { e, bins: n.map((c, b) => ({ n: c, p: c ? sp[b] / c : NaN, o: c ? sy[b] / c : NaN })) }; }
  LAB.def({
    id: 's5', seed: 51,
    group: L('Measuring with confirmed diagnoses', 'Mesurer avec des diagnostics confirmés'),
    title: L('When the prevalence changes', 'Quand la prévalence change'),
    message: L('Sensitivity and specificity do not depend on how common the disease is. The predictive values and the calibration do.',
      'La sensibilité et la spécificité ne dépendent pas de la fréquence de la maladie. Les valeurs prédictives et la calibration, si.'),
    task: L('Send the model to a screening programme with few cases, then to an oncology clinic with many. Watch the PPV and the calibration. Then estimate the new prevalence without labels and correct the probabilities.',
      'Envoyez le modèle dans un programme de dépistage avec peu de cas, puis dans une consultation d’oncologie avec beaucoup de cas. Observez la VPP et la calibration. Estimez ensuite la nouvelle prévalence sans étiquettes et corrigez les probabilités.'),
    controls: [
      { id: 'pi', type: 'range', label: L('Prevalence at the new site', 'Prévalence sur le nouveau site'), min: 0.01, max: 0.5, step: 0.01, value: 0.3, fmt: (x, H) => H.pct(x, 0) },
      { id: 'n', type: 'range', label: L('Unlabelled studies available', 'Examens non étiquetés disponibles'), min: 200, max: 5000, step: 200, value: 2000 },
      { id: 'correct', type: 'toggle', label: L('Correct the probabilities with the estimated prevalence', 'Corriger les probabilités avec la prévalence estimée'), value: false },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const c = C.cond({ pi: v.pi }), m = C.metrics(c), S = C.sample(C.rng(5000 + ctx.seed), v.n, c);
      const ps = Array.from(S.p), ys = Array.from(S.y), em = emPrior(ps), padj = ps.map((p) => adjust(p, em.pi));
      const e0 = ece(ps, ys), e1 = ece(padj, ys);
      return { m, S, ps, ys, em, padj, e0, e1, obs: C.mean(ys), meanP: C.mean(ps), meanAdj: C.mean(padj) };
    },
    charts: [
      { aspect: 0.66, alt: L('Predictive values against prevalence', 'Valeurs prédictives selon la prévalence'), draw(P, st, v, H) {
        const xs = []; for (let x = 0.005; x <= 0.6; x += 0.005) xs.push(x); const F = H.fr();
        P.frame({ x: [0, 0.6], y: [0, 1], xlabel: F ? 'Prévalence' : 'Prevalence', ylabel: '', xfmt: (x) => Math.round(100 * x) + '%', yfmt: (y) => Math.round(100 * y) + '%', title: F ? 'Même modèle, même seuil' : 'Same model, same threshold' });
        const mm = xs.map((x) => C.metrics(C.cond({ pi: x })));
        P.line(xs, mm.map((q) => q.sens), { color: P.constructor.color(2), dash: [6, 3], label: F ? 'Sensibilité' : 'Sensitivity' });
        P.line(xs, mm.map((q) => q.spec), { color: P.constructor.color(1), dash: [6, 3], label: F ? 'Spécificité' : 'Specificity' });
        P.line(xs, mm.map((q) => q.ppv), { color: P.constructor.color(3), label: F ? 'VPP' : 'PPV' });
        P.line(xs, mm.map((q) => q.npv), { color: P.constructor.color(4), label: F ? 'VPN' : 'NPV' });
        P.vline(PI0, { color: P.col.muted, text: F ? 'acceptation' : 'acceptance' }); P.vline(v.pi, { color: P.col.ink, dash: [] });
        P.dots([v.pi], [st.m.ppv], { color: P.constructor.color(3), r: 5 });
        P.legend();
      } },
      { aspect: 0.66, alt: L('Calibration plot', 'Courbe de calibration'), draw(P, st, v, H) {
        const F = H.fr(), bins = (v.correct ? st.e1 : st.e0).bins.filter((b) => b.n >= 5);
        P.frame({ x: [0, 1], y: [0, 1], xlabel: F ? 'Probabilité prédite' : 'Predicted probability', ylabel: F ? 'Fréquence observée' : 'Observed frequency', xfmt: (x) => Math.round(100 * x) + '%', yfmt: (y) => Math.round(100 * y) + '%', title: v.correct ? (F ? 'Calibration après correction' : 'Calibration after correction') : (F ? 'Calibration du modèle tel quel' : 'Calibration of the model as it is') });
        P.line([0, 1], [0, 1], { color: P.col.muted, width: 1, dash: [4, 4] });
        P.line(bins.map((b) => b.p), bins.map((b) => b.o), { color: P.constructor.color(v.correct ? 3 : 2) });
        P.dots(bins.map((b) => b.p), bins.map((b) => b.o), { color: P.constructor.color(v.correct ? 3 : 2), r: 4 });
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr();
      return [
        { label: F ? 'Sensibilité / spécificité' : 'Sensitivity / specificity', value: `${H.pct(st.m.sens, 0)} / ${H.pct(st.m.spec, 0)}`, note: F ? 'inchangées' : 'unchanged' },
        { label: F ? 'VPP (exacte)' : 'PPV (exact)', value: H.pct(st.m.ppv), note: (F ? 'acceptation : ' : 'acceptance: ') + H.pct(C.REF.ppv), tone: st.m.ppv < 0.15 ? 'bad' : '' },
        { label: F ? 'VPN (exacte)' : 'NPV (exact)', value: H.pct(st.m.npv), tone: st.m.npv < 0.9 ? 'bad' : '' },
        { label: F ? 'Probabilité moyenne prédite' : 'Mean predicted probability', value: H.pct(v.correct ? st.meanAdj : st.meanP), note: (F ? 'fréquence observée ' : 'observed frequency ') + H.pct(st.obs) },
        { label: F ? 'Prévalence estimée sans étiquettes (EM)' : 'Prevalence estimated without labels (EM)', value: H.pct(st.em.pi), note: (F ? 'vraie ' : 'true ') + H.pct(v.pi, 0), tone: Math.abs(st.em.pi - v.pi) <= 0.02 ? 'ok' : 'warn' },
        { label: F ? 'Erreur de calibration (ECE)' : 'Calibration error (ECE)', value: H.num(100 * (v.correct ? st.e1.e : st.e0.e), 1) + (F ? ' pts' : ' pts'), note: (F ? 'sans correction ' : 'uncorrected ') + H.num(100 * st.e0.e, 1) }
      ];
    },
    criteria: [
      { id: 'screen', text: L('Find a screening setting where fewer than 1 flagged study in 7 has the disease (PPV under 15%).', 'Trouvez un cadre de dépistage où moins d’un examen signalé sur 7 est malade (VPP inférieure à 15 %).'), test: (st) => st.m.ppv < 0.15 },
      { id: 'clinic', text: L('Find a clinic where the PPV is above 60% while the NPV falls below 95%.', 'Trouvez une consultation où la VPP dépasse 60 % alors que la VPN passe sous 95 %.'), test: (st) => st.m.ppv > 0.6 && st.m.npv < 0.95 },
      { id: 'em', text: L('At a prevalence of at least 25%, estimate it without labels to within 2 points.', 'Pour une prévalence d’au moins 25 %, estimez-la sans étiquettes à 2 points près.'), test: (st, v) => v.pi >= 0.25 && Math.abs(st.em.pi - v.pi) <= 0.02 },
      { id: 'fix', text: L('Correct the probabilities and cut the calibration error by at least two thirds.', 'Corrigez les probabilités et réduisez l’erreur de calibration d’au moins deux tiers.'), test: (st, v) => v.correct && st.e0.e > 0.02 && st.e1.e <= st.e0.e / 3 }
    ],
    notes: {
      en: `<p>Sensitivity and specificity are properties of the model and of the threshold for a given type of study. The predictive values also depend on the prevalence π:</p>
<span class="eq">PPV = π·Se / (π·Se + (1 − π)(1 − Sp))</span>
<p>The same model flags 1 study in 3 that is truly diseased at the acceptance site (π = 10%), but far fewer in a screening programme. The probabilities are also miscalibrated: the model still assumes 10% prevalence, so at a site with 30% it underestimates every risk.</p>
<p>If only the prevalence has changed (a <b>label shift</b>), the probabilities can be corrected without retraining, by Bayes’ rule (Saerens et al. 2002):</p>
<span class="eq">p′ = (π′/π)·p / [(π′/π)·p + ((1 − π′)/(1 − π))·(1 − p)]</span>
<p>The new prevalence π′ itself can be estimated without labels: start from π′ = π, correct all probabilities, take their mean as the new π′, and repeat until it stops changing. This is an expectation–maximisation (EM) algorithm. It works when the assumption holds, that the appearance of diseased and healthy studies is unchanged. It fails if, at the same time, the images change.</p>
<div class="box">In practice: Davis et al. followed models for acute kidney injury over nine years. Discrimination was maintained, but calibration drifted as the models increasingly overpredicted risk, a drift linked to changes in the rate of the disease.</div>`,
      fr: `<p>La sensibilité et la spécificité sont des propriétés du modèle et du seuil, pour un type d’examen donné. Les valeurs prédictives dépendent aussi de la prévalence π :</p>
<span class="eq">VPP = π·Se / (π·Se + (1 − π)(1 − Sp))</span>
<p>Le même modèle signale 1 examen vraiment malade sur 3 sur le site d’acceptation (π = 10 %), mais beaucoup moins dans un programme de dépistage. Les probabilités deviennent aussi mal calibrées : le modèle suppose toujours 10 % de prévalence, et sur un site à 30 % il sous-estime chaque risque.</p>
<p>Si seule la prévalence a changé (un <b>changement d’étiquettes</b>), on peut corriger les probabilités sans réentraîner, par la règle de Bayes (Saerens et al. 2002) :</p>
<span class="eq">p′ = (π′/π)·p / [(π′/π)·p + ((1 − π′)/(1 − π))·(1 − p)]</span>
<p>La nouvelle prévalence π′ peut elle-même être estimée sans étiquettes : partir de π′ = π, corriger toutes les probabilités, prendre leur moyenne comme nouveau π′, et recommencer jusqu’à stabilité. C’est un algorithme d’espérance-maximisation (EM). Il fonctionne quand l’hypothèse tient : l’aspect des examens malades et sains n’a pas changé. Il échoue si, en même temps, les images changent.</p>
<div class="box">En pratique : Davis et al. ont suivi des modèles d’insuffisance rénale aiguë pendant neuf ans. La discrimination s’est maintenue, mais la calibration a dérivé, les modèles surestimant de plus en plus le risque, une dérive liée aux changements de fréquence de la maladie.</div>`
    },
    refs: ['saerens2002', 'lipton2018', 'davis2017', 'vancalster2019'],
    quiz: [
      { q: L('The model moves from a site with 10% prevalence to a screening programme with 2%. What happens to the PPV?', 'Le modèle passe d’un site à 10 % de prévalence à un programme de dépistage à 2 %. Que devient la VPP ?'),
        options: [L('It stays the same.', 'Elle reste la même.'), L('It falls sharply, because most flags are now false positives.', 'Elle chute fortement, car la plupart des signalements sont maintenant des faux positifs.'), L('It rises.', 'Elle augmente.'), L('It equals the sensitivity.', 'Elle égale la sensibilité.')], answer: 1,
        why: L('With the same sensitivity and specificity, fewer true cases and many more healthy studies: the PPV falls from 33% to under 9%.', 'Avec la même sensibilité et la même spécificité, il y a moins de vrais cas et beaucoup plus de sains : la VPP passe de 33 % à moins de 9 %.') },
      { q: L('When does the EM correction of the prevalence fail?', 'Quand la correction EM de la prévalence échoue-t-elle ?'),
        options: [L('When the prevalence is high.', 'Quand la prévalence est élevée.'), L('When the appearance of the studies changes too (for example a new scanner), not only the prevalence.', 'Quand l’aspect des examens change aussi (par exemple un nouveau scanner), pas seulement la prévalence.'), L('When the sample is larger than 1000.', 'Quand l’échantillon dépasse 1000.'), L('Never.', 'Jamais.')], answer: 1,
        why: L('EM assumes that diseased and healthy studies look the same as before. A change in the images breaks that assumption.', 'EM suppose que les examens malades et sains ont le même aspect qu’avant. Un changement des images brise cette hypothèse.') }
    ],
    faults: [
      { set: { pi: 0.02, n: 2000, correct: false },
        report: L('“At the screening centre the model keeps its 90% sensitivity and 80% specificity, so a flagged study has the same one-in-three chance of disease as in our hospital.”', '« Au centre de dépistage, le modèle garde ses 90 % de sensibilité et 80 % de spécificité : un examen signalé a donc la même chance sur trois d’être malade que dans notre hôpital. »'),
        options: [L('Correct, since sensitivity and specificity are unchanged.', 'Exact, puisque sensibilité et spécificité sont inchangées.'), L('The PPV depends on the prevalence: at 2% only about 1 flagged study in 12 is diseased.', 'La VPP dépend de la prévalence : à 2 %, environ 1 examen signalé sur 12 seulement est malade.'), L('Specificity always falls in screening.', 'La spécificité baisse toujours en dépistage.'), L('The model must be retrained before any comparison.', 'Il faut réentraîner le modèle avant toute comparaison.')], answer: 1,
        why: L('PPV = 0.02 × 0.90 / (0.02 × 0.90 + 0.98 × 0.20) ≈ 8.4%.', 'VPP = 0,02 × 0,90 / (0,02 × 0,90 + 0,98 × 0,20) ≈ 8,4 %.') }
    ],
    export(st, v) { return { values: v, metrics: st.m, p: st.ps, y: st.ys, em: st.em, ece0: st.e0.e, ece1: st.e1.e, meanAdj: st.meanAdj }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
