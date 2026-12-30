/* Station 9: recalibrate, revise or leave alone. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const NAMES = [L('Original', 'Original'), L('Recalibrate the intercept', 'Recalibrer l’intercept'), L('Recalibrate intercept and slope', 'Recalibrer intercept et pente'), L('Revise all coefficients', 'Réviser tous les coefficients')];
  const SHORT = ['M0', 'M1', 'M2', 'M3'];
  // True log-odds of disease at the new site.
  function truth(type, x1, x2, lp) {
    if (type === 'intercept') return lp + 1.2;
    if (type === 'slope') return 0.6 * lp - 0.9;
    if (type === 'concept') return -3.3 + 1.5 * x1 + 0.2 * x2;
    return lp;
  }
  function site(r, n, type) {
    const x1 = new Float64Array(n), x2 = new Float64Array(n), lp = new Float64Array(n), y = new Uint8Array(n);
    // Inputs come from the acceptance-site mixture; the outcome follows the new site's true risk.
    const S = C.sample(r, n, C.cond());
    for (let i = 0; i < n; i++) { x1[i] = S.x1[i]; x2[i] = S.x2[i]; lp[i] = S.lp[i]; y[i] = r.u() < C.sigmoid(truth(type, x1[i], x2[i], lp[i])) ? 1 : 0; }
    return { x1, x2, lp, y, n };
  }
  const ll = (eta, y) => { let s = 0; for (let i = 0; i < y.length; i++) s += y[i] ? -Math.log1p(Math.exp(-eta[i])) : -Math.log1p(Math.exp(eta[i])); return s; };
  function fitAll(D) {
    const y = Array.from(D.y), lp = Array.from(D.lp), E = lp.map(() => []);
    const m1 = C.fitLogistic(E, y, { offset: lp }), m2 = C.fitLogistic(lp.map((v) => [v]), y), m3 = C.fitLogistic(Array.from(D.x1, (v, i) => [v, D.x2[i]]), y, { lambda: 1e-4 });
    return [
      { f: (x1, x2, l) => l, k: 0 },
      { f: (x1, x2, l) => m1.beta[0] + l, k: 1, beta: m1.beta },
      { f: (x1, x2, l) => m2.beta[0] + m2.beta[1] * l, k: 2, beta: m2.beta },
      { f: (x1, x2, l) => m3.beta[0] + m3.beta[1] * x1 + m3.beta[2] * x2, k: 3, beta: m3.beta }
    ];
  }
  // Newton fit of logit p = a + b*eta (b fixed at 1 when slope is false), for the test-set calibration measures.
  function calib(eta, y, slope) {
    let a = 0, b = 1;
    for (let it = 0; it < 50; it++) {
      let g0 = 0, g1 = 0, h00 = 0, h01 = 0, h11 = 0;
      for (let i = 0; i < y.length; i++) { const p = C.sigmoid(a + b * eta[i]), w = p * (1 - p), r = y[i] - p; g0 += r; h00 += w; if (slope) { g1 += r * eta[i]; h01 += w * eta[i]; h11 += w * eta[i] * eta[i]; } }
      let da, db = 0;
      if (slope) { const det = h00 * h11 - h01 * h01; da = (h11 * g0 - h01 * g1) / det; db = (h00 * g1 - h01 * g0) / det; } else da = g0 / h00;
      a += da; b += db; if (Math.abs(da) + Math.abs(db) < 1e-10) break;
    }
    return slope ? b : a;
  }
  const TEST = {};
  function evalOn(m, D) {
    const eta = new Float64Array(D.n); for (let i = 0; i < D.n; i++) eta[i] = m.f(D.x1[i], D.x2[i], D.lp[i]);
    let br = 0; for (let i = 0; i < D.n; i++) { const p = C.sigmoid(eta[i]); br += (p - D.y[i]) * (p - D.y[i]); }
    return { logloss: -ll(eta, D.y) / D.n, brier: br / D.n, citl: calib(eta, D.y, false), slope: calib(eta, D.y, true), auc: m.k === 3 ? C.auc(Array.from(eta), Array.from(D.y)) : (D.aucLP === undefined ? (D.aucLP = C.auc(Array.from(D.lp), Array.from(D.y))) : D.aucLP) * (m.k === 2 && m.beta[1] < 0 ? -1 : 1) + (m.k === 2 && m.beta[1] < 0 ? 1 : 0), eta };
  }
  LAB.def({
    id: 's9', seed: 91,
    group: L('Acting on what you find', 'Agir sur ce qu’on trouve'),
    title: L('Recalibrate, revise or leave alone?', 'Recalibrer, réviser ou ne rien toucher ?'),
    message: L('When the model no longer fits the new site, the smallest update that fixes the problem is usually the best. A closed test chooses it from the data.',
      'Quand le modèle ne convient plus au nouveau site, la plus petite mise à jour qui corrige le problème est souvent la meilleure. Un test fermé la choisit à partir des données.'),
    task: L('For each kind of mismatch, look at which update the closed test chooses and check it on an independent test set of 20 000 patients. Then shrink the update sample and see when a full revision does more harm than good.',
      'Pour chaque type de décalage, regardez quelle mise à jour le test fermé choisit, et vérifiez-la sur un ensemble de test indépendant de 20 000 patients. Réduisez ensuite l’échantillon de mise à jour et voyez quand une révision complète fait plus de mal que de bien.'),
    controls: [
      { id: 'type', type: 'select', label: L('What is different at the new site', 'Ce qui diffère sur le nouveau site'), value: 'intercept', options: [
        { value: 'none', label: L('Nothing', 'Rien') },
        { value: 'intercept', label: L('Higher baseline risk', 'Risque de base plus élevé') },
        { value: 'slope', label: L('Model too confident here', 'Modèle trop confiant ici') },
        { value: 'concept', label: L('Feature 2 no longer predicts', 'La caractéristique 2 ne prédit plus') }] },
      { id: 'n', type: 'range', label: L('Patients in the update sample', 'Patients dans l’échantillon de mise à jour'), min: 50, max: 3000, step: 50, value: 1000 },
      { type: 'button', label: L('New update sample', 'Nouvel échantillon de mise à jour'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const U = site(C.rng(9000 + ctx.seed), v.n, v.type), T = TEST[v.type] || (TEST[v.type] = site(C.rng(909), 20000, v.type)), M = fitAll(U);
      const lls = M.map((m) => ll(Array.from(U.lp, (l, i) => m.f(U.x1[i], U.x2[i], l)), U.y));
      const test = (a, df) => { const lr = 2 * (lls[3] - lls[a]); return { lr, df, p: C.chi2sf(Math.max(0, lr), df) }; };
      const t0 = test(0, 3), t1 = test(1, 2), t2 = test(2, 1);
      const chosen = t0.p >= 0.05 ? 0 : t1.p >= 0.05 ? 1 : t2.p >= 0.05 ? 2 : 3;
      const ev = M.map((m) => evalOn(m, T)), best = ev.reduce((b, e, i) => (e.logloss < ev[b].logloss ? i : b), 0);
      const events = U.y.reduce((s, y) => s + y, 0);
      return { M, lls, tests: [t0, t1, t2], chosen, ev, best, events, T, U };
    },
    charts: [
      { aspect: 0.66, alt: L('Calibration on the test set', 'Calibration sur l’ensemble de test'), draw(P, st, v, H) {
        const F = H.fr();
        P.frame({ x: [0, 1], y: [0, 1], xlabel: F ? 'Risque prédit' : 'Predicted risk', ylabel: F ? 'Fréquence observée' : 'Observed frequency', xfmt: (x) => Math.round(100 * x) + '%', yfmt: (y) => Math.round(100 * y) + '%', title: F ? 'Calibration sur 20 000 patients de test' : 'Calibration on 20 000 test patients' });
        P.line([0, 1], [0, 1], { color: P.col.muted, width: 1, dash: [4, 4] });
        st.ev.forEach((e, k) => {
          const ps = Array.from(e.eta, C.sigmoid), idx = ps.map((_, i) => i).sort((a, b) => ps[a] - ps[b]), B = 10, xs = [], ys = [];
          for (let b = 0; b < B; b++) { const sl = idx.slice(Math.floor(b * idx.length / B), Math.floor((b + 1) * idx.length / B)); xs.push(C.mean(sl.map((i) => ps[i]))); ys.push(C.mean(sl.map((i) => st.T.y[i]))); }
          const col = P.constructor.color(k === 0 ? 7 : k), w = k === st.chosen ? 2.6 : 1.2;
          P.line(xs, ys, { color: col, width: w, label: SHORT[k] + (k === st.chosen ? (F ? ' (choisi)' : ' (chosen)') : '') }); P.dots(xs, ys, { color: col, r: k === st.chosen ? 3.5 : 2 });
        });
        P.legend('left');
      } },
      { aspect: 0.66, alt: L('Test log-loss of each model', 'Perte logarithmique de test de chaque modèle'), draw(P, st, v, H) {
        const F = H.fr(), xs = [1, 2, 3, 4], ys = st.ev.map((e) => e.logloss), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = Math.max(0.004, (hi - lo) * 0.25);
        P.frame({ x: [0.4, 4.6], y: [lo - pad, hi + pad], xticks: xs, xfmt: (x) => SHORT[x - 1] || '', ylabel: F ? 'Perte log (plus bas = mieux)' : 'Log-loss (lower is better)', yfmt: (y) => H.num(y, 3), title: F ? 'Sur l’ensemble de test indépendant' : 'On the independent test set' });
        ys.forEach((y, k) => { P.dots([k + 1], [y], { color: P.constructor.color(k === 0 ? 7 : k), r: k === st.chosen ? 8 : 5 }); P.text(k + 1, y + pad * 0.45, H.num(y, 4), {}); });
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), pv = (p) => (p < 0.001 ? '< ' + H.num(0.001, 3) : H.num(p, 3)), lab = ['M3 vs M0', 'M3 vs M1', 'M3 vs M2'];
      const out = st.tests.map((t, i) => ({ label: (F ? 'Test ' : 'Test ') + lab[i] + ` (${t.df} ${F ? 'ddl' : 'df'})`, value: (t.p < 0.001 ? 'p ' : 'p = ') + pv(t.p), note: 'LR = ' + H.num(t.lr, 2), tone: t.p < 0.05 ? 'bad' : 'ok' }));
      const e = st.ev[st.chosen];
      out.push({ label: F ? 'Choix du test fermé' : 'Closed test chooses', value: SHORT[st.chosen], note: H.T(NAMES[st.chosen]) });
      out.push({ label: F ? 'Calibration du choix sur le test' : 'Test calibration of the choice', value: `${F ? 'intercept' : 'intercept'} ${H.num(e.citl, 2)} · ${F ? 'pente' : 'slope'} ${H.num(e.slope, 2)}`, note: (F ? 'original : ' : 'original: ') + `${H.num(st.ev[0].citl, 2)} · ${H.num(st.ev[0].slope, 2)}` });
      out.push({ label: F ? 'Événements dans l’échantillon' : 'Events in the update sample', value: String(st.events), note: `AUC ${SHORT[st.chosen]} ${H.num(e.auc, 3)}` });
      return out;
    },
    criteria: [
      { id: 'citl', text: L('With a higher baseline risk, let the closed test choose the intercept update, and check that its test calibration intercept is within ±0.1 while the original is off by more than 0.5.', 'Avec un risque de base plus élevé, laissez le test fermé choisir la mise à jour de l’intercept, et vérifiez que son intercept de calibration sur le test est à ±0,1 alors que l’original s’écarte de plus de 0,5.'), test: (st, v) => v.type === 'intercept' && st.chosen === 1 && Math.abs(st.ev[1].citl) <= 0.1 && Math.abs(st.ev[0].citl) > 0.5 },
      { id: 'slope', text: L('When the model is too confident at the new site, find an update sample for which the closed test chooses the slope update and its test slope is between 0.9 and 1.1.', 'Quand le modèle est trop confiant sur le nouveau site, trouvez un échantillon pour lequel le test fermé choisit la mise à jour de la pente, avec une pente de test entre 0,9 et 1,1.'), test: (st, v) => v.type === 'slope' && st.chosen === 2 && st.ev[2].slope >= 0.9 && st.ev[2].slope <= 1.1 },
      { id: 'concept', text: L('When feature 2 stops predicting, see the closed test choose a full revision, and that revision has the lowest test log-loss.', 'Quand la caractéristique 2 ne prédit plus, voyez le test fermé choisir une révision complète, et cette révision avoir la plus faible perte de test.'), test: (st, v) => v.type === 'concept' && st.chosen === 3 && st.best === 3 },
      { id: 'overfit', text: L('With at most 150 patients, find a case where the full revision does worse on the test set than the update the closed test chose.', 'Avec au plus 150 patients, trouvez un cas où la révision complète fait moins bien sur le test que la mise à jour choisie par le test fermé.'), test: (st, v) => v.n <= 150 && st.chosen < 3 && st.ev[3].logloss > st.ev[st.chosen].logloss }
    ],
    notes: {
      en: `<p>A model moved to a new site, or used for years, often needs an update. Four options, from the smallest to the largest (Janssen et al. 2008):</p>
<p><b>M0</b> keeps the original model. <b>M1</b> re-estimates only the intercept, with the original linear predictor as an offset: it corrects a risk that is too high or too low everywhere. <b>M2</b> also re-estimates a slope on the linear predictor, logit p = a + b·LP: it corrects predictions that are too extreme (b &lt; 1) or too timid (b &gt; 1). <b>M3</b> re-estimates every coefficient.</p>
<p>Larger updates fit the update sample better, but they cost more parameters and can overfit. <b>The closed testing procedure</b> of Vergouwe et al. (2017) compares each model with the largest one by a likelihood-ratio test, LR = 2(ℓ₃ − ℓₖ), against a χ² distribution with as many degrees of freedom as the extra parameters:</p>
<span class="eq">M3 vs M0 (3 df) → M3 vs M1 (2 df) → M3 vs M2 (1 df)</span>
<p>It keeps the first, smallest model that is not significantly worse than M3, at the 5% level. The test protects against choosing a large update by chance.</p>
<p>The <b>calibration intercept</b> (with the slope fixed at 1) and the <b>calibration slope</b> on the test set are the measures recommended by Van Calster et al. and Steyerberg et al. Ideal values are 0 and 1; Cox (1958) introduced the idea.</p>
<div class="box">Recalibration does not change the ranking of patients, so the AUC of M1 and M2 equals that of M0. Only a revision can recover discrimination lost because the meaning of a predictor changed. And any update of a certified device must follow its change control plan (station 10).</div>`,
      fr: `<p>Un modèle déplacé vers un nouveau site, ou utilisé pendant des années, a souvent besoin d’une mise à jour. Quatre options, de la plus petite à la plus grande (Janssen et al. 2008) :</p>
<p><b>M0</b> garde le modèle original. <b>M1</b> réestime seulement l’intercept, avec le prédicteur linéaire original comme décalage (« offset ») : il corrige un risque trop haut ou trop bas partout. <b>M2</b> réestime aussi une pente sur le prédicteur linéaire, logit p = a + b·PL : il corrige des prédictions trop extrêmes (b &lt; 1) ou trop timides (b &gt; 1). <b>M3</b> réestime tous les coefficients.</p>
<p>Les grandes mises à jour s’ajustent mieux à l’échantillon, mais elles coûtent plus de paramètres et peuvent surajuster. <b>La procédure de test fermé</b> de Vergouwe et al. (2017) compare chaque modèle au plus grand par un test du rapport de vraisemblance, LR = 2(ℓ₃ − ℓₖ), contre une loi du χ² à autant de degrés de liberté que de paramètres en plus :</p>
<span class="eq">M3 vs M0 (3 ddl) → M3 vs M1 (2 ddl) → M3 vs M2 (1 ddl)</span>
<p>Elle garde le premier modèle, le plus petit, qui n’est pas significativement moins bon que M3, au seuil de 5 %. Le test protège contre le choix d’une grande mise à jour par hasard.</p>
<p>L’<b>intercept de calibration</b> (pente fixée à 1) et la <b>pente de calibration</b> sur l’ensemble de test sont les mesures recommandées par Van Calster et al. et Steyerberg et al. Les valeurs idéales sont 0 et 1 ; Cox (1958) en a introduit l’idée.</p>
<div class="box">La recalibration ne change pas l’ordre des patients : l’AUC de M1 et M2 égale celle de M0. Seule une révision peut récupérer une discrimination perdue parce que le sens d’un prédicteur a changé. Et toute mise à jour d’un dispositif certifié doit suivre son plan de gestion des changements (station 10).</div>`
    },
    refs: ['vergouwe2017', 'janssen2008', 'cox1958', 'vancalster2019', 'steyerberg2010'],
    quiz: [
      { q: L('The model’s predictions are too low everywhere at the new site, but the ranking of patients is fine. Which update is enough?', 'Les prédictions du modèle sont trop basses partout sur le nouveau site, mais l’ordre des patients est bon. Quelle mise à jour suffit ?'),
        options: [L('Re-estimate the intercept only.', 'Réestimer seulement l’intercept.'), L('Revise every coefficient.', 'Réviser tous les coefficients.'), L('Train a new model.', 'Entraîner un nouveau modèle.'), L('No update can help.', 'Aucune mise à jour ne peut aider.')], answer: 0,
        why: L('A shift of the log-odds by a constant is exactly what the intercept update corrects, with one parameter.', 'Un décalage constant du log-odds est exactement ce que corrige la mise à jour de l’intercept, avec un seul paramètre.') },
      { q: L('Why can recalibration not improve the AUC?', 'Pourquoi la recalibration ne peut-elle pas améliorer l’AUC ?'),
        options: [L('It is too small an update.', 'C’est une trop petite mise à jour.'), L('It is a monotone transformation of the score, so the ranking of patients does not change.', 'C’est une transformation monotone du score : l’ordre des patients ne change pas.'), L('Because the AUC ignores the intercept by definition.', 'Parce que l’AUC ignore l’intercept par définition.'), L('It can.', 'Elle le peut.')], answer: 1,
        why: L('The AUC depends only on the order of the scores. With b &gt; 0, a + b·LP keeps that order.', 'L’AUC ne dépend que de l’ordre des scores. Avec b &gt; 0, a + b·PL garde cet ordre.') }
    ],
    faults: [
      { set: { type: 'intercept', n: 100 }, seed: 91,
        report: L('“We had 100 local patients, so we re-estimated all the model’s coefficients to make it fully local. That is always the most accurate option.”', '« Nous avions 100 patients locaux, nous avons donc réestimé tous les coefficients du modèle pour le rendre entièrement local. C’est toujours l’option la plus précise. »'),
        options: [L('Right: local coefficients are always better.', 'Exact : des coefficients locaux sont toujours meilleurs.'), L('With so few events, a full revision is noisy; here only the baseline risk differs and an intercept update is enough and more accurate.', 'Avec si peu d’événements, une révision complète est bruitée ; ici seul le risque de base diffère, et une mise à jour de l’intercept suffit et est plus précise.'), L('They should have used 50 patients.', 'Il fallait utiliser 50 patients.'), L('Revision changes the AUC to 1.', 'La révision porte l’AUC à 1.')], answer: 1,
        why: L('Compare M1 and M3 on the 20 000 test patients: the revision fitted noise in a sample with fewer than 20 events.', 'Comparez M1 et M3 sur les 20 000 patients de test : la révision a ajusté du bruit dans un échantillon d’environ 20 événements.') }
    ],
    export(st, v) {
      const D = (S) => ({ x1: Array.from(S.x1), x2: Array.from(S.x2), lp: Array.from(S.lp), y: Array.from(S.y) });
      return { values: v, update: D(st.U), testSet: D(st.T), lls: st.lls, tests: st.tests, chosen: st.chosen, test: st.ev.map((e) => ({ logloss: e.logloss, brier: e.brier, citl: e.citl, slope: e.slope, auc: e.auc })), betas: st.M.map((m) => m.beta || []), events: st.events };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
