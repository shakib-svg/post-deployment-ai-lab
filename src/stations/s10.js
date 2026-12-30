/* Station 10: who decides when the model changes. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const CAT = {
    A: L('A · Covered by the authorised change plan', 'A · Prévu par le plan de changement autorisé'),
    B: L('B · Needs a new submission or conformity assessment', 'B · Nouvelle soumission ou évaluation de conformité'),
    C: L('C · Local check and investigation by the hospital', 'C · Vérification et enquête locales par l’hôpital'),
    D: L('D · Safety problem: restrict use, inform, report', 'D · Problème de sécurité : restreindre, informer, déclarer')
  };
  const CASES = [
    { id: 'q1', ans: 'A', t: L('1. The manufacturer retrains the model on new data from the same type of scanners, exactly as its authorised change control plan describes, and the plan’s acceptance tests pass.', '1. Le fabricant réentraîne le modèle sur de nouvelles données du même type d’appareils, exactement comme le décrit son plan de gestion des changements autorisé, et les tests d’acceptation du plan sont réussis.'),
      why: L('This is what a predetermined change control plan is for: the modification, the method to develop and validate it, and the assessment of its impact were reviewed in advance. In the EU AI Act, changes pre-determined at the initial conformity assessment are not substantial modifications (Art. 43(4)).', 'C’est le rôle d’un plan de gestion des changements prédéterminé : la modification, la méthode pour la développer et la valider, et l’évaluation de son impact ont été examinées à l’avance. Dans l’AI Act européen, les changements prédéterminés lors de l’évaluation de conformité initiale ne sont pas des modifications substantielles (art. 43(4)).') },
    { id: 'q2', ans: 'B', t: L('2. The manufacturer wants to extend the intended use from adults to children.', '2. Le fabricant veut étendre l’usage prévu des adultes aux enfants.'),
      why: L('A change of intended purpose is the typical example of a substantial modification (AI Act Art. 3(23)). It needs a new assessment before use.', 'Un changement de destination est l’exemple type de modification substantielle (AI Act art. 3(23)). Il demande une nouvelle évaluation avant usage.') },
    { id: 'q3', ans: 'C', t: L('3. The hospital replaces a CT scanner with a model from another vendor. The AI software itself is unchanged.', '3. L’hôpital remplace un scanner par un modèle d’un autre constructeur. Le logiciel d’IA lui-même ne change pas.'),
      why: L('The device has not changed, but its input has (station 1). The deployer must use the system according to its instructions and monitor its operation (AI Act Art. 26): a local acceptance test on the new scanner, and closer monitoring for a while, are the right response.', 'Le dispositif n’a pas changé, mais ses entrées si (station 1). L’utilisateur doit employer le système selon ses instructions et surveiller son fonctionnement (AI Act art. 26) : un test d’acceptation local sur le nouvel appareil, puis une surveillance renforcée, sont la bonne réponse.') },
    { id: 'q4', ans: 'D', t: L('4. Monitoring shows that sensitivity for intracranial haemorrhage fell from 92% to 70% on one scanner, and a missed haemorrhage delayed a patient’s treatment.', '4. La surveillance montre que la sensibilité pour l’hémorragie intracrânienne est passée de 92 % à 70 % sur un appareil, et qu’une hémorragie manquée a retardé le traitement d’un patient.'),
      why: L('This is a safety problem with harm to a patient. Restrict or stop use where it fails, inform the manufacturer, and report through the vigilance system: serious incidents must be reported under the MDR, and providers of high-risk AI systems must report them under the AI Act (Art. 73).', 'C’est un problème de sécurité avec un dommage pour un patient. Restreindre ou arrêter l’usage là où il échoue, informer le fabricant, et déclarer par le système de vigilance : les incidents graves doivent être déclarés selon le MDR, et les fournisseurs de systèmes d’IA à haut risque doivent les déclarer selon l’AI Act (art. 73).') },
    { id: 'q5', ans: 'B', t: L('5. The manufacturer replaces the network with a new architecture that its change control plan does not describe.', '5. Le fabricant remplace le réseau par une nouvelle architecture que son plan de gestion des changements ne décrit pas.'),
      why: L('A plan only covers the modifications it describes. A change outside it is assessed like any other modification, and a change of this size will usually need a new submission or conformity assessment.', 'Un plan ne couvre que les modifications qu’il décrit. Un changement hors du plan s’évalue comme toute autre modification, et un changement de cette ampleur demandera en général une nouvelle soumission ou évaluation de conformité.') },
    { id: 'q6', ans: 'C', t: L('6. After a local acceptance test, the hospital chooses an operating threshold within the range that the instructions for use allow.', '6. Après un test d’acceptation local, l’hôpital choisit un seuil de fonctionnement dans la plage que la notice d’utilisation autorise.'),
      why: L('This is a local configuration foreseen by the manufacturer. It should be documented, justified by the local test, and monitored.', 'C’est une configuration locale prévue par le fabricant. Elle doit être documentée, justifiée par le test local, et surveillée.') },
    { id: 'q7', ans: 'C', t: L('7. After an update of the image archive (PACS), the input drift monitor fires. No change in performance on confirmed cases is known yet.', '7. Après une mise à jour du système d’archivage d’images (PACS), le moniteur de dérive des entrées se déclenche. Aucun changement de performance sur des cas confirmés n’est encore connu.'),
      why: L('A drift alarm is a reason to investigate, not yet proof of harm (station 2): check the images, look at early confirmed cases and disagreement with radiologists, and inform the manufacturer. If harm appears, it becomes category D.', 'Une alarme de dérive est une raison d’enquêter, pas encore une preuve de dommage (station 2) : vérifier les images, regarder les premiers cas confirmés et le désaccord avec les radiologues, et informer le fabricant. Si un dommage apparaît, on passe en catégorie D.') }
  ];
  const opts = [{ value: '', label: L('— choose —', '— choisir —') }].concat(Object.keys(CAT).map((k) => ({ value: k, label: CAT[k] })));
  LAB.def({
    id: 's10', seed: 101, wide: true,
    group: L('Acting on what you find', 'Agir sur ce qu’on trouve'),
    title: L('Who decides when the model changes?', 'Qui décide quand le modèle change ?'),
    message: L('Not every change is the hospital’s to make, and not every alarm is a safety incident. Sorting them correctly is part of monitoring.',
      'Tout changement ne relève pas de l’hôpital, et toute alarme n’est pas un incident de sécurité. Les trier correctement fait partie de la surveillance.'),
    task: L('Classify each of the seven situations into one of four categories, then tick “Check my answers”.',
      'Classez chacune des sept situations dans l’une des quatre catégories, puis cochez « Vérifier mes réponses ».'),
    controls: CASES.map((c) => ({ id: c.id, type: 'select', label: c.t, value: '', options: opts })).concat([
      { id: 'check', type: 'toggle', label: L('Check my answers', 'Vérifier mes réponses'), value: false }]),
    actions: {},
    compute(v) {
      const res = CASES.map((c) => ({ id: c.id, ans: c.ans, given: v[c.id], ok: v[c.id] === c.ans }));
      return { res, score: res.filter((r) => r.ok).length, answered: res.filter((r) => r.given).length, check: v.check };
    },
    charts: [
      { wide: true, aspect: 0.32, alt: L('Your classification by category', 'Votre classement par catégorie'), draw(P, st, v, H) {
        const F = H.fr(), keys = ['A', 'B', 'C', 'D'];
        P.frame({ x: [0.4, 4.6], y: [0, 4], xticks: [1, 2, 3, 4], xfmt: (x) => keys[x - 1] || '', ylabel: F ? 'Situations' : 'Situations', yticks: [0, 1, 2, 3, 4], yfmt: (y) => String(y), title: F ? 'Votre classement' : 'Your classification' });
        keys.forEach((k, i) => {
          const mine = st.res.filter((r) => r.given === k), good = mine.filter((r) => r.ok).length;
          if (st.check) { P.bars([i + 1], [good], 0.5, { color: P.constructor.color(3) }); P.bars([i + 1], [mine.length], 0.5, { color: P.constructor.color(2), alpha: 0.35 }); }
          else P.bars([i + 1], [mine.length], 0.5, { color: P.constructor.color(1) });
          P.text(i + 1, Math.min(3.8, mine.length + 0.25), mine.map((r) => r.id.slice(1)).join(' · '), { bold: true });
        });
      } }
    ],
    readouts(st, v, H) {
      const F = H.fr(), out = [{ label: F ? 'Réponses' : 'Answered', value: `${st.answered} / ${CASES.length}` }];
      if (st.check) {
        out.push({ label: F ? 'Score' : 'Score', value: `${st.score} / ${CASES.length}`, tone: st.score === CASES.length ? 'ok' : 'warn' });
        st.res.forEach((r, i) => { if (r.given) out.push({ label: (F ? 'Situation ' : 'Situation ') + (i + 1), value: r.ok ? '✓' : '✗', note: r.ok ? H.T(CASES[i].why) : (F ? 'à revoir' : 'try again'), tone: r.ok ? 'ok' : 'bad' }); });
      }
      return out;
    },
    criteria: [
      { id: 'safety', text: L('Recognise the situation that is a safety problem.', 'Reconnaître la situation qui est un problème de sécurité.'), test: (st) => st.check && st.res[3].ok },
      { id: 'local', text: L('Identify the three situations that the hospital handles locally.', 'Identifier les trois situations que l’hôpital traite localement.'), test: (st) => st.check && ['q3', 'q6', 'q7'].every((q) => st.res.find((r) => r.id === q).ok) && st.res.filter((r) => r.given === 'C').length === 3 },
      { id: 'all', text: L('Classify all seven situations correctly.', 'Classer correctement les sept situations.'), test: (st) => st.check && st.score === CASES.length }
    ],
    notes: {
      en: `<p>Monitoring produces findings; someone must act on them, and the right actor depends on what has changed.</p>
<p><b>Predetermined change control plans.</b> In the United States, the FDA’s final guidance describes a plan with three parts: a description of the planned modifications, the methodology to develop, validate and implement them, and an assessment of their impact. Changes made according to an authorised plan do not need a new marketing submission for each modification. In the EU, the AI Act provides that changes to a high-risk system that were pre-determined by the provider at the initial conformity assessment are not substantial modifications (Article 43(4)).</p>
<p><b>Substantial modifications</b> are changes not foreseen in the initial assessment that affect compliance or the intended purpose (Article 3(23)). They need a new assessment.</p>
<p><b>Deployers</b> (here, the hospital) must use high-risk systems according to their instructions and monitor their operation (Article 26). Providers must run a post-market monitoring system that collects and analyses performance data over the lifetime of the system (Article 72), and report serious incidents (Article 73). Medical device software is also subject to the post-market surveillance and vigilance chapter of the MDR (Articles 83–92).</p>
<p>The European Society of Radiology has published consensus recommendations on post-market surveillance of AI medical devices, including the shared roles of manufacturers and users.</p>
<div class="box">This station teaches the logic, not legal advice. The application dates of the AI Act for medical devices have been amended since its adoption; check the current consolidated text and your national authority’s guidance with your regulatory affairs team.</div>`,
      fr: `<p>La surveillance produit des constats ; quelqu’un doit agir, et le bon acteur dépend de ce qui a changé.</p>
<p><b>Plans de gestion des changements prédéterminés.</b> Aux États-Unis, le guide final de la FDA décrit un plan en trois parties : la description des modifications prévues, la méthode pour les développer, les valider et les mettre en œuvre, et l’évaluation de leur impact. Les changements faits selon un plan autorisé ne demandent pas de nouvelle soumission pour chaque modification. Dans l’UE, l’AI Act prévoit que les changements d’un système à haut risque prédéterminés par le fournisseur lors de l’évaluation de conformité initiale ne sont pas des modifications substantielles (article 43(4)).</p>
<p><b>Les modifications substantielles</b> sont des changements non prévus par l’évaluation initiale qui affectent la conformité ou la destination (article 3(23)). Elles demandent une nouvelle évaluation.</p>
<p><b>Les utilisateurs (« deployers »)</b>, ici l’hôpital, doivent utiliser les systèmes à haut risque selon leurs instructions et surveiller leur fonctionnement (article 26). Les fournisseurs doivent mettre en place un système de surveillance après commercialisation qui collecte et analyse les données de performance pendant toute la vie du système (article 72), et déclarer les incidents graves (article 73). Le logiciel dispositif médical relève aussi du chapitre surveillance après commercialisation et vigilance du MDR (articles 83 à 92).</p>
<p>La Société européenne de radiologie a publié des recommandations de consensus sur la surveillance après commercialisation des dispositifs médicaux d’IA, y compris les rôles partagés des fabricants et des utilisateurs.</p>
<div class="box">Cette station enseigne la logique, pas un avis juridique. Les dates d’application de l’AI Act pour les dispositifs médicaux ont été modifiées depuis son adoption ; vérifiez le texte consolidé en vigueur et les recommandations de votre autorité nationale avec votre service des affaires réglementaires.</div>`
    },
    refs: ['fda2024', 'aiact2024', 'mdr2017', 'cuocolo2025', 'syailendra2026'],
    quiz: [
      { q: L('A manufacturer’s change control plan was authorised. Which change can it make without a new submission?', 'Le plan de gestion des changements d’un fabricant a été autorisé. Quel changement peut-il faire sans nouvelle soumission ?'),
        options: [L('Any change that improves performance.', 'Tout changement qui améliore la performance.'), L('A modification described in the plan, made and validated with the plan’s methods.', 'Une modification décrite dans le plan, faite et validée selon les méthodes du plan.'), L('A new intended use.', 'Un nouvel usage prévu.'), L('None.', 'Aucun.')], answer: 1,
        why: L('The plan covers only what it describes, done the way it describes.', 'Le plan ne couvre que ce qu’il décrit, fait comme il le décrit.') },
      { q: L('A drift detector fires after a PACS update, with no known harm. What is the right first step?', 'Un détecteur de dérive se déclenche après une mise à jour du PACS, sans dommage connu. Quelle est la bonne première étape ?'),
        options: [L('Report a serious incident.', 'Déclarer un incident grave.'), L('Investigate locally and inform the manufacturer.', 'Enquêter localement et informer le fabricant.'), L('Retrain the model.', 'Réentraîner le modèle.'), L('Ignore it.', 'L’ignorer.')], answer: 1,
        why: L('An alarm is a reason to look. It becomes a safety matter if harm or a clear fall in performance is found.', 'Une alarme est une raison de regarder. Elle devient une question de sécurité si un dommage ou une nette baisse de performance est constaté.') }
    ],
    faults: [
      { set: { q1: 'A', q2: 'A', q3: 'C', q4: 'D', q5: 'A', q6: 'C', q7: 'C', check: false },
        report: L('“The manufacturer has an authorised change control plan, so it can also change the intended use or the architecture without a new assessment.”', '« Le fabricant a un plan de gestion des changements autorisé : il peut donc aussi changer l’usage prévu ou l’architecture sans nouvelle évaluation. »'),
        options: [L('Right: the plan authorises future changes.', 'Exact : le plan autorise les changements futurs.'), L('A plan covers only the modifications it describes; a new intended use or an undescribed architecture needs a new assessment.', 'Un plan ne couvre que les modifications qu’il décrit ; un nouvel usage ou une architecture non décrite demande une nouvelle évaluation.'), L('Plans only exist in the United States.', 'Les plans n’existent qu’aux États-Unis.'), L('Only the hospital can change the model.', 'Seul l’hôpital peut changer le modèle.')], answer: 1,
        why: L('Situations 2 and 5 belong in category B.', 'Les situations 2 et 5 relèvent de la catégorie B.') }
    ],
    export(st, v) { return { values: v, res: st.res, score: st.score }; }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
