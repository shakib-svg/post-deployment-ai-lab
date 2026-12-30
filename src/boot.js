/* Post-Deployment AI Lab: start-up and "About" text. Copyright (c) 2026 Shakib Youssef. MIT License. */
(function (G) {
  'use strict';
  const LAB = G.LAB;
  LAB.aboutHtml = {
    en: `<h2>Post-Deployment AI Lab</h2>
<p>A free, bilingual laboratory about what happens to a medical AI model <b>after</b> its acceptance test: silent failure after a scanner change, drift detection without labels, estimating performance without labels, delayed labels, prevalence change, failing subgroups, feedback loops, alarm rules, model updating and change control.</p>
<p>All data are synthetic. Every number shown can be recomputed: the repository contains scripts that export the results from this page and check them against SciPy and scikit-learn, in three browser engines.</p>
<p><b>Authors.</b> Shakib Youssef, Eng. (Univ Brest, LaTIM, INSERM UMR 1101), with Hussein Harb, PhD (University of California, Davis).</p>
<p><b>Licence.</b> Code under the MIT License; text and figures under CC BY 4.0. Your progress is stored only in this browser. Visual design adapted from AI Labs by Hussein Harb, with permission; fonts IBM Plex (SIL Open Font License).</p>
<p><b>For education only.</b> Not for clinical use, and not for evaluating, buying or validating a medical device. Regulatory texts change: always read the current version.</p>`,
    fr: `<h2>Labo de l’IA après la mise en service</h2>
<p>Un laboratoire gratuit et bilingue sur ce qui arrive à un modèle d’IA médicale <b>après</b> son test d’acceptation : défaillance silencieuse après un changement de scanner, détection de dérive sans étiquettes, estimation de la performance sans étiquettes, étiquettes tardives, changement de prévalence, sous-groupes qui décrochent, boucles de rétroaction, règles d’alarme, mise à jour du modèle et maîtrise des modifications.</p>
<p>Toutes les données sont synthétiques. Chaque valeur affichée peut être recalculée : le dépôt contient des scripts qui exportent les résultats de cette page et les comparent à SciPy et scikit-learn, dans trois moteurs de navigateur.</p>
<p><b>Auteurs.</b> Shakib Youssef, Ing. (Univ Brest, LaTIM, INSERM UMR 1101), avec Hussein Harb, PhD (University of California, Davis).</p>
<p><b>Licence.</b> Code sous licence MIT ; textes et figures sous CC BY 4.0. Votre progression est enregistrée uniquement dans ce navigateur. Design adapté d’AI Labs de Hussein Harb, avec son accord ; polices IBM Plex (SIL Open Font License).</p>
<p><b>Pour l’enseignement uniquement.</b> Ni pour un usage clinique, ni pour évaluer, acheter ou valider un dispositif médical. Les textes réglementaires évoluent : lisez toujours la version en vigueur.</p>`
  };
  if (G.document) G.document.addEventListener('DOMContentLoaded', () => LAB.start());
})(typeof globalThis !== 'undefined' ? globalThis : this);
