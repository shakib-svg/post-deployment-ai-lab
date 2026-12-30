/* Station 3: estimating accuracy without labels. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  function scenario(type, s) {
    if (type === 'noise') return { c: C.cond({ tau: 1.5 * s }) };
    if (type === 'prev') return { c: C.cond({ pi: 0.10 + 0.40 * s }) };
    if (type === 'casemix') return { c: C.cond(), border: 0.6 * s };   // more borderline cases, same disease biology
    return { c: C.cond(), sub: 0.9 * s };                               // new subtype that looks benign to the model
  }
  function setCase(S, i, x1, x2, y) { S.x1[i] = x1; S.x2[i] = x2; S.y[i] = y; S.lp[i] = C.MODEL.lp(x1, x2); S.p[i] = C.sigmoid(S.lp[i]); S.flag[i] = S.lp[i] >= C.MODEL.lpThr ? 1 : 0; }
  // Draw n cases. 'border': a share of cases near the decision boundary, with the diagnosis drawn from the
  // model's own posterior (pure covariate shift). 'sub': a share of diseased cases centred at (0.2, 0.2).
  function draw(r, n, sc) {
    const S = C.sample(r, n, sc.c);
    for (let i = 0; i < n; i++) {
      if (sc.border && r.u() < sc.border) { const x1 = 1.48 + 0.6 * r.n(), x2 = 1.48 + 0.6 * r.n(); setCase(S, i, x1, x2, r.u() < C.sigmoid(C.MODEL.lp(x1, x2)) ? 1 : 0); }
      else if (sc.sub && S.y[i] && r.u() < sc.sub) setCase(S, i, 0.2 + r.n(), 0.2 + r.n(), 1);
    }
    return S;
  }
  const conf = (S) => Array.from(S.p, (p) => Math.max(p, 1 - p));
  const acc = (S) => { let k = 0; for (let i = 0; i < S.y.length; i++) if ((S.p[i] >= 0.5 ? 1 : 0) === S.y[i]) k++; return k / S.y.length; };
  // ATC threshold: the confidence t such that the share of source cases above t equals the source accuracy.
  function atcThreshold(cs, a) { const s = Float64Array.from(cs).sort(); const k = Math.round((1 - a) * s.length); return k <= 0 ? -Infinity : s[k - 1]; }
  LAB.def({
    id: 's3', seed: 31,
    group: L('When the world changes', 'Quand le monde change'),
    title: L('Estimating accuracy before the labels arrive', 'Estimer l’exactitude avant les étiquettes'),
    message: L('The model’s own confidence can predict its accuracy on new data, but only for some kinds of change.',
      'La confiance du modèle peut prédire son exactitude sur de nouvelles données, mais seulement pour certains types de changement.'),
    task: L('Compare three label-free estimates with the true accuracy under four kinds of change. Find where the mean confidence is right, where ATC is right, and where every estimate is confidently wrong.',
      'Comparez trois estimations sans étiquettes avec l’exactitude réelle. Trouvez un changement où l’estimation par seuil de confiance (ATC) reste à moins d’un point de la vérité, puis un changement où toutes les estimations se trompent avec assurance.'),
    controls: [
      { id: 'type', type: 'select', label: L('Type of change', 'Type de changement'), value: 'casemix', options: [
        { value: 'casemix', label: L('More borderline cases (case mix)', 'Plus de cas limites (recrutement)') },
        { value: 'noise', label: L('Noisier images (feature 1)', 'Images plus bruitées (caractéristique 1)') },
        { value: 'prev', label: L('Higher prevalence', 'Prévalence plus élevée') },
        { value: 'subtype', label: L('A new subtype of the disease', 'Un nouveau sous-type de la maladie') }] },
      { id: 's', type: 'range', label: L('Size of the change', 'Ampleur du changement'), min: 0, max: 1, step: 0.05, value: 0.6 },
      { id: 'n', type: 'range', label: L('Studies in the new month', 'Examens du nouveau mois'), min: 500, max: 5000, step: 500, value: 2000 },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const src = draw(C.rng(303), 2000, { c: C.cond() });             // labelled acceptance-test set
      const tgt = draw(C.rng(3000 + ctx.seed), v.n, scenario(v.type, v.s));
      const cs = conf(src), ct = conf(tgt), aS = acc(src), aT = acc(tgt);
      const t = atcThreshold(cs, aS);
      const atc = ct.filter((c) => c > t).length / ct.length;
      const ac = C.mean(ct), doc = aS - (C.mean(cs) - C.mean(ct));
      return { cs, ct, aS, aT, t, atc, ac, doc, src, tgt };
    },
    charts: [
      { aspect: 0.66, alt: L('True and estimated accuracy', 'Exactitude réelle et estimée'), draw(P, st, v, H) {
        const vals = [st.aT, st.ac, st.doc, st.atc], lo = Math.max(0, Math.min.apply(null, vals) - 0.05), hi = Math.min(1, Math.max.apply(null, vals) + 0.03);
        P.frame({ x: [0.4, 4.6], y: [lo, hi], xticks: [1, 2, 3, 4], xfmt: (x) => ['', H.fr() ? 'Vraie' : 'True', H.fr() ? 'Confiance moy.' : 'Mean conf.', 'DOC', 'ATC'][x], ylabel: H.fr() ? 'Exactitude' : 'Accuracy', yfmt: (y) => H.num(100 * y, 0) + '%', title: H.fr() ? 'Exactitude du nouveau mois' : 'Accuracy in the new month' });
        vals.forEach((x, i) => { P.bars([i + 1], [x], 0.6, { color: P.constructor.color(i === 0 ? 7 : i) }); P.text(i + 1, x + (hi - lo) * 0.04, H.num(100 * x, 1), { bold: true }); });
        P.hline(st.aT, { color: P.col.ink });
      } },
      { aspect: 0.66, alt: L('Confidence distributions', 'Distributions de la confiance'), draw(P, st, v, H) {
        P.frame({ x: [0.5, 1], y: [0, 22], xlabel: H.fr() ? 'Confiance max(p, 1 − p)' : 'Confidence max(p, 1 − p)', ylabel: H.fr() ? 'Densité' : 'Density', title: H.fr() ? 'Confiance : référence et nouveau mois' : 'Confidence: reference and new month' });
        P.hist(st.cs, 0.5, 1, 40, { color: P.constructor.color(7), density: true, label: H.fr() ? 'Test d’acceptation' : 'Acceptance test' });
        P.hist(st.ct, 0.5, 1, 40, { color: P.constructor.color(2), density: true, label: H.fr() ? 'Nouveau mois' : 'New month' });
        if (isFinite(st.t)) P.vline(st.t, { color: P.constructor.color(3), text: H.fr() ? 'seuil ATC' : 'ATC threshold' });
        P.legend('left');
      } }
    ],
    readouts(st, v, H) {
      const e = (x) => ({ value: H.pct(x), note: (H.fr() ? 'erreur ' : 'error ') + H.pp(x - st.aT), tone: Math.abs(x - st.aT) <= 0.01 ? 'ok' : Math.abs(x - st.aT) >= 0.03 ? 'bad' : 'warn' });
      return [
        { label: H.fr() ? 'Exactitude au test d’acceptation' : 'Accuracy at the acceptance test', value: H.pct(st.aS) },
        { label: H.fr() ? 'Exactitude réelle du nouveau mois' : 'True accuracy in the new month', value: H.pct(st.aT), note: H.pp(st.aT - st.aS) },
        Object.assign({ label: H.fr() ? 'Confiance moyenne (AC)' : 'Mean confidence (AC)' }, e(st.ac)),
        Object.assign({ label: H.fr() ? 'Différence de confiance (DOC)' : 'Difference of confidence (DOC)' }, e(st.doc)),
        Object.assign({ label: H.fr() ? 'Seuil de confiance (ATC)' : 'Thresholded confidence (ATC)' }, e(st.atc))
      ];
    },
    criteria: [
      { id: 'calib', text: L('Change the case mix so that accuracy falls by at least 3 points while the mean confidence stays within 1 point of the truth.', 'Changez le recrutement pour que l\u2019exactitude baisse d\u2019au moins 3 points, alors que la confiance moyenne reste à moins d\u2019un point de la vérité.'), test: (st, v) => v.type === 'casemix' && st.aT <= st.aS - 0.03 && Math.abs(st.ac - st.aT) <= 0.01 },
      { id: 'atc', text: L('Make the images noisier so that accuracy falls by at least 2 points, ATC stays within 1 point, and the mean confidence is off by more than 1 point.', 'Rendez les images plus bruitées pour que l\u2019exactitude baisse d\u2019au moins 2 points, qu\u2019ATC reste à moins d\u2019un point et que la confiance moyenne se trompe de plus d\u2019un point.'), test: (st, v) => v.type === 'noise' && st.aT <= st.aS - 0.02 && Math.abs(st.atc - st.aT) <= 0.01 && Math.abs(st.ac - st.aT) > 0.01 },
      { id: 'blind', text: L('Find a change where accuracy falls by at least 3 points and every estimate overstates it by at least 4 points.', 'Trouvez un changement où l\u2019exactitude baisse d\u2019au moins 3 points et où toutes les estimations la surestiment d\u2019au moins 4 points.'), test: (st) => st.aT <= st.aS - 0.03 && [st.ac, st.doc, st.atc].every((x) => x - st.aT >= 0.04) }
    ],
    notes: {
      en: `<p>Accuracy here is the share of studies classified correctly when the model says “disease” for a probability of 50% or more. The model\u2019s <b>confidence</b> in a study is max(p, 1 − p).</p>
<p><b>Mean confidence (AC)</b> averages the confidence. It equals the expected accuracy whenever the model is calibrated on the new data.</p>
<p><b>Difference of confidence (DOC)</b> takes the accuracy measured at the acceptance test and subtracts the fall in mean confidence.</p>
<p><b>Average thresholded confidence (ATC)</b>, proposed by Garg et al., picks on the labelled acceptance-test set the confidence threshold t above which the share of studies equals the accuracy there. On the new month it predicts</p>
<span class="eq">accuracy ≈ share of new studies with confidence &gt; t</span>
<p><b>No estimate wins everywhere.</b> If only the case mix changes (more borderline studies, same biology), this model stays calibrated, so the mean confidence is right, while ATC, whose threshold was fitted on another mix, is too pessimistic. If the images get noisier, the model trusts feature 1 too much and becomes overconfident; ATC then tracks the truth better. If the disease itself changes, as with a subtype whose lesions look benign to this model, the model stays confident while it is wrong and every confidence-based estimate is blind. A change of prevalence also fools them: each study looks familiar, but diseased studies are the hard ones.</p>
<div class="box">Garg et al. show that no method can predict accuracy under every possible shift without labels. Label-free estimates are early warnings; write down their assumptions in the monitoring plan and check them against confirmed diagnoses.</div>`,
      fr: `<p>L\u2019exactitude est ici la part d\u2019examens bien classés quand le modèle répond « malade » pour une probabilité de 50 % ou plus. La <b>confiance</b> du modèle pour un examen vaut max(p, 1 − p).</p>
<p><b>La confiance moyenne (AC)</b> fait la moyenne des confiances. Elle égale l\u2019exactitude attendue tant que le modèle reste calibré sur les nouvelles données.</p>
<p><b>La différence de confiance (DOC)</b> part de l\u2019exactitude mesurée au test d\u2019acceptation et retranche la baisse de la confiance moyenne.</p>
<p><b>Le seuil de confiance moyen (ATC)</b>, proposé par Garg et al., choisit sur l\u2019ensemble étiqueté du test d\u2019acceptation le seuil de confiance t au-dessus duquel la part des examens égale l\u2019exactitude. Sur le nouveau mois, il prédit</p>
<span class="eq">exactitude ≈ part des nouveaux examens de confiance &gt; t</span>
<p><b>Aucune estimation ne gagne partout.</b> Si seul le recrutement change (plus de cas limites, même biologie), ce modèle reste calibré : la confiance moyenne est juste, alors qu\u2019ATC, dont le seuil a été ajusté sur un autre recrutement, est trop pessimiste. Si les images deviennent plus bruitées, le modèle se fie trop à la caractéristique 1 et devient trop confiant ; ATC suit alors mieux la vérité. Si la maladie elle-même change, comme avec un sous-type dont les lésions paraissent bénignes à ce modèle, le modèle reste confiant alors qu\u2019il se trompe, et toute estimation fondée sur la confiance est aveugle. Un changement de prévalence les trompe aussi : chaque examen paraît familier, mais ce sont les malades qui sont difficiles.</p>
<div class="box">Garg et al. montrent qu\u2019aucune méthode ne peut prédire l\u2019exactitude sans étiquettes pour tous les changements possibles. Les estimations sans étiquettes sont des signaux d\u2019alerte ; écrivez leurs hypothèses dans le plan de surveillance et vérifiez-les sur des diagnostics confirmés.</div>`
    },
    refs: ['garg2022', 'guo2017', 'morenotorres2012', 'sahiner2023'],
    quiz: [
      { q: L('Why can no confidence-based method detect a new subtype that the model confidently misclassifies?', 'Pourquoi aucune méthode fondée sur la confiance ne peut-elle détecter un nouveau sous-type que le modèle classe mal avec assurance ?'),
        options: [L('Because the sample is too small.', 'Parce que l’échantillon est trop petit.'), L('Because these cases look like familiar, confidently healthy cases: the error is invisible in the model’s outputs.', 'Parce que ces cas ressemblent à des cas sains familiers, classés avec assurance : l’erreur est invisible dans les sorties du modèle.'), L('Because ATC uses the wrong threshold.', 'Parce qu’ATC utilise un mauvais seuil.'), L('It can, with more months of data.', 'Elle le peut, avec plus de mois de données.')], answer: 1,
        why: L('The relation between inputs and diagnosis has changed (concept shift). Only labels reveal it.', 'La relation entre entrées et diagnostic a changé (changement de concept). Seules les étiquettes le révèlent.') },
      { q: L('How is the ATC threshold chosen?', 'Comment le seuil d’ATC est-il choisi ?'),
        options: [L('At 50% confidence.', 'À 50 % de confiance.'), L('On labelled reference data, so that the share of cases above it equals the reference accuracy.', 'Sur des données de référence étiquetées, pour que la part des cas au-dessus égale l’exactitude de référence.'), L('On the new month’s labels.', 'Sur les étiquettes du nouveau mois.'), L('So that sensitivity is 90%.', 'Pour obtenir 90 % de sensibilité.')], answer: 1,
        why: L('It is fitted once on data where the accuracy is known, then applied to unlabelled data.', 'Il est ajusté une fois sur des données dont l’exactitude est connue, puis appliqué aux données non étiquetées.') }
    ],
    faults: [
      { set: { type: 'subtype', s: 1, n: 2000 },
        report: L('“Our label-free estimate (ATC) predicts an accuracy of about 96% this month, even higher than at the acceptance test. No need to wait for the pathology results.”', '« Notre estimation sans étiquettes (ATC) prédit une exactitude d’environ 96 % ce mois-ci, encore plus qu’au test d’acceptation. Inutile d’attendre les résultats d’anatomopathologie. »'),
        options: [L('Right: ATC is a validated method.', 'Exact : ATC est une méthode validée.'), L('ATC assumes the model is unsure where it is wrong; a new subtype that looks benign breaks that assumption.', 'ATC suppose que le modèle doute là où il se trompe ; un nouveau sous-type qui paraît bénin brise cette hypothèse.'), L('ATC always underestimates accuracy.', 'ATC sous-estime toujours l’exactitude.'), L('The month is too short.', 'Le mois est trop court.')], answer: 1,
        why: L('Here 90% of the diseased cases belong to a new subtype. The true accuracy fell by about 4 points, to 89%, but the model is confident on those cases, so ATC sees nothing.', 'Ici 90 % des malades appartiennent à un nouveau sous-type. L’exactitude réelle a baissé d’environ 4 points, à 89 %, mais le modèle est confiant sur ces cas : ATC ne voit rien.') }
    ],
    export(st, v) { return { values: v, src: { p: Array.from(st.src.p), y: Array.from(st.src.y) }, tgt: { p: Array.from(st.tgt.p), y: Array.from(st.tgt.y) }, aS: st.aS, aT: st.aT, t: st.t, atc: st.atc, ac: st.ac, doc: st.doc }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
