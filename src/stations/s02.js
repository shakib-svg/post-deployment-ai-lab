/* Station 2: detecting drift without labels. Copyright (c) 2026 Shakib Youssef. CC BY-NC 4.0. */
(function (G) {
  'use strict';
  const LAB = G.LAB, C = G.PDLCore, L = (en, fr) => ({ en, fr });
  const TESTS = [
    { k: 'ksScore', en: 'KS on the model score', fr: 'KS sur le score du modèle' },
    { k: 'ksInput', en: 'KS on each input (Bonferroni)', fr: 'KS sur chaque entrée (Bonferroni)' },
    { k: 'mmd', en: 'Kernel test (MMD)', fr: 'Test à noyau (MMD)' },
    { k: 'c2st', en: 'Domain classifier', fr: 'Classifieur de domaine' }
  ];
  function shiftCond(type, s) {
    if (type === 'offset') return C.cond({ delta: 1.0 * s });
    if (type === 'noise') return C.cond({ tau: 1.2 * s });
    if (type === 'prev') return C.cond({ pi: 0.10 + 0.30 * s });
    const a = 1 - 0.6 * s; return C.cond({ a, tau: Math.sqrt(Math.max(0, 1 - a * a)) }); // 'hidden': contrast loss offset by noise
  }
  const feats = (x1, x2) => [x1, x2, x1 * x1, x2 * x2, x1 * x2];
  // Classifier two-sample test: quadratic logistic regression, half of the pooled data to train, half to test.
  function c2st(A, B, rng) {
    const n = A.y.length, N = 2 * n, idx = rng.shuffle(Array.from({ length: N }, (_, i) => i));
    const row = (i) => (i < n ? feats(A.x1[i], A.x2[i]) : feats(B.x1[i - n], B.x2[i - n]));
    const lab = (i) => (i < n ? 0 : 1), tr = idx.slice(0, N / 2), te = idx.slice(N / 2);
    const Xtr = tr.map(row), mu = [0, 1, 2, 3, 4].map((j) => C.mean(Xtr.map((r) => r[j]))), sd = [0, 1, 2, 3, 4].map((j) => C.sd(Xtr.map((r) => r[j])) || 1);
    const z = (r) => r.map((v, j) => (v - mu[j]) / sd[j]);
    const fit = C.fitLogistic(Xtr.map(z), tr.map(lab), { lambda: 0.01 });
    let k = 0; for (const i of te) { const r = z(row(i)); let e = fit.beta[0]; for (let j = 0; j < 5; j++) e += fit.beta[j + 1] * r[j]; if ((e >= 0 ? 1 : 0) === lab(i)) k++; }
    return { acc: k / te.length, k, nTest: te.length, p: C.binomSF(k, te.length, 0.5), beta: fit.beta, train: tr, test: te, mu, sd };
  }
  function allTests(A, B, rng, nPerm) {
    const ks = C.ks2(A.lp, B.lp), k1 = C.ks2(A.x1, B.x1), k2 = C.ks2(A.x2, B.x2);
    const XA = Array.from(A.x1, (v, i) => [v, A.x2[i]]), XB = Array.from(B.x1, (v, i) => [v, B.x2[i]]);
    const mmd = C.mmdTest(XA, XB, nPerm, rng), cl = c2st(A, B, rng);
    return { ksScore: ks.p, ksInput: Math.min(1, 2 * Math.min(k1.p, k2.p)), mmd: mmd.p, c2st: cl.p, detail: { ks, k1, k2, mmd, cl } };
  }
  LAB.def({
    id: 's2', seed: 21,
    group: L('When the world changes', 'Quand le monde change'),
    title: L('Detecting drift without labels', 'Détecter une dérive sans étiquettes'),
    message: L('Before any diagnosis is confirmed, you can still ask whether this month’s studies look like the acceptance-test studies.',
      'Avant toute confirmation des diagnostics, on peut déjà se demander si les examens du mois ressemblent à ceux du test d’acceptation.'),
    task: L('Compare four detectors. First run 100 windows with no shift to see their false-alarm rate. Then try each type of shift and find the window size each detector needs. Finally, look for a shift that all of them struggle to see.',
      'Comparez quatre détecteurs. Lancez d’abord 100 fenêtres sans dérive pour voir leur taux de fausses alarmes. Essayez ensuite chaque type de dérive et cherchez la taille de fenêtre nécessaire à chaque détecteur. Enfin, cherchez une dérive que tous peinent à voir.'),
    controls: [
      { id: 'type', type: 'select', label: L('Type of change', 'Type de changement'), value: 'offset', options: [
        { value: 'offset', label: L('Scanner offset on feature 1', 'Décalage du scanner sur la caractéristique 1') },
        { value: 'noise', label: L('Extra noise on feature 1', 'Bruit ajouté sur la caractéristique 1') },
        { value: 'prev', label: L('More patients with the disease', 'Plus de patients malades') },
        { value: 'hidden', label: L('Less contrast hidden by noise', 'Moins de contraste masqué par du bruit') }] },
      { id: 's', type: 'range', label: L('Size of the change', 'Ampleur du changement'), min: 0, max: 1, step: 0.05, value: 0.5 },
      { id: 'n', type: 'range', label: L('Studies per window', 'Examens par fenêtre'), min: 20, max: 200, step: 10, value: 100 },
      { type: 'button', label: L('Run 100 windows', 'Lancer 100 fenêtres'), action: 'power' },
      { type: 'button', label: L('New window', 'Nouvelle fenêtre'), action: 'resample' }
    ],
    actions: {
      resample: (ctx) => { ctx.seed += 1; },
      power: function* (ctx, v) {
        const R = ctx.windows || 100, key = `${v.type}|${v.s}|${v.n}`, rej = { ksScore: 0, ksInput: 0, mmd: 0, c2st: 0 };
        const r = C.rng(5000 + ctx.seed), c = shiftCond(v.type, v.s);
        for (let w = 0; w < R; w++) {
          const A = C.sample(r, v.n, C.cond()), B = C.sample(r, v.n, c), t = allTests(A, B, r, 99);
          for (const k in rej) if (t[k] < 0.05) rej[k]++;
          ctx.extra.progress = (w + 1) / R; yield;
        }
        ctx.extra.power = { key, R, rate: Object.fromEntries(Object.entries(rej).map(([k, x]) => [k, x / R])) };
        ctx.extra.progress = null;
      }
    },
    compute(v, ctx) {
      const r = C.rng(9000 + ctx.seed), c = shiftCond(v.type, v.s);
      const A = C.sample(r, v.n, C.cond()), B = C.sample(r, v.n, c), t = allTests(A, B, r, 199);
      const key = `${v.type}|${v.s}|${v.n}`, pw = ctx.extra.power && ctx.extra.power.key === key ? ctx.extra.power : null;
      return { A, B, t, pw, cond: c, busy: ctx.busy, progress: ctx.extra.progress };
    },
    charts: [
      { aspect: 0.66, alt: L('Detection rate of each test', 'Taux de détection de chaque test'), draw(P, st, v, H) {
        P.frame({ x: [0.4, 4.6], y: [0, 1], xticks: [1, 2, 3, 4], xfmt: (x) => ['', 'KS score', H.fr() ? 'KS entrées' : 'KS inputs', 'MMD', H.fr() ? 'Classifieur' : 'Classifier'][x], ylabel: H.fr() ? 'Part des fenêtres en alarme' : 'Share of windows in alarm', yfmt: (y) => Math.round(100 * y) + '%', title: st.pw ? (H.fr() ? `Taux d’alarme sur ${st.pw.R} fenêtres (p < 0,05)` : `Alarm rate over ${st.pw.R} windows (p < 0.05)`) : (H.fr() ? 'Cliquez sur « Lancer 100 fenêtres »' : 'Click “Run 100 windows”') });
        if (st.pw) TESTS.forEach((t, i) => { const x = st.pw.rate[t.k]; P.bars([i + 1], [x], 0.6, { color: P.constructor.color(i + 1) }); P.text(i + 1, Math.min(0.95, x + 0.05), Math.round(100 * x) + '%', { bold: true }); });
        else if (st.progress) P.text(2.5, 0.5, Math.round(100 * st.progress) + '%', { bold: true });
        P.hline(0.05, { color: P.col.muted }); P.hline(0.8, { color: P.constructor.color(3), dash: [2, 3] });
        P.text(4.55, 0.83, H.fr() ? 'puissance 80 %' : '80% power', { align: 'right', color: P.constructor.color(3) });
      } },
      { aspect: 0.66, alt: L('Reference window and current window', 'Fenêtre de référence et fenêtre actuelle'), draw(P, st, v, H) {
        P.frame({ x: [-4, 6], y: [-4, 6], xlabel: H.fr() ? 'Caractéristique 1' : 'Feature 1', ylabel: H.fr() ? 'Caractéristique 2' : 'Feature 2', title: H.fr() ? 'Une fenêtre : référence et mois actuel' : 'One window: reference and current month' });
        P.dots(Array.from(st.A.x1), Array.from(st.A.x2), { color: P.constructor.color(7), r: 2.4, label: H.fr() ? 'Référence' : 'Reference' });
        P.dots(Array.from(st.B.x1), Array.from(st.B.x2), { color: P.constructor.color(2), r: 2.4, hollow: true, width: 1.2, label: H.fr() ? 'Mois actuel' : 'Current month' });
        P.legend('left');
      } }
    ],
    readouts(st, v, H) {
      const pv = (p) => (p < 0.001 ? '< ' + H.num(0.001, 3) : H.num(p, 3));
      const out = TESTS.map((t) => ({ label: (H.fr() ? t.fr : t.en) + (H.fr() ? ' : p de cette fenêtre' : ': p for this window'), value: pv(st.t[t.k]), note: st.pw ? (H.fr() ? 'alarme dans ' : 'alarm in ') + H.pct(st.pw.rate[t.k], 0) + (H.fr() ? ' des fenêtres' : ' of windows') : '', tone: st.t[t.k] < 0.05 ? 'bad' : 'ok' }));
      out.push({ label: H.fr() ? 'Ce qui a changé' : 'What changed', value: v.type === 'prev' ? H.pct(st.cond.pi, 0) : v.type === 'offset' ? 'δ = ' + H.num(st.cond.delta, 2) : v.type === 'noise' ? 'τ = ' + H.num(st.cond.tau, 2) : 'a = ' + H.num(st.cond.a, 2), note: (H.fr() ? 'sensibilité ' : 'sensitivity ') + H.pct(C.metrics(st.cond).sens) });
      if (st.busy) out.push({ label: H.fr() ? 'Calcul' : 'Running', value: Math.round(100 * (st.progress || 0)) + '%' });
      return out;
    },
    criteria: [
      { id: 'null', text: L('With no change at all, run 100 windows: every detector raises an alarm in about 5% of windows (between 1% and 12%).', 'Sans aucun changement, lancez 100 fenêtres : chaque détecteur déclenche une alarme dans environ 5 % des fenêtres (entre 1 % et 12 %).'), test: (st, v) => st.pw && v.s === 0 && Object.values(st.pw.rate).every((x) => x >= 0.01 && x <= 0.12) },
      { id: 'offset', text: L('For a scanner offset of 0.5, find a window size at which the kernel test detects the change in at least 80% of windows.', 'Pour un décalage du scanner de 0,5, trouvez une taille de fenêtre à laquelle le test à noyau détecte le changement dans au moins 80 % des fenêtres.'), test: (st, v) => st.pw && v.type === 'offset' && Math.abs(v.s - 0.5) < 1e-9 && st.pw.rate.mmd >= 0.8 },
      { id: 'spread', text: L('With extra noise on feature 1, show that the kernel test or the classifier detects the change at least twice as often as the KS test on the score (and in at least half of the windows).', 'Avec du bruit ajouté sur la caractéristique 1, montrez que le test à noyau ou le classifieur détecte le changement au moins deux fois plus souvent que le test KS sur le score (et dans au moins la moitié des fenêtres).'), test: (st, v) => st.pw && v.type === 'noise' && Math.max(st.pw.rate.mmd, st.pw.rate.c2st) >= Math.max(0.5, 2 * st.pw.rate.ksScore) },
      { id: 'hidden', text: L('Find a harmful change (sensitivity down by 10 points or more) that every detector misses in more than half of the windows of 200 studies.', 'Trouvez un changement nocif (sensibilité en baisse d’au moins 10 points) que chaque détecteur manque dans plus de la moitié des fenêtres de 200 examens.'), test: (st, v) => st.pw && v.n === 200 && C.metrics(st.cond).sens <= C.REF.sens - 0.10 && Object.values(st.pw.rate).every((x) => x < 0.5) }
    ],
    notes: {
      en: `<p>Confirmed diagnoses arrive late, but the images and the model outputs are available at once. A <b>two-sample test</b> asks whether this month’s window of studies could come from the same distribution as a reference window from the acceptance test.</p>
<p><b>KS on the score.</b> The Kolmogorov–Smirnov statistic is the largest gap between the two empirical distribution functions of the model output, D = max |F₁(s) − F₂(s)|. Testing the output of the model itself is a cheap, label-free check that Rabanser et al. found to work well.</p>
<p><b>KS on each input.</b> The same test on feature 1 and on feature 2, with a Bonferroni correction (each p-value multiplied by 2), so that the family still has a 5% false-alarm rate.</p>
<p><b>Kernel test (MMD).</b> The maximum mean discrepancy compares the two clouds of points as a whole, with a Gaussian kernel whose width is the median distance between points:</p>
<span class="eq">MMD² = E k(x,x′) + E k(y,y′) − 2 E k(x,y)</span>
<p>Its p-value comes from 199 random permutations of the window labels (99 in the repeated runs).</p>
<p><b>Domain classifier.</b> A logistic regression with quadratic terms tries to tell reference studies from current studies. It is trained on half the pooled data; on the other half, an accuracy clearly above 50% (exact binomial test) means the two windows differ. Koch et al. found classifier-based tests the best overall on retinal images.</p>
<div class="box">At p &lt; 0.05, one window in twenty raises an alarm even when nothing has changed. A test that runs every month will cry wolf about once in a year and a half. Station 8 deals with this.</div>
<p>Extra noise on one input widens it without moving its mean; summarised into one score, the change is diluted, and a test on the whole cloud of points sees it better. When lower contrast is compensated by noise, the input distribution among healthy studies does not change at all: only the 10% of diseased studies look different, so every detector needs far more data.</p>`,
      fr: `<p>Les diagnostics confirmés arrivent tard, mais les images et les sorties du modèle sont disponibles tout de suite. Un <b>test à deux échantillons</b> demande si la fenêtre d’examens du mois peut provenir de la même distribution qu’une fenêtre de référence issue du test d’acceptation.</p>
<p><b>KS sur le score.</b> La statistique de Kolmogorov–Smirnov est le plus grand écart entre les deux fonctions de répartition empiriques de la sortie du modèle, D = max |F₁(s) − F₂(s)|. Tester la sortie du modèle est un contrôle simple, sans étiquettes, que Rabanser et al. ont trouvé efficace.</p>
<p><b>KS sur chaque entrée.</b> Le même test sur la caractéristique 1 et sur la caractéristique 2, avec une correction de Bonferroni (chaque p multiplié par 2), pour que l’ensemble garde 5 % de fausses alarmes.</p>
<p><b>Test à noyau (MMD).</b> La « maximum mean discrepancy » compare les deux nuages de points dans leur ensemble, avec un noyau gaussien dont la largeur est la distance médiane entre les points :</p>
<span class="eq">MMD² = E k(x,x′) + E k(y,y′) − 2 E k(x,y)</span>
<p>Sa valeur p vient de 199 permutations aléatoires des étiquettes des fenêtres (99 dans les répétitions).</p>
<p><b>Classifieur de domaine.</b> Une régression logistique avec termes quadratiques essaie de distinguer les examens de référence des examens actuels. Elle est entraînée sur la moitié des données ; sur l’autre moitié, une exactitude nettement supérieure à 50 % (test binomial exact) signifie que les deux fenêtres diffèrent. Koch et al. ont trouvé les tests par classifieur les meilleurs dans l’ensemble, sur des images de rétine.</p>
<div class="box">Avec p &lt; 0,05, une fenêtre sur vingt déclenche une alarme même quand rien n’a changé. Un test lancé chaque mois criera au loup environ une fois tous les dix-huit mois. La station 8 traite ce problème.</div>
<p>Du bruit ajouté sur une entrée l\u2019élargit sans déplacer sa moyenne ; résumé en un seul score, le changement se dilue, et un test sur tout le nuage de points le voit mieux. Quand une baisse de contraste est compensée par du bruit, la distribution des entrées chez les patients sains ne change pas du tout : seuls les 10 % de malades sont différents, et tous les détecteurs ont besoin de beaucoup plus de données.</p>`
    },
    refs: ['rabanser2019', 'koch2024', 'gretton2012', 'lopezpaz2017', 'massey1951'],
    quiz: [
      { q: L('A detector uses p < 0.05 every month and nothing changes for two years. How many false alarms do you expect?', 'Un détecteur utilise p < 0,05 chaque mois et rien ne change pendant deux ans. Combien de fausses alarmes attendez-vous ?'),
        options: [L('None.', 'Aucune.'), L('About one (24 × 0.05 = 1.2).', 'Environ une (24 × 0,05 = 1,2).'), L('About five.', 'Environ cinq.'), L('Exactly 5%.', 'Exactement 5 %.')], answer: 1,
        why: L('Each monthly test has a 5% chance of a false alarm, so 24 tests give 1.2 on average.', 'Chaque test mensuel a 5 % de risque de fausse alarme : 24 tests en donnent 1,2 en moyenne.') },
      { q: L('Why does the domain classifier use quadratic terms?', 'Pourquoi le classifieur de domaine utilise-t-il des termes quadratiques ?'),
        options: [L('To be faster.', 'Pour aller plus vite.'), L('A linear boundary can only detect a shift of the mean; squares let it detect a change of spread.', 'Une frontière linéaire ne détecte qu’un déplacement de la moyenne ; les carrés lui permettent de détecter un changement de dispersion.'), L('Because the inputs are images.', 'Parce que les entrées sont des images.'), L('To avoid the permutation test.', 'Pour éviter le test de permutation.')], answer: 1,
        why: L('Extra noise leaves the mean of feature 1 unchanged and only widens it. A linear classifier cannot separate the two windows; a quadratic one can.', 'Le bruit ajouté laisse la moyenne de la caractéristique 1 inchangée et l’élargit seulement. Un classifieur linéaire ne peut pas séparer les deux fenêtres ; un classifieur quadratique le peut.') },
      { q: L('A drift detector raises an alarm. What does it prove?', 'Un détecteur de dérive déclenche une alarme. Que prouve-t-elle ?'),
        options: [L('That the model’s performance has dropped.', 'Que la performance du modèle a baissé.'), L('That the studies differ from the reference; whether performance changed needs labels or further analysis.', 'Que les examens diffèrent de la référence ; savoir si la performance a changé demande des étiquettes ou une analyse plus poussée.'), L('That the model must be retrained.', 'Qu’il faut réentraîner le modèle.'), L('Nothing, drift tests are useless.', 'Rien, ces tests sont inutiles.')], answer: 1,
        why: L('A shift can be harmless (an offset that the model tolerates) or harmful. The alarm starts an investigation.', 'Un changement peut être sans effet (un décalage que le modèle tolère) ou nocif. L’alarme déclenche une enquête.') }
    ],
    faults: [
      { set: { type: 'hidden', s: 1, n: 200 },
        report: L('“None of our four drift detectors raised an alarm on this month’s 200 studies, so the scanner change had no effect on the model.”', '« Aucun de nos quatre détecteurs n’a déclenché d’alarme sur les 200 examens du mois : le changement de scanner n’a donc eu aucun effet sur le modèle. »'),
        options: [L('Correct: four detectors cannot all be wrong.', 'Exact : quatre détecteurs ne peuvent pas tous se tromper.'), L('Absence of an alarm is not evidence of no harm: some harmful changes leave the input distribution almost unchanged.', 'L’absence d’alarme ne prouve pas l’absence de dommage : certains changements nocifs laissent presque intacte la distribution des entrées.'), L('The threshold of 0.05 is too strict.', 'Le seuil de 0,05 est trop strict.'), L('Detectors only work on the score.', 'Les détecteurs ne fonctionnent que sur le score.')], answer: 1,
        why: L('Here contrast fell to 0.4 and the noise kept the healthy distribution identical. Sensitivity dropped by about 16 points, yet with 200 studies each detector fires only occasionally.', 'Ici le contraste est tombé à 0,4 et le bruit a gardé la distribution des sains identique. La sensibilité a baissé d’environ 16 points, mais avec 200 examens chaque détecteur ne réagit qu’occasionnellement.') }
    ],
    export(st, v, ctx) {
      const d = st.t.detail, pick = (S) => ({ x1: Array.from(S.x1), x2: Array.from(S.x2), lp: Array.from(S.lp) });
      return { values: v, ref: pick(st.A), cur: pick(st.B), p: { ksScore: st.t.ksScore, ksInput: st.t.ksInput, mmd: st.t.mmd, c2st: st.t.c2st },
        ks: { score: d.ks, x1: d.k1, x2: d.k2 }, mmd: d.mmd, c2st: { acc: d.cl.acc, k: d.cl.k, nTest: d.cl.nTest, p: d.cl.p, beta: d.cl.beta, train: d.cl.train, test: d.cl.test }, power: st.pw };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
