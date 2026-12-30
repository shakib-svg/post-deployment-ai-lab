/* Station 4: labels that arrive late. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const MONTHS = 24;
  const driftCond = (type) => (type === 'fp' ? C.cond({ delta: 0.8 }) : C.cond({ a: 0.3 }));
  function rate(a, b) { return a + b > 0 ? a / (a + b) : NaN; }
  LAB.def({
    id: 's4', seed: 41,
    group: L('Measuring with confirmed diagnoses', 'Mesurer avec des diagnostics confirmés'),
    title: L('Labels that arrive late', 'Des étiquettes qui arrivent tard'),
    message: L('A cancer is confirmed by biopsy within weeks, but the absence of cancer is confirmed only by a normal follow-up a year later. What you can measure today is incomplete, and biased.',
      'Un cancer est confirmé par biopsie en quelques semaines, mais l’absence de cancer n’est confirmée que par un contrôle normal un an plus tard. Ce qu’on peut mesurer aujourd’hui est incomplet, et biaisé.'),
    task: L('Move “today” along the timeline. With a drift that adds false positives, find out when the fall in specificity first becomes visible. Then switch to a drift that misses cancers and see how fast it shows. Watch what happens to the measured positive predictive value.',
      'Déplacez « aujourd’hui » sur la ligne du temps. Avec une dérive qui ajoute des faux positifs, trouvez quand la baisse de spécificité devient visible. Passez ensuite à une dérive qui manque des cancers et regardez à quelle vitesse elle apparaît. Observez ce que devient la valeur prédictive positive mesurée.'),
    controls: [
      { id: 'type', type: 'select', label: L('What goes wrong', 'Ce qui se dérègle'), value: 'fp', options: [
        { value: 'fp', label: L('More false positives (offset 0.8)', 'Plus de faux positifs (décalage 0,8)') },
        { value: 'fn', label: L('More missed findings (contrast 0.3)', 'Plus de lésions manquées (contraste 0,3)') }] },
      { id: 'm0', type: 'range', label: L('Month the drift starts', 'Mois du début de la dérive'), min: 4, max: 16, step: 1, value: 9 },
      { id: 'T', type: 'range', label: L('Today (month)', 'Aujourd’hui (mois)'), min: 2, max: 36, step: 1, value: 14 },
      { id: 'dPos', type: 'range', label: L('Median time to confirm a cancer (months)', 'Délai médian de confirmation d’un cancer (mois)'), min: 0.25, max: 3, step: 0.25, value: 1 },
      { id: 'dNeg', type: 'range', label: L('Follow-up needed to confirm the absence of cancer (months)', 'Suivi nécessaire pour confirmer l’absence de cancer (mois)'), min: 3, max: 24, step: 1, value: 12 },
      { id: 'n', type: 'range', label: L('Studies per month', 'Examens par mois'), min: 100, max: 1000, step: 100, value: 400 },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const r = C.rng(4000 + ctx.seed), cases = { t: [], y: [], flag: [], conf: [] }, before = C.cond(), after = driftCond(v.type);
      for (let k = 1; k <= MONTHS; k++) {
        const S = C.sample(r, v.n, k < v.m0 ? before : after);
        for (let i = 0; i < v.n; i++) {
          const t = k - 1 + r.u(), delay = S.y[i] ? v.dPos * Math.exp(0.6 * r.n()) : v.dNeg + r.u();
          cases.t.push(t); cases.y.push(S.y[i]); cases.flag.push(S.flag[i]); cases.conf.push(t + delay);
        }
      }
      const months = []; let known = 0, seen = 0;
      for (let k = 1; k <= MONTHS; k++) {
        const m = { k, tp: 0, fn: 0, fp: 0, tn: 0, ktp: 0, kfn: 0, kfp: 0, ktn: 0, exists: k - 1 < v.T };
        for (let i = (k - 1) * v.n; i < k * v.n; i++) {
          const y = cases.y[i], f = cases.flag[i], kn = cases.t[i] <= v.T && cases.conf[i] <= v.T;
          if (y) { if (f) m.tp++; else m.fn++; } else { if (f) m.fp++; else m.tn++; }
          if (kn) { if (y) { if (f) m.ktp++; else m.kfn++; } else { if (f) m.kfp++; else m.ktn++; } known++; }
          if (cases.t[i] <= v.T) seen++;
        }
        m.sens = rate(m.tp, m.fn); m.spec = rate(m.tn, m.fp); m.ppv = rate(m.tp, m.fp);
        m.msens = m.ktp + m.kfn >= 10 ? rate(m.ktp, m.kfn) : NaN; m.mspec = m.ktn + m.kfp >= 50 ? rate(m.ktn, m.kfp) : NaN; m.mppv = m.ktp + m.kfp >= 10 ? rate(m.ktp, m.kfp) : NaN;
        months.push(m);
      }
      const post = months.filter((m) => m.k >= v.m0 && m.exists);
      const pool = post.reduce((a, m) => ({ tp: a.tp + m.ktp, fn: a.fn + m.kfn, tn: a.tn + m.ktn, fp: a.fp + m.kfp }), { tp: 0, fn: 0, tn: 0, fp: 0 });
      const lastPPV = months.filter((m) => m.exists && isFinite(m.mppv)).pop() || null;
      return { months, cases, post, pool, poolSens: pool.tp + pool.fn >= 20 ? rate(pool.tp, pool.fn) : NaN, poolSpec: pool.tn + pool.fp >= 50 ? rate(pool.tn, pool.fp) : NaN, lastPPV, known, seen, ref: C.REF, after: C.metrics(after) };
    },
    charts: [
      { wide: true, aspect: 0.36, alt: L('True and measured sensitivity and specificity', 'Sensibilité et spécificité réelles et mesurées'), draw(P, st, v, H) {
        const ks = st.months.map((m) => m.k), F = H.fr();
        P.frame({ x: [0.5, MONTHS + 0.5], y: [40, 100], xlabel: F ? 'Mois de l’examen' : 'Month of the study', ylabel: '%', title: F ? 'Vérité (tirets) et ce qui est mesurable aujourd’hui (points)' : 'Truth (dashed) and what can be measured today (dots)' });
        P.vband(v.m0 - 0.5, MONTHS + 0.5, { color: P.constructor.color(2), alpha: 0.06 });
        if (v.T < MONTHS) P.vband(v.T, MONTHS + 0.5, { color: P.col.muted, alpha: 0.18 });
        P.line(ks, st.months.map((m) => 100 * m.sens), { color: P.constructor.color(2), dash: [5, 4], width: 1.6 });
        P.line(ks, st.months.map((m) => 100 * m.spec), { color: P.constructor.color(1), dash: [5, 4], width: 1.6 });
        P.line(ks, st.months.map((m) => 100 * m.msens), { color: P.constructor.color(2), label: F ? 'Sensibilité mesurée' : 'Measured sensitivity' });
        P.dots(ks, st.months.map((m) => 100 * m.msens), { color: P.constructor.color(2), r: 3 });
        P.line(ks, st.months.map((m) => 100 * m.mspec), { color: P.constructor.color(1), label: F ? 'Spécificité mesurée' : 'Measured specificity' });
        P.dots(ks, st.months.map((m) => 100 * m.mspec), { color: P.constructor.color(1), r: 3 });
        P.vline(Math.min(v.T, MONTHS + 0.5), { color: P.col.ink, text: F ? 'aujourd’hui' : 'today', dash: [] });
        P.legend('left');
      } },
      { aspect: 0.62, alt: L('True and measured PPV', 'VPP réelle et mesurée'), draw(P, st, v, H) {
        const ks = st.months.map((m) => m.k), F = H.fr();
        P.frame({ x: [0.5, MONTHS + 0.5], y: [0, 100], xlabel: F ? 'Mois de l’examen' : 'Month of the study', ylabel: '%', title: F ? 'Valeur prédictive positive' : 'Positive predictive value' });
        P.line(ks, st.months.map((m) => 100 * m.ppv), { color: P.constructor.color(3), dash: [5, 4], label: F ? 'Vraie' : 'True' });
        P.line(ks, st.months.map((m) => 100 * m.mppv), { color: P.constructor.color(4), label: F ? 'Mesurée aujourd’hui' : 'Measured today' });
        P.dots(ks, st.months.map((m) => 100 * m.mppv), { color: P.constructor.color(4), r: 3 });
        P.vline(Math.min(v.T, MONTHS + 0.5), { color: P.col.ink, dash: [] });
        P.legend('left');
      } },
      { aspect: 0.62, alt: L('Share of studies with a confirmed diagnosis', 'Part des examens avec un diagnostic confirmé'), draw(P, st, v, H) {
        const F = H.fr(), ks = st.months.map((m) => m.k);
        P.frame({ x: [0.5, MONTHS + 0.5], y: [0, 100], xlabel: F ? 'Mois de l’examen' : 'Month of the study', ylabel: '%', title: F ? 'Diagnostics déjà confirmés' : 'Diagnoses already confirmed' });
        P.bars(ks, st.months.map((m) => (m.tp + m.fn ? 100 * (m.ktp + m.kfn) / (m.tp + m.fn) : 0)), 0.42, { color: P.constructor.color(2), label: F ? 'chez les malades' : 'in diseased' });
        P.bars(ks.map((k) => k + 0.42), st.months.map((m) => (m.tn + m.fp ? 100 * (m.ktn + m.kfp) / (m.tn + m.fp) : 0)), 0.42, { color: P.constructor.color(1), label: F ? 'chez les sains' : 'in healthy' });
        P.legend('left');
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), lp = st.lastPPV;
      return [
        { label: F ? 'Examens réalisés à ce jour' : 'Studies done so far', value: String(st.seen), note: (F ? 'dont diagnostic confirmé : ' : 'with a confirmed diagnosis: ') + H.pct(st.seen ? st.known / st.seen : NaN, 0) },
        { label: F ? 'Spécificité réelle avant → après' : 'True specificity before → after', value: `${H.pct(st.ref.spec)} → ${H.pct(st.after.spec)}` },
        { label: F ? 'Spécificité mesurée depuis la dérive' : 'Measured specificity since the drift', value: H.pct(st.poolSpec), note: isFinite(st.poolSpec) ? (st.pool.tn + st.pool.fp) + (F ? ' sains confirmés' : ' confirmed healthy') : (F ? 'pas encore mesurable' : 'not measurable yet'), tone: isFinite(st.poolSpec) && st.poolSpec <= st.ref.spec - 0.05 ? 'bad' : '' },
        { label: F ? 'Sensibilité mesurée depuis la dérive' : 'Measured sensitivity since the drift', value: H.pct(st.poolSens), note: isFinite(st.poolSens) ? (st.pool.tp + st.pool.fn) + (F ? ' malades confirmés' : ' confirmed diseased') : (F ? 'pas encore mesurable' : 'not measurable yet'), tone: isFinite(st.poolSens) && st.poolSens <= st.ref.sens - 0.08 ? 'bad' : '' },
        { label: F ? 'VPP du dernier mois mesurable' : 'PPV of the latest measurable month', value: lp ? `${H.pct(lp.mppv)}` : '–', note: lp ? (F ? 'vraie : ' : 'true: ') + H.pct(lp.ppv) + (F ? ' (mois ' : ' (month ') + lp.k + ')' : '', tone: lp && lp.mppv - lp.ppv >= 0.2 ? 'bad' : '' }
      ];
    },
    criteria: [
      { id: 'spec', text: L('With extra false positives, move “today” to the first month when the measured specificity since the drift is at least 5 points below the reference.', 'Avec des faux positifs en plus, placez « aujourd’hui » au premier mois où la spécificité mesurée depuis la dérive est inférieure d’au moins 5 points à la référence.'), test: (st, v) => v.type === 'fp' && isFinite(st.poolSpec) && st.poolSpec <= C.REF.spec - 0.05 },
      { id: 'fast', text: L('With missed findings, see the measured sensitivity fall by at least 8 points within 3 months of the start of the drift.', 'Avec des lésions manquées, voyez la sensibilité mesurée baisser d’au moins 8 points dans les 3 mois qui suivent le début de la dérive.'), test: (st, v) => v.type === 'fn' && v.T <= v.m0 + 2 && isFinite(st.poolSens) && st.poolSens <= C.REF.sens - 0.08 },
      { id: 'ppv', text: L('Move “today” far enough that the PPV of a month after the start of the drift is measured correctly (within 3 points of the truth).', 'Avancez « aujourd\u2019hui » assez loin pour que la VPP d\u2019un mois postérieur au début de la dérive soit mesurée correctement (à 3 points près).'), test: (st, v) => st.months.some((m) => m.k >= v.m0 && m.exists && isFinite(m.mppv) && Math.abs(m.mppv - m.ppv) <= 0.03) }
    ],
    notes: {
      en: `<p>Four things must be kept apart: the true status of the patient, the output of the AI, the clinical decision, and when the diagnosis is confirmed. Here the AI runs alongside the usual reading and does not decide the work-up. As in screening audits, a cancer is confirmed by pathology after a lognormal delay (median set by the slider), and the absence of cancer only by a normal follow-up examination, after the follow-up interval plus up to one month. The delay therefore depends on the true status, not on the AI output: a flagged study without cancer waits as long as any healthy study. Cancers missed by both the AI and the radiologist, which would surface even later, are not modelled.</p>
<p>On a given day you only know the diagnosis of studies whose confirmation has already happened. Three consequences:</p>
<p><b>1. Lag.</b> A drop in specificity can only be measured once the follow-up of the affected studies is complete. A drift that adds false positives in month 9 becomes visible about a year later with a 12-month follow-up.</p>
<p><b>2. Asymmetry.</b> A drop in sensitivity shows within weeks, because cancers are confirmed fast, whether the AI flagged them or not. Sensitivity and specificity are therefore not monitored with the same delay.</p>
<p><b>3. Bias.</b> Among recent flagged studies, the true positives are already confirmed but the false positives are not. The measured PPV of recent months is close to 100%: a <b>verification bias</b>, the same mechanism that Begg and Greenes described for diagnostic tests. Reporting it as “performance this quarter” would be badly misleading.</p>
<span class="eq">PPV measured = TP<sub>known</sub> / (TP<sub>known</sub> + FP<sub>known</sub>)</span>
<div class="box">A monitoring plan must state, for each metric, which cases are counted and when they are complete. Faster proxies, such as agreement with the radiologist’s report (station 8), help to bridge the gap.</div>`,
      fr: `<p>Il faut distinguer quatre choses : le statut réel du patient, la sortie de l’IA, la décision clinique, et le moment où le diagnostic est confirmé. Ici, l’IA fonctionne à côté de la lecture habituelle et ne décide pas des examens complémentaires. Comme dans les audits de dépistage, un cancer est confirmé par l’anatomopathologie après un délai log-normal (médiane réglée par le curseur), et l’absence de cancer seulement par un examen de contrôle normal, après l’intervalle de suivi plus jusqu’à un mois. Le délai dépend donc du statut réel, et non de la sortie de l’IA : un examen signalé sans cancer attend aussi longtemps que n’importe quel examen sain. Les cancers manqués à la fois par l’IA et par le radiologue, qui apparaîtraient encore plus tard, ne sont pas modélisés.</p>
<p>Un jour donné, on ne connaît le diagnostic que des examens dont la confirmation a déjà eu lieu. Trois conséquences :</p>
<p><b>1. Le retard.</b> Une baisse de spécificité ne peut être mesurée qu’une fois le suivi des examens concernés terminé. Une dérive qui ajoute des faux positifs au mois 9 devient visible environ un an plus tard avec un suivi de 12 mois.</p>
<p><b>2. L’asymétrie.</b> Une baisse de sensibilité apparaît en quelques semaines, car les cancers sont confirmés vite, que l’IA les ait signalés ou non. Sensibilité et spécificité ne se surveillent donc pas avec le même délai.</p>
<p><b>3. Le biais.</b> Parmi les examens récents signalés, les vrais positifs sont déjà confirmés, mais pas les faux positifs. La VPP mesurée des derniers mois est proche de 100 % : c’est un <b>biais de vérification</b>, le même mécanisme que Begg et Greenes ont décrit pour les tests diagnostiques. La présenter comme « la performance du trimestre » tromperait gravement.</p>
<span class="eq">VPP mesurée = VP<sub>connus</sub> / (VP<sub>connus</sub> + FP<sub>connus</sub>)</span>
<div class="box">Un plan de surveillance doit préciser, pour chaque indicateur, quels cas sont comptés et quand ils sont complets. Des indicateurs plus rapides, comme l’accord avec le compte rendu du radiologue (station 8), aident à combler l’écart.</div>`
    },
    refs: ['begg1983', 'davis2022', 'feng2022', 'cuocolo2025'],
    quiz: [
      { q: L('Why is the measured PPV of last month close to 100%?', 'Pourquoi la VPP mesurée du mois dernier est-elle proche de 100 % ?'),
        options: [L('Because the model has improved.', 'Parce que le modèle s’est amélioré.'), L('Because among the flagged studies, those with cancer are already confirmed, while those without cancer are not yet confirmed.', 'Parce que, parmi les examens signalés, ceux avec un cancer sont déjà confirmés, alors que ceux sans cancer ne le sont pas encore.'), L('Because prevalence rose.', 'Parce que la prévalence a augmenté.'), L('Because of a rounding error.', 'À cause d’une erreur d’arrondi.')], answer: 1,
        why: L('Only confirmed cases are counted, and a cancer is confirmed much faster than its absence: a verification bias.', 'Seuls les cas confirmés sont comptés, et un cancer est confirmé bien plus vite que son absence : c’est un biais de vérification.') },
      { q: L('With a 12-month follow-up to confirm the absence of cancer, when can a drop in specificity that starts in month 9 be measured?', 'Avec un suivi de 12 mois pour confirmer l’absence de cancer, quand peut-on mesurer une baisse de spécificité qui commence au mois 9 ?'),
        options: [L('In month 9.', 'Au mois 9.'), L('In month 10.', 'Au mois 10.'), L('Around month 21 or later.', 'Vers le mois 21 ou après.'), L('Never.', 'Jamais.')], answer: 2,
        why: L('The healthy studies of month 9 are confirmed only after their follow-up, about 12 months later.', 'Les examens sains du mois 9 ne sont confirmés qu’après leur suivi, environ 12 mois plus tard.') }
    ],
    faults: [
      { set: { type: 'fp', m0: 9, T: 14, dPos: 1, dNeg: 12, n: 400 },
        report: L('“Quarterly review, month 14: the PPV of the last three months is above 90%, much better than the 33% at the acceptance test. The model has improved.”', '« Revue trimestrielle, mois 14 : la VPP des trois derniers mois dépasse 90 %, bien mieux que les 33 % du test d’acceptation. Le modèle s’est amélioré. »'),
        options: [L('Right: a higher PPV means fewer false alarms.', 'Exact : une VPP plus élevée signifie moins de fausses alarmes.'), L('The recent false positives are not confirmed yet; the measured PPV is inflated by verification bias.', 'Les faux positifs récents ne sont pas encore confirmés ; la VPP mesurée est gonflée par un biais de vérification.'), L('The PPV cannot be computed without the specificity.', 'La VPP ne peut pas être calculée sans la spécificité.'), L('Three months is too long.', 'Trois mois, c’est trop long.')], answer: 1,
        why: L('The true PPV has in fact fallen, because the drift added false positives from month 9. They will be confirmed as free of cancer only after the 12-month follow-up.', 'La vraie VPP a en fait baissé, car la dérive a ajouté des faux positifs dès le mois 9. Ils ne seront confirmés comme sans cancer qu’après le suivi de 12 mois.') }
    ],
    export(st, v) { return { values: v, cases: st.cases, months: st.months.map((m) => ({ k: m.k, msens: m.msens, mspec: m.mspec, mppv: m.mppv, sens: m.sens, spec: m.spec, ppv: m.ppv })), poolSens: st.poolSens, poolSpec: st.poolSpec, known: st.known, seen: st.seen }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
