/* Station 1: a new scanner and a silent failure. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const MONTHS = 24;
  LAB.def({
    id: 's1', seed: 11,
    group: L('When the world changes', 'Quand le monde change'),
    title: L('A new scanner, and nobody notices', 'Un nouveau scanner, et personne ne s’en aperçoit'),
    message: L('A model can lose sensitivity after a change in the image chain while the usual dashboard stays green.',
      'Un modèle peut perdre de la sensibilité après un changement dans la chaîne d’image, alors que le tableau de bord habituel reste vert.'),
    task: L('Replace the scanner with one that gives less contrast and more noise. Find a setting where sensitivity falls by 10 points or more while the share of flagged studies hardly moves. Then switch on the input monitor and see whether it notices.',
      'Remplacez le scanner par un appareil qui donne moins de contraste et plus de bruit. Trouvez un réglage où la sensibilité baisse d’au moins 10 points alors que la part d’examens signalés bouge à peine. Activez ensuite le moniteur des entrées et regardez s’il s’en aperçoit.'),
    controls: [
      { id: 'a', type: 'range', label: L('Contrast gain of the new scanner (feature 1)', 'Gain de contraste du nouveau scanner (caractéristique 1)'), min: 0.4, max: 1.4, step: 0.05, value: 1 },
      { id: 'delta', type: 'range', label: L('Offset of feature 1', 'Décalage de la caractéristique 1'), min: -1.5, max: 1.5, step: 0.05, value: 0 },
      { id: 'tau', type: 'range', label: L('Extra noise on feature 1 (SD)', 'Bruit ajouté sur la caractéristique 1 (écart-type)'), min: 0, max: 1.5, step: 0.05, value: 0 },
      { id: 'month', type: 'range', label: L('Month of the scanner change', 'Mois du changement de scanner'), min: 3, max: 21, step: 1, value: 10 },
      { id: 'n', type: 'range', label: L('Studies per month', 'Examens par mois'), min: 100, max: 2000, step: 100, value: 600 },
      { id: 'truth', type: 'toggle', label: L('Show the truth (needs confirmed diagnoses)', 'Montrer la vérité (diagnostics confirmés nécessaires)'), value: false },
      { id: 'monitor', type: 'toggle', label: L('Input monitor: KS test on feature 1 each month', 'Moniteur des entrées : test KS sur la caractéristique 1 chaque mois'), value: false },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const before = C.cond(), after = C.cond({ a: v.a, delta: v.delta, tau: v.tau });
      const mb = C.REF, ma = C.metrics(after);
      const r = C.rng(1000 + ctx.seed);
      const ref = C.sample(C.rng(77), 1000, before);              // acceptance-test sample, fixed
      const months = [];
      for (let k = 1; k <= MONTHS; k++) {
        const c = k < v.month ? before : after, s = C.sample(r, v.n, c), q = C.counts(s);
        const ks = C.ks2(s.x1, ref.x1);
        months.push({ k, changed: k >= v.month, n: q.n, tp: q.tp, fn: q.fn, fp: q.fp, tn: q.tn, flag: q.flag, sens: q.sens, meanP: C.mean(s.p), ksD: ks.D, ksP: ks.p, alarm: ks.p < 0.01, x1: k === v.month ? Array.from(s.x1) : null });
      }
      const firstAlarm = (months.find((m) => m.changed && m.alarm) || {}).k || null;
      const falseAlarms = months.filter((m) => !m.changed && m.alarm).length;
      return { mb, ma, months, ref, firstAlarm, falseAlarms, cur: months[v.month - 1] };
    },
    charts: [
      { wide: true, aspect: 0.38, alt: L('Monthly dashboard', 'Tableau de bord mensuel'), draw(P, st, v, H) {
        const ks = st.months.map((m) => m.k);
        P.frame({ x: [0.5, MONTHS + 0.5], y: [0, 100], xlabel: H.fr() ? 'Mois après la mise en service' : 'Month after go-live', ylabel: '%', title: H.fr() ? 'Ce que voit l’équipe chaque mois' : 'What the team sees each month' });
        P.vband(v.month - 0.5, MONTHS + 0.5, { color: P.constructor.color(2) });
        P.vline(v.month - 0.5, { color: P.constructor.color(2), text: H.fr() ? 'nouveau scanner' : 'new scanner' });
        P.line(ks, st.months.map((m) => 100 * m.flag), { color: P.constructor.color(1), label: H.fr() ? 'Examens signalés' : 'Studies flagged' });
        P.line(ks, st.months.map((m) => 100 * m.meanP), { color: P.constructor.color(5), dash: [6, 3], label: H.fr() ? 'Probabilité moyenne prédite' : 'Mean predicted probability' });
        if (v.truth) {
          const ci = st.months.map((m) => C.wilson(m.tp, m.tp + m.fn));
          P.errbars(ks, ci.map((c) => 100 * c[0]), ci.map((c) => 100 * c[1]), { color: P.constructor.color(2) });
          P.line(ks, st.months.map((m) => 100 * m.sens), { color: P.constructor.color(2), width: 2.5, label: H.fr() ? 'Sensibilité (vérité)' : 'Sensitivity (truth)' });
        }
        if (v.monitor) st.months.forEach((m) => { if (m.alarm) P.text(m.k, 96, '▲', { color: P.constructor.color(2), bold: true }); });
        if (v.monitor) P.text(0.8, 96, H.fr() ? 'alarme KS' : 'KS alarm', { align: 'left', color: P.constructor.color(2) });
        P.legend('left', 0.4);
      } },
      { aspect: 0.62, alt: L('Score distributions', 'Distributions des scores'), draw(P, st, v, H) {
        const xs = []; for (let x = -10; x <= 6; x += 0.05) xs.push(x);
        P.frame({ x: [-10, 6], y: [0, 0.22], xlabel: H.fr() ? 'Score du modèle (logit de la probabilité)' : 'Model score (logit of the probability)', ylabel: H.fr() ? 'Densité' : 'Density', title: H.fr() ? 'Scores avant (tirets) et après' : 'Scores before (dashed) and after' });
        const dens = (d) => xs.map((x) => C.phi((x - d.mean) / d.sd) / d.sd);
        const b0 = C.scoreDist(C.cond(), 0), b1 = C.scoreDist(C.cond(), 1), ca = C.cond({ a: v.a, delta: v.delta, tau: v.tau });
        const a0 = C.scoreDist(ca, 0), a1 = C.scoreDist(ca, 1);
        P.line(xs, dens(b0), { color: P.constructor.color(1), dash: [5, 4], width: 1.5 });
        P.line(xs, dens(b1), { color: P.constructor.color(2), dash: [5, 4], width: 1.5 });
        P.line(xs, dens(a0), { color: P.constructor.color(1), label: H.fr() ? 'Sans la maladie' : 'Without the disease' });
        P.line(xs, dens(a1), { color: P.constructor.color(2), label: H.fr() ? 'Avec la maladie' : 'With the disease' });
        P.vline(C.MODEL.lpThr, { color: P.col.ink, text: H.fr() ? 'seuil' : 'threshold' });
        P.legend('left');
      } },
      { aspect: 0.62, alt: L('Feature 1 distribution', 'Distribution de la caractéristique 1'), draw(P, st, v, H) {
        P.frame({ x: [-5, 6], y: [0, 0.6], xlabel: H.fr() ? 'Caractéristique 1 (contraste de la lésion)' : 'Feature 1 (lesion contrast)', ylabel: H.fr() ? 'Densité' : 'Density', title: H.fr() ? 'Entrée : référence et mois du changement' : 'Input: reference and month of change' });
        P.hist(st.ref.x1, -5, 6, 44, { color: P.constructor.color(7), density: true, label: H.fr() ? 'Test d’acceptation' : 'Acceptance test' });
        P.hist(st.cur.x1, -5, 6, 44, { color: P.constructor.color(2), density: true, label: (H.fr() ? 'Mois ' : 'Month ') + v.month });
        P.legend();
      } }
    ],
    readouts(st, v, H) {
      const ds = st.ma.sens - st.mb.sens, df = st.ma.flag - st.mb.flag;
      const out = [
        { label: H.fr() ? 'Sensibilité avant → après' : 'Sensitivity before → after', value: `${H.pct(st.mb.sens)} → ${H.pct(st.ma.sens)}`, note: H.pp(ds), tone: ds <= -0.10 ? 'bad' : ds <= -0.03 ? 'warn' : '' },
        { label: H.fr() ? 'Spécificité avant → après' : 'Specificity before → after', value: `${H.pct(st.mb.spec)} → ${H.pct(st.ma.spec)}` },
        { label: H.fr() ? 'Examens signalés avant → après' : 'Studies flagged before → after', value: `${H.pct(st.mb.flag)} → ${H.pct(st.ma.flag)}`, note: H.pp(df), tone: Math.abs(df) < 0.02 ? 'ok' : 'warn' },
        { label: H.fr() ? 'AUC avant → après' : 'AUC before → after', value: `${H.num(st.mb.auc, 3)} → ${H.num(st.ma.auc, 3)}` },
        { label: H.fr() ? 'Probabilité moyenne prédite' : 'Mean predicted probability', value: `${H.pct(st.mb.meanP)} → ${H.pct(st.ma.meanP)}`, note: H.fr() ? 'prévalence réelle 10 %' : 'true prevalence 10%' }
      ];
      if (v.monitor) out.push({ label: H.fr() ? 'Moniteur des entrées' : 'Input monitor', value: st.firstAlarm ? (H.fr() ? 'alarme au mois ' : 'alarm in month ') + st.firstAlarm : (H.fr() ? 'aucune alarme' : 'no alarm'), note: (H.fr() ? 'fausses alarmes avant le changement : ' : 'false alarms before the change: ') + st.falseAlarms, tone: st.firstAlarm ? 'ok' : 'warn' });
      return out;
    },
    criteria: [
      { id: 'drop', text: L('Sensitivity falls by at least 10 points after the change.', 'La sensibilité baisse d’au moins 10 points après le changement.'), test: (st) => st.ma.sens - st.mb.sens <= -0.10 },
      { id: 'silent', text: L('…while the share of flagged studies changes by less than 2 points: a silent failure.', '…alors que la part d’examens signalés varie de moins de 2 points : une défaillance silencieuse.'), test: (st) => st.ma.sens - st.mb.sens <= -0.10 && Math.abs(st.ma.flag - st.mb.flag) < 0.02 },
      { id: 'caught', text: L('The input monitor catches such a silent failure in the very month of the change.', 'Le moniteur des entrées détecte une telle défaillance silencieuse dès le mois du changement.'), test: (st, v) => v.monitor && st.ma.sens - st.mb.sens <= -0.10 && Math.abs(st.ma.flag - st.mb.flag) < 0.02 && st.firstAlarm === v.month },
      { id: 'missed', text: L('Find a silent failure that the input monitor misses for at least three months.', 'Trouvez une défaillance silencieuse que le moniteur des entrées manque pendant au moins trois mois.'), test: (st, v) => v.monitor && st.ma.sens - st.mb.sens <= -0.10 && Math.abs(st.ma.flag - st.mb.flag) < 0.02 && v.month <= MONTHS - 3 && (st.firstAlarm === null || st.firstAlarm >= v.month + 3) }
    ],
    notes: {
      en: `<p>The deployed model reads two features measured on each study: feature 1 (contrast of the lesion) and feature 2 (irregularity of its shape). At the acceptance test the model was exactly calibrated and flagged a study when its probability reached ${'6.5'}%, the threshold chosen for 90% sensitivity.</p>
<p>A new scanner, a new reconstruction kernel or a new dose protocol changes how feature 1 is measured, not the disease. Here it is modelled as</p>
<span class="eq">x₁′ = a·x₁ + δ + ε,&nbsp;&nbsp; ε ~ N(0, τ²)</span>
<p>Lower contrast (a &lt; 1) moves the diseased cases towards the healthy ones, and noise (τ &gt; 0) widens both groups. Because 90% of studies are healthy, the flag rate is driven mostly by false positives. Extra noise creates false positives while lower contrast removes true positives, so the two effects can cancel in the flag rate: the volume, the flag rate and the mean probability all look normal while true findings are missed.</p>
<p>All the numbers in the readouts are exact for this binormal model: with a linear score s = w·x, the score of each class stays normal, so sensitivity, specificity and AUC follow from the normal distribution function. The monthly curves are simulated studies drawn from the same model.</p>
<p>This is not theoretical. A widely deployed sepsis model, externally validated by Wong et al. on 38 455 hospitalisations, had an AUC of 0.63: it missed 67% of sepsis cases while alerting on 18% of hospitalisations. Finlayson et al. describe a sepsis model that had to be deactivated in April 2020 because of spurious alerting after the patient population changed with COVID-19.</p>
<div class="box">The input monitor compares the distribution of feature 1 each month with the acceptance-test sample (two-sample Kolmogorov–Smirnov test, alarm when p &lt; 0.01). It does not need diagnoses. It is not a guarantee: a change that keeps the marginal distribution of the inputs almost the same, here less contrast compensated by noise, can pass unseen.</div>
<p>In practice: a model that predicted hip fractures was found to rely on the scanner model and the technicians, and routine software updates can make models malfunction (Finlayson et al. 2021). In a study of retinal images, only some shift detectors noticed changes in image quality and patient mix at realistic sample sizes (Koch et al. 2024).</p>`,
      fr: `<p>Le modèle déployé lit deux caractéristiques mesurées sur chaque examen : la caractéristique 1 (contraste de la lésion) et la caractéristique 2 (irrégularité de sa forme). Au test d’acceptation, il était parfaitement calibré et signalait un examen dès que sa probabilité atteignait 6,5 %, le seuil choisi pour une sensibilité de 90 %.</p>
<p>Un nouveau scanner, un nouveau noyau de reconstruction ou un nouveau protocole de dose change la façon de mesurer la caractéristique 1, pas la maladie. Ici, on le modélise par</p>
<span class="eq">x₁′ = a·x₁ + δ + ε,&nbsp;&nbsp; ε ~ N(0, τ²)</span>
<p>Un contraste plus faible (a &lt; 1) rapproche les malades des sains, et le bruit (τ &gt; 0) élargit les deux groupes. Comme 90 % des examens sont sains, le taux de signalement dépend surtout des faux positifs. Le bruit crée des faux positifs pendant que la baisse de contraste supprime des vrais positifs : les deux effets peuvent s’annuler. Le volume, le taux de signalement et la probabilité moyenne semblent normaux, alors que de vraies lésions sont manquées.</p>
<p>Les valeurs affichées sont exactes pour ce modèle binormal : avec un score linéaire s = w·x, le score de chaque classe reste normal, et la sensibilité, la spécificité et l’AUC se déduisent de la fonction de répartition normale. Les courbes mensuelles sont des examens simulés à partir du même modèle.</p>
<p>Ce n\u2019est pas théorique. Un modèle de sepsis largement déployé, validé de façon externe par Wong et al. sur 38 455 hospitalisations, avait une AUC de 0,63 : il manquait 67 % des sepsis tout en déclenchant des alertes pour 18 % des hospitalisations. Finlayson et al. décrivent un modèle de sepsis désactivé en avril 2020 à cause d\u2019alertes erronées, après un changement de la population liée à la COVID-19.</p>
<div class="box">Le moniteur des entrées compare chaque mois la distribution de la caractéristique 1 avec l’échantillon du test d’acceptation (test de Kolmogorov–Smirnov à deux échantillons, alarme si p &lt; 0,01). Il n’a pas besoin des diagnostics. Ce n’est pas une garantie : un changement qui laisse presque intacte la distribution des entrées, ici moins de contraste compensé par du bruit, peut passer inaperçu.</div>
<p>En pratique : un modèle qui prédisait les fractures de hanche s’appuyait sur le modèle du scanner et sur les manipulateurs, et une simple mise à jour logicielle peut dérégler un modèle (Finlayson et al. 2021). Sur des images de rétine, seuls certains détecteurs de dérive repéraient les changements de qualité d’image et de population avec des effectifs réalistes (Koch et al. 2024).</p>`
    },
    refs: ['finlayson2021', 'wong2021', 'koch2024', 'zech2018', 'sahiner2023', 'massey1951'],
    quiz: [
      { q: L('After a scanner change, the share of flagged studies is unchanged. What can you conclude?', 'Après un changement de scanner, la part d’examens signalés est inchangée. Que pouvez-vous conclure ?'),
        options: [L('The sensitivity is unchanged.', 'La sensibilité est inchangée.'), L('Nothing about sensitivity: fewer true positives can be offset by more false positives.', 'Rien sur la sensibilité : moins de vrais positifs peuvent être compensés par plus de faux positifs.'), L('The model is now better calibrated.', 'Le modèle est maintenant mieux calibré.'), L('The prevalence has changed.', 'La prévalence a changé.')],
        answer: 1, why: L('With 90% healthy studies, the flag rate is dominated by false positives. It can stay flat while true positives are lost.', 'Avec 90 % d’examens sains, le taux de signalement dépend surtout des faux positifs. Il peut rester stable pendant que des vrais positifs sont perdus.') },
      { q: L('Why can an input monitor work without any confirmed diagnosis?', 'Pourquoi un moniteur des entrées peut-il fonctionner sans aucun diagnostic confirmé ?'),
        options: [L('It compares the distribution of the inputs with a reference sample.', 'Il compare la distribution des entrées avec un échantillon de référence.'), L('It estimates the sensitivity directly.', 'Il estime directement la sensibilité.'), L('It retrains the model each month.', 'Il réentraîne le modèle chaque mois.'), L('It uses the radiologist’s report.', 'Il utilise le compte rendu du radiologue.')],
        answer: 0, why: L('It tests whether the inputs still look like the acceptance-test data. A change in the inputs is a warning, not a measure of performance.', 'Il vérifie si les entrées ressemblent encore aux données du test d’acceptation. Un changement des entrées est un signal d’alerte, pas une mesure de performance.') },
      { q: L('A pure offset of feature 1 (a = 1, τ = 0) changes which of these?', 'Un simple décalage de la caractéristique 1 (a = 1, τ = 0) change lequel de ces indicateurs ?'),
        options: [L('Only the AUC.', 'Seulement l’AUC.'), L('The sensitivity and specificity at the fixed threshold, but not the AUC.', 'La sensibilité et la spécificité au seuil fixé, mais pas l’AUC.'), L('Nothing at all.', 'Rien du tout.'), L('Only the prevalence.', 'Seulement la prévalence.')],
        answer: 1, why: L('An offset moves both classes by the same amount: their separation, and so the AUC, is unchanged, but the fixed threshold now cuts them at a different place.', 'Un décalage déplace les deux classes de la même quantité : leur séparation, donc l’AUC, ne change pas, mais le seuil fixe les coupe maintenant ailleurs.') }
    ],
    faults: [
      { set: { a: 0.45, delta: 0, tau: 0.85, month: 10, n: 600, truth: false, monitor: false },
        report: L('“Since the new scanner was installed in month 10, the number of studies, the flag rate and the mean probability are all stable. The model is performing as at the acceptance test.”', '« Depuis l’installation du nouveau scanner au mois 10, le nombre d’examens, le taux de signalement et la probabilité moyenne sont stables. Le modèle fonctionne comme au test d’acceptation. »'),
        options: [L('Nothing: stable indicators mean stable performance.', 'Rien : des indicateurs stables signifient une performance stable.'), L('None of these indicators measures sensitivity; lost true positives can be hidden by new false positives.', 'Aucun de ces indicateurs ne mesure la sensibilité ; des vrais positifs perdus peuvent être masqués par de nouveaux faux positifs.'), L('The sample is too large to show a change.', 'L’échantillon est trop grand pour montrer un changement.'), L('The threshold should have been lowered first.', 'Il fallait d’abord baisser le seuil.')],
        answer: 1, why: L('Switch on “Show the truth”: sensitivity has fallen by about 14 points, although the flag rate moved by less than 2 points.', 'Activez « Montrer la vérité » : la sensibilité a baissé d’environ 14 points, alors que le taux de signalement a bougé de moins de 2 points.') },
      { set: { a: 1, delta: 0.8, tau: 0, month: 8, n: 600, truth: true, monitor: true },
        report: L('“The input monitor raised an alarm in month 8. Since the AUC is unchanged, the alarm is a false alarm and can be ignored.”', '« Le moniteur des entrées a déclenché une alarme au mois 8. Comme l’AUC est inchangée, c’est une fausse alarme et on peut l’ignorer. »'),
        options: [L('Correct: the AUC is the only metric that matters.', 'Exact : l’AUC est le seul indicateur qui compte.'), L('The AUC is unchanged, but at the fixed threshold specificity and the flag rate have changed: the operating point has moved.', 'L’AUC est inchangée, mais au seuil fixé la spécificité et le taux de signalement ont changé : le point de fonctionnement a bougé.'), L('The monitor is wrong because the prevalence is the same.', 'Le moniteur se trompe car la prévalence est la même.'), L('The AUC must have dropped.', 'L’AUC a forcément baissé.')],
        answer: 1, why: L('An offset leaves the ranking of cases, hence the AUC, intact. But the clinic uses one threshold, and there the flag rate rises by about 18 points (from 27% to 45%): many more studies reach the priority list.', 'Un décalage laisse intact le classement des cas, donc l’AUC. Mais la clinique utilise un seuil, et à ce seuil le taux de signalement augmente d’environ 18 points (de 27 % à 45 %) : beaucoup plus d’examens arrivent dans la liste prioritaire.') }
    ],
    export(st, v) {
      return { values: v, ref: st.mb, after: st.ma, model: C.MODEL, months: st.months.map((m) => ({ k: m.k, n: m.n, tp: m.tp, fn: m.fn, fp: m.fp, tn: m.tn, ksD: m.ksD, ksP: m.ksP })), refX1: Array.from(st.ref.x1), monthX1: st.cur.x1, firstAlarm: st.firstAlarm };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
