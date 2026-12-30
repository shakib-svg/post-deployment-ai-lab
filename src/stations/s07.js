/* Station 7: a model that changes its own data. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  LAB.def({
    id: 's7', seed: 71,
    group: L('Acting on what you find', 'Agir sur ce qu’on trouve'),
    title: L('A model that changes its own data', 'Un modèle qui change ses propres données'),
    message: L('When an alert leads to treatment that prevents the event, the event no longer happens. The model then looks worse exactly because it works.',
      'Quand une alerte mène à un traitement qui évite l’événement, l’événement n’a plus lieu. Le modèle paraît alors moins bon justement parce qu’il fonctionne.'),
    task: L('Make the alerts effective and watch the measured AUC fall while the model is unchanged. Then keep a small random holdout without alerts to measure it honestly. Finally, retrain naively on the observed outcomes and see what happens to the alerts.',
      'Rendez les alertes efficaces et regardez l’AUC mesurée baisser alors que le modèle n’a pas changé. Gardez ensuite un petit groupe témoin tiré au sort, sans alertes, pour la mesurer honnêtement. Enfin, réentraînez naïvement sur les événements observés et regardez ce que deviennent les alertes.'),
    controls: [
      { id: 'c', type: 'range', label: L('Share of alerts acted upon', 'Part des alertes suivies d’une action'), min: 0, max: 1, step: 0.05, value: 0.8, fmt: (x, H) => H.pct(x, 0) },
      { id: 'e', type: 'range', label: L('Events prevented by the action', 'Événements évités par l’action'), min: 0, max: 1, step: 0.05, value: 0.6, fmt: (x, H) => H.pct(x, 0) },
      { id: 'h', type: 'range', label: L('Random holdout without alerts', 'Groupe témoin sans alertes, tiré au sort'), min: 0, max: 0.3, step: 0.01, value: 0, fmt: (x, H) => H.pct(x, 0) },
      { id: 'N', type: 'range', label: L('Patients in the period', 'Patients sur la période'), min: 2000, max: 20000, step: 1000, value: 10000 },
      { id: 'retrain', type: 'toggle', label: L('Retrain on the observed outcomes', 'Réentraîner sur les événements observés'), value: false },
      { type: 'button', label: L('New sample', 'Nouvel échantillon'), action: 'resample' }
    ],
    actions: { resample: (ctx) => { ctx.seed += 1; } },
    compute(v, ctx) {
      const r = C.rng(7000 + ctx.seed), S = C.sample(r, v.N, C.cond()), N = v.N;
      const hold = new Uint8Array(N), yObs = new Uint8Array(N); let prevented = 0, alerts = 0;
      for (let i = 0; i < N; i++) {
        hold[i] = r.u() < v.h ? 1 : 0;
        const alerted = S.flag[i] && !hold[i]; if (alerted) alerts++;
        yObs[i] = S.y[i];
        if (alerted && S.y[i] && r.u() < v.c && r.u() < v.e) { yObs[i] = 0; prevented++; }
      }
      const lp = Array.from(S.lp), idxH = [], idxA = [];
      for (let i = 0; i < N; i++) (hold[i] ? idxH : idxA).push(i);
      const aucOn = (idx, ys) => C.auc(idx.map((i) => lp[i]), idx.map((i) => ys[i]));
      const trueAUC = C.auc(lp, Array.from(S.y)), obsAUC = C.auc(lp, Array.from(yObs)), holdAUC = idxH.length >= 50 ? aucOn(idxH, yObs) : NaN;
      const obsRate = C.mean(Array.from(yObs)), trueRate = C.mean(Array.from(S.y));
      let re = null;
      if (v.retrain) {
        const X = Array.from(S.x1, (x, i) => [x, S.x2[i]]), fit = C.fitLogistic(X, Array.from(yObs), { lambda: 0 });
        const b = fit.beta; let a1 = 0, sumRisk = 0, nextEvents = 0, oldEvents = 0;
        for (let i = 0; i < N; i++) {
          const p1 = C.sigmoid(b[0] + b[1] * S.x1[i] + b[2] * S.x2[i]), f1 = p1 >= C.MODEL.pThr ? 1 : 0; a1 += f1; sumRisk += p1;
          nextEvents += S.y[i] * (1 - (f1 ? v.c * v.e : 0)); oldEvents += S.y[i] * (1 - (S.flag[i] ? v.c * v.e : 0));
        }
        re = { beta: b, alerts: a1, alertRate: a1 / N, meanRisk: sumRisk / N, nextEvents, oldEvents };
      }
      return { S, yObs, hold, prevented, alerts, trueAUC, obsAUC, holdAUC, nHold: idxH.length, obsRate, trueRate, re, alertRate: C.mean(Array.from(S.flag)) };
    },
    charts: [
      { aspect: 0.66, alt: L('True, observed and holdout AUC', 'AUC vraie, observée et du groupe témoin'), draw(P, st, v, H) {
        const F = H.fr(), vals = [st.trueAUC, st.obsAUC, st.holdAUC];
        P.frame({ x: [0.4, 3.6], y: [0.5, 1], xticks: [1, 2, 3], xfmt: (x) => ['', F ? 'Vraie' : 'True', F ? 'Observée' : 'Observed', F ? 'Témoin' : 'Holdout'][x], ylabel: 'AUC', yfmt: (y) => H.num(y, 2), title: F ? 'Discrimination du même modèle' : 'Discrimination of the same model' });
        vals.forEach((x, i) => { if (!isFinite(x)) return; P.bars([i + 1], [x], 0.6, { color: P.constructor.color(i === 0 ? 7 : i === 1 ? 2 : 3), base: 0.5 }); P.text(i + 1, x + 0.015, H.num(x, 3), { bold: true }); });
        if (!isFinite(st.holdAUC)) P.text(3, 0.6, F ? 'pas de témoin' : 'no holdout', { color: P.col.muted });
      } },
      { aspect: 0.66, alt: L('Alerts and events', 'Alertes et événements'), draw(P, st, v, H) {
        const F = H.fr(), N = v.N, a0 = st.alertRate, a1 = st.re ? st.re.alertRate : NaN;
        const ev0 = st.re ? st.re.oldEvents / N : (st.trueRate * N - st.prevented) / N, ev1 = st.re ? st.re.nextEvents / N : NaN;
        P.frame({ x: [0.4, 2.6], y: [0, Math.max(0.35, a0 * 1.25)], xticks: [1, 2], xfmt: (x) => ['', F ? 'Modèle actuel' : 'Current model', F ? 'Après réentraînement' : 'After retraining'][x], ylabel: F ? 'Part des patients' : 'Share of patients', yfmt: (y) => Math.round(100 * y) + '%', title: F ? 'Alertes et événements à la période suivante' : 'Alerts and events in the next period' });
        P.bars([0.85], [a0], 0.28, { color: P.constructor.color(1), label: F ? 'Alertes' : 'Alerts' }); P.bars([1.15], [ev0], 0.28, { color: P.constructor.color(2), label: F ? 'Événements' : 'Events' });
        if (st.re) { P.bars([1.85], [a1], 0.28, { color: P.constructor.color(1) }); P.bars([2.15], [ev1], 0.28, { color: P.constructor.color(2) }); }
        else P.text(2, 0.15, F ? 'cochez « Réentraîner »' : 'tick “Retrain”', { color: P.col.muted });
        P.legend();
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), out = [
        { label: F ? 'Événements évités' : 'Events prevented', value: String(st.prevented), note: (F ? 'sur ' : 'of ') + Math.round(st.trueRate * v.N) + (F ? ' qui auraient eu lieu' : ' that would have happened') },
        { label: F ? 'AUC vraie (sans intervention)' : 'True AUC (without intervention)', value: H.num(st.trueAUC, 3) },
        { label: F ? 'AUC observée' : 'Observed AUC', value: H.num(st.obsAUC, 3), note: (F ? 'écart ' : 'gap ') + H.num(st.obsAUC - st.trueAUC, 3), tone: st.trueAUC - st.obsAUC >= 0.05 ? 'bad' : '' },
        { label: F ? 'AUC du groupe témoin' : 'Holdout AUC', value: H.num(st.holdAUC, 3), note: st.nHold + (F ? ' patients sans alerte' : ' patients without alerts'), tone: isFinite(st.holdAUC) && Math.abs(st.holdAUC - st.trueAUC) <= 0.02 ? 'ok' : '' }
      ];
      if (st.re) out.push({ label: F ? 'Alertes après réentraînement' : 'Alerts after retraining', value: H.pct(st.re.alertRate), note: (F ? 'avant ' : 'before ') + H.pct(st.alertRate), tone: st.re.alertRate <= 0.8 * st.alertRate ? 'bad' : '' },
        { label: F ? 'Événements à la période suivante' : 'Events in the next period', value: `${Math.round(st.re.oldEvents)} → ${Math.round(st.re.nextEvents)}`, tone: st.re.nextEvents > st.re.oldEvents ? 'bad' : '' });
      return out;
    },
    criteria: [
      { id: 'paradox', text: L('Make the alerts effective enough that the observed AUC is at least 5 points below the true AUC, with no change to the model.', 'Rendez les alertes assez efficaces pour que l’AUC observée soit au moins 5 points sous l’AUC vraie, sans rien changer au modèle.'), test: (st) => st.trueAUC - st.obsAUC >= 0.05 },
      { id: 'holdout', text: L('With effective alerts, keep a holdout of at most 10% that measures the AUC within 2 points of the truth.', 'Avec des alertes efficaces, gardez un groupe témoin d’au plus 10 % qui mesure l’AUC à 2 points près.'), test: (st, v) => v.h > 0 && v.h <= 0.1 && st.trueAUC - st.obsAUC >= 0.03 && Math.abs(st.holdAUC - st.trueAUC) <= 0.02 },
      { id: 'retrain', text: L('Retrain naively on the observed outcomes and show that alerts fall by at least 20% and events in the next period rise.', 'Réentraînez naïvement sur les événements observés et montrez que les alertes baissent d’au moins 20 % et que les événements de la période suivante augmentent.'), test: (st) => st.re && st.re.alertRate <= 0.8 * st.alertRate && st.re.nextEvents > st.re.oldEvents }
    ],
    notes: {
      en: `<p>Here the model flags patients at risk of a serious event, for example deterioration after a finding on a CT scan. A share of the alerts leads to early treatment, which prevents part of the events. The outcome recorded afterwards is therefore no longer the outcome the model was trained to predict.</p>
<p>Prevented events are concentrated among flagged, high-risk patients. They now appear as false positives, so the observed AUC, sensitivity and calibration all get worse even though nothing in the model has changed. Lenert, Matheny and Walsh put it plainly: the more effective a model and its intervention are, the faster the model will appear to degrade.</p>
<p><b>Naive retraining makes it worse.</b> A model refitted on the observed outcomes learns that high-risk patients have fewer events than predicted. With the same probability threshold it raises fewer alerts, fewer patients are treated, and more events occur: the model undoes its own benefit. This is an example of <b>performative prediction</b>, where predictions change the outcomes they predict.</p>
<p><b>A holdout restores an honest measurement.</b> If a small random share of patients is monitored without alerts, their outcomes show what the model predicts in the absence of intervention. Feng et al. describe this and other strategies for monitoring under performativity.</p>
<div class="box">Withholding alerts from a random group is an ethical decision. It needs a justification, approval and a plan, for example a short holdout period, or one limited to patients whose care does not depend on the alert.</div>`,
      fr: `<p>Ici le modèle signale les patients à risque d’un événement grave, par exemple une dégradation après une anomalie sur un scanner. Une partie des alertes mène à un traitement précoce, qui évite une partie des événements. L’événement enregistré ensuite n’est donc plus celui que le modèle a appris à prédire.</p>
<p>Les événements évités se concentrent chez les patients signalés, à haut risque. Ils apparaissent maintenant comme des faux positifs : l’AUC, la sensibilité et la calibration observées se dégradent, alors que rien n’a changé dans le modèle. Lenert, Matheny et Walsh le disent simplement : plus un modèle et son intervention sont efficaces, plus vite le modèle semblera se dégrader.</p>
<p><b>Réentraîner naïvement aggrave les choses.</b> Un modèle réajusté sur les événements observés apprend que les patients à haut risque ont moins d’événements que prévu. Avec le même seuil de probabilité, il déclenche moins d’alertes, moins de patients sont traités, et plus d’événements surviennent : le modèle défait son propre bénéfice. C’est un exemple de <b>prédiction performative</b>, où les prédictions modifient les résultats qu’elles prédisent.</p>
<p><b>Un groupe témoin rétablit une mesure honnête.</b> Si une petite part des patients, tirée au sort, est suivie sans alertes, leurs événements montrent ce que le modèle prédit en l’absence d’intervention. Feng et al. décrivent cette stratégie et d’autres pour surveiller en présence de performativité.</p>
<div class="box">Priver un groupe tiré au sort des alertes est une décision éthique. Elle demande une justification, une approbation et un plan, par exemple une courte période témoin, ou un témoin limité aux patients dont la prise en charge ne dépend pas de l’alerte.</div>`
    },
    refs: ['lenert2019', 'perdomo2020', 'feng2024a', 'feng2024b', 'feng2022'],
    quiz: [
      { q: L('After deployment, the observed AUC of a risk model falls from 0.93 to 0.85. What is one explanation that does not involve any drift?', 'Après le déploiement, l’AUC observée d’un modèle de risque passe de 0,93 à 0,85. Quelle explication n’implique aucune dérive ?'),
        options: [L('The model was overfitted.', 'Le modèle était surajusté.'), L('Alerts led to treatment that prevented events among high-risk patients.', 'Les alertes ont mené à des traitements qui ont évité des événements chez les patients à haut risque.'), L('The AUC is not a valid measure.', 'L’AUC n’est pas une mesure valide.'), L('The sample was too large.', 'L’échantillon était trop grand.')], answer: 1,
        why: L('Prevented events turn flagged true positives into apparent false positives.', 'Les événements évités transforment des vrais positifs signalés en faux positifs apparents.') },
      { q: L('Why does naive retraining on observed outcomes reduce the alerts?', 'Pourquoi un réentraînement naïf sur les événements observés réduit-il les alertes ?'),
        options: [L('Because the new model learns that high-risk patients have fewer events, since many were prevented.', 'Parce que le nouveau modèle apprend que les patients à haut risque ont moins d’événements, puisque beaucoup ont été évités.'), L('Because of regularisation.', 'À cause de la régularisation.'), L('Because the threshold changed.', 'Parce que le seuil a changé.'), L('It does not.', 'Il ne les réduit pas.')], answer: 0,
        why: L('The treatment effect is absorbed into the model as lower risk.', 'L’effet du traitement est absorbé par le modèle comme un risque plus faible.') }
    ],
    faults: [
      { set: { c: 0.9, e: 0.7, h: 0, N: 10000, retrain: false },
        report: L('“The observed AUC has fallen by about 8 points since go-live. The model has drifted and must be retrained on this year’s outcomes.”', '« L’AUC observée a baissé d’environ 8 points depuis la mise en service. Le modèle a dérivé et doit être réentraîné sur les événements de cette année. »'),
        options: [L('Right: an 8-point fall is drift.', 'Exact : une baisse de 8 points, c’est une dérive.'), L('The fall can be caused by the alerts themselves preventing events; retraining on these outcomes would cut alerts and remove the benefit.', 'La baisse peut venir des alertes elles-mêmes, qui évitent des événements ; réentraîner sur ces événements réduirait les alertes et supprimerait le bénéfice.'), L('The AUC should be replaced by accuracy.', 'Il faut remplacer l’AUC par l’exactitude.'), L('A fall of 8 points is within noise.', 'Une baisse de 8 points est dans le bruit.')], answer: 1,
        why: L('Nothing has drifted here: 90% of alerts are acted upon and 70% of those events are prevented. A holdout would show the true AUC of 0.93.', 'Rien n’a dérivé ici : 90 % des alertes sont suivies et 70 % de ces événements sont évités. Un groupe témoin montrerait l’AUC vraie de 0,93.') }
    ],
    export(st, v) { return { values: v, lp: Array.from(st.S.lp), y: Array.from(st.S.y), yObs: Array.from(st.yObs), hold: Array.from(st.hold), x1: Array.from(st.S.x1), x2: Array.from(st.S.x2), trueAUC: st.trueAUC, obsAUC: st.obsAUC, holdAUC: st.holdAUC, prevented: st.prevented, re: st.re }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
