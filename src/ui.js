/* Post-Deployment AI Lab: interface engine (stations, modes, languages, progress).
   Copyright (c) 2026 Shakib Youssef. MIT License. */
(function (G) {
  'use strict';
  const C = G.PDLCore, Plot = G.PDLPlot;
  const LAB = { stations: [], refs: {}, lang: 'en', mode: 'learn', cur: 0, version: '1.1.0', sync: false };
  const T = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[LAB.lang] !== undefined ? o[LAB.lang] : o.en));
  const fr = () => LAB.lang === 'fr';
  const num = (x, d) => { if (x === null || x === undefined || !isFinite(x)) return '–'; const s = (+x).toFixed(d === undefined ? 2 : d); return fr() ? s.replace('.', ',').replace('-', '−') : s.replace('-', '−'); };
  const pct = (x, d) => (x === null || x === undefined || !isFinite(x) ? '–' : num(100 * x, d === undefined ? 1 : d) + (fr() ? ' %' : '%'));
  const pp = (x, d) => (isFinite(x) ? (x > 0 ? '+' : '') + num(100 * x, d === undefined ? 1 : d) + (fr() ? ' pts' : ' pts') : '–');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); } if (html !== undefined) e.innerHTML = html; return e; };

  const UI = {
    'learn': { en: 'Learn', fr: 'Apprendre' }, 'fault': { en: 'Find the error', fr: 'Trouver l’erreur' }, 'exam': { en: 'Exam', fr: 'Examen' },
    'try': { en: 'Try', fr: 'À faire' }, 'criteria': { en: 'Success criteria', fr: 'Critères de réussite' },
    'notes': { en: 'Bench notes', fr: 'Notes de paillasse' }, 'refs': { en: 'Sources', fr: 'Sources' },
    'quiz': { en: 'Check your understanding', fr: 'Vérifiez votre compréhension' }, 'correct': { en: 'Correct.', fr: 'Exact.' }, 'wrong': { en: 'Not quite.', fr: 'Pas tout à fait.' },
    'report': { en: 'Monitoring report submitted by the team', fr: 'Rapport de surveillance remis par l’équipe' },
    'whatwrong': { en: 'What is wrong with this conclusion?', fr: 'Qu’est-ce qui ne va pas dans cette conclusion ?' },
    'nextfault': { en: 'Next case', fr: 'Cas suivant' }, 'reset': { en: 'Reset', fr: 'Réinitialiser' }, 'resample': { en: 'New sample', fr: 'Nouvel échantillon' },
    'station': { en: 'Station', fr: 'Station' }, 'theme': { en: 'Light or dark display', fr: 'Affichage clair ou sombre' },
    'about': { en: 'About', fr: 'À propos' }, 'edu': { en: 'For education only. Not for clinical use, and not for evaluating, buying or validating a medical device.', fr: 'Pour l’enseignement uniquement. Ni pour un usage clinique, ni pour évaluer, acheter ou valider un dispositif médical.' },
    'start': { en: 'Start the exam', fr: 'Commencer l’examen' }, 'submit': { en: 'Submit', fr: 'Valider' }, 'score': { en: 'Score', fr: 'Score' },
    'examintro': { en: 'Ten questions drawn at random from the ten stations, 15 minutes. You see the explanations at the end.', fr: 'Dix questions tirées au hasard dans les dix stations, 15 minutes. Les explications s’affichent à la fin.' },
    'again': { en: 'New exam', fr: 'Nouvel examen' }, 'left': { en: 'left', fr: 'restantes' }, 'best': { en: 'Best score', fr: 'Meilleur score' },
    'faultsdone': { en: 'cases solved', fr: 'cas résolus' }, 'menu': { en: 'Stations', fr: 'Stations' },
    'by': { en: 'By', fr: 'Par' }, 'with': { en: 'with', fr: 'avec' },
    'lane': { en: 'Lane', fr: 'Parcours' }, 'passed': { en: 'Passed', fr: 'Réussies' }, 'solved': { en: 'Solved', fr: 'Résolues' },
    'themeShort': { en: 'Light / dark', fr: 'Clair / sombre' }, 'home': { en: 'Home', fr: 'Accueil' }, 'tryL': { en: 'Try:', fr: 'À essayer :' },
    'prev': { en: '← Previous', fr: '← Précédente' }, 'next': { en: 'Next →', fr: 'Suivante →' },
    'passMsg': { en: 'Station passed. Every criterion is green.', fr: 'Station réussie. Tous les critères sont au vert.' },
    'eduShort': { en: 'For education only, not for clinical use', fr: 'Usage pédagogique, non clinique' }
  };
  const U = (k) => T(UI[k]);

  /* ---------- progress (stored only in this browser) ---------- */
  const KEY = 'pdl-progress-v1';
  let PROG = { crit: {}, quiz: {}, fault: {}, best: null };
  try { const s = G.localStorage && G.localStorage.getItem(KEY); if (s) PROG = Object.assign(PROG, JSON.parse(s)); } catch (e) { /* storage unavailable (private mode or file://) */ }
  const save = () => { try { G.localStorage.setItem(KEY, JSON.stringify(PROG)); } catch (e) { /* ignore */ } };

  /* ---------- station registry ---------- */
  LAB.def = function (d) { d.n = LAB.stations.length + 1; LAB.stations.push(d); d.values = d.values || defaults(d); d.ctx = { seed: d.seed || 1, extra: {} }; return d; };
  LAB.ref = function (key, r) { LAB.refs[key] = r; };
  function defaults(d) { const v = {}; for (const c of d.controls) if (c.id && c.type !== 'button') v[c.id] = c.value; return v; }
  function compute(d) { d.state = d.compute(d.values, d.ctx); return d.state; }
  function metCriteria(d) { const st = d.state || compute(d); return d.criteria.map((c) => { let ok = false; try { ok = !!c.test(st, d.values, d.ctx); } catch (e) { ok = false; } return ok; }); }

  /* ---------- page skeleton ---------- */
  function shell() {
    const root = $('#app'); root.innerHTML = '';
    const top = el('header', { class: 'top' });
    top.innerHTML = `<div class="live"><span class="dot" aria-hidden="true"></span><span id="labname">Post-Deployment AI Lab</span></div>
      <div class="sc"><span class="sl" id="slSt"></span><span class="sv big" id="sNum"></span></div>
      <div class="sc sm"><span class="sl" id="slLane"></span><span class="sv" id="sLane"></span></div>
      <div class="sc"><span class="sl" id="slPass"></span><span class="sv" id="sPass"></span></div>
      <div class="util"><a class="chip" id="hub" href="../index.html"></a>
      <span class="modes" role="tablist" aria-label="mode" style="display:contents"></span>
      <span class="lang" role="group" aria-label="language" style="display:contents"><button class="chip" type="button" data-l="en">EN</button><button class="chip" type="button" data-l="fr">FR</button></span>
      <button class="chip" id="theme" type="button"></button><button class="chip" id="aboutBtn" type="button"></button></div>`;
    root.appendChild(top);
    const body = el('div', { class: 'body' });
    body.appendChild(el('aside', { class: 'nav', id: 'nav' }));
    body.appendChild(el('main', { id: 'main', tabindex: '-1' }));
    body.appendChild(el('aside', { class: 'notes', id: 'notes', 'aria-label': 'notes' }));
    root.appendChild(body);
    root.appendChild(el('footer', { id: 'foot' }));
    for (const m of ['learn', 'fault', 'exam']) {
      const b = el('button', { class: 'chip', role: 'tab', 'data-m': m, type: 'button', onclick: () => setMode(m) }); $('.modes').appendChild(b);
    }
    top.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.l)));
    $('#theme').addEventListener('click', () => { const h = document.documentElement; h.dataset.theme = h.dataset.theme === 'dark' ? 'light' : 'dark'; redraw(); });
    $('#aboutBtn').addEventListener('click', about);
    let rt; G.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(redraw, 120); });
  }
  function chrome() {
    document.documentElement.lang = LAB.lang;
    $('#labname').textContent = fr() ? 'Labo de l’IA après mise en service' : 'Post-Deployment AI Lab';
    $('#slSt').textContent = U('station'); $('#slLane').textContent = U('lane'); $('#slPass').textContent = U(LAB.mode === 'fault' ? 'solved' : 'passed');
    $('#hub').textContent = U('home');
    document.querySelectorAll('.modes button').forEach((b) => { b.textContent = U(b.dataset.m); b.setAttribute('aria-selected', String(b.dataset.m === LAB.mode)); });
    document.querySelectorAll('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.l === LAB.lang)));
    $('#theme').textContent = U('themeShort'); $('#theme').title = U('theme');
    $('#aboutBtn').textContent = U('about');
    $('#foot').innerHTML = `<span>${U('by')} <b>Shakib Youssef</b>, ${fr() ? 'Ing.' : 'Eng.'} ${U('with')} <b>Hussein Harb</b>, PhD</span><span>v${LAB.version} · ${fr() ? 'Code MIT, contenu CC BY 4.0' : 'Code MIT, content CC BY 4.0'}</span><span class="edu">${U('edu')}</span>`;
    document.title = fr() ? 'Labo de l’IA après la mise en service' : 'Post-Deployment AI Lab';
  }
  function nav() {
    const n = $('#nav'); n.setAttribute('aria-label', U('menu'));
    n.innerHTML = `<div class="who">Shakib Youssef, ${fr() ? 'Ing.' : 'Eng.'}<br>Hussein Harb, PhD<br>${U('eduShort')}</div>`;
    const full = (d) => (LAB.mode === 'fault' ? (PROG.fault[d.id] || []).length === d.faults.length : (PROG.crit[d.id] || []).length === d.criteria.length);
    let g = null, ol = null, lane = null;
    LAB.stations.forEach((d, i) => {
      if (T(d.group) !== g) {
        g = T(d.group); const inG = LAB.stations.filter((x) => T(x.group) === g);
        lane = el('div', { class: 'lane' }, `<span>${esc(g)}</span><span>${inG.filter(full).length}/${inG.length}</span>`); n.appendChild(lane); ol = el('ol'); n.appendChild(ol);
      }
      const ok = full(d);
      const b = el('button', { type: 'button', class: 'st' + (ok ? ' full' : ''), 'aria-current': i === LAB.cur ? 'page' : 'false', onclick: () => go(i) },
        `<span class="n">${String(d.n).padStart(2, '0')}</span><span class="tt">${esc(T(d.title))}</span><span class="d" aria-hidden="true"></span><span class="sr">${ok ? U('passed') : ''}</span>`);
      const li = el('li'); li.appendChild(b); ol.appendChild(li);
    });
    n.style.display = LAB.mode === 'exam' ? 'none' : '';
    const d = LAB.stations[LAB.cur], tot = LAB.stations.length;
    $('#sNum').textContent = `${String(d.n).padStart(2, '0')} / ${tot}`; $('#sLane').textContent = T(d.group);
    $('#sPass').textContent = `${LAB.stations.filter(full).length} / ${tot}`;
  }

  /* ---------- one station ---------- */
  function station() {
    const d = LAB.stations[LAB.cur], main = $('#main'); main.innerHTML = '';
    const head = el('div', { class: 'head' }, `<div class="tags"><span class="tag mode">${U(LAB.mode)}</span><span class="tag">${esc(T(d.group))}</span></div><h1>${esc(T(d.title))}</h1><p class="idea">${T(d.message)}</p>`);
    main.appendChild(head);
    if (LAB.mode === 'learn') main.appendChild(el('p', { class: 'try' }, `<b>${U('tryL')}</b> ${T(d.task)}`));
    else main.appendChild(faultBox(d));
    const scene = el('div', { class: 'scene', id: 'scene' });
    d.charts.forEach((ch, k) => { const f = el('figure', { class: 'chart' + (ch.wide ? ' wide' : '') }); const cv = el('canvas', { id: 'cv' + k, role: 'img' }); f.appendChild(cv); if (ch.caption) f.appendChild(el('figcaption', null, '')); scene.appendChild(f); });
    main.appendChild(scene);
    const ctr = el('div', { class: 'controls' + (d.wide ? ' wide' : ''), id: 'controls' }); d.controls.forEach((c) => ctr.appendChild(control(d, c))); main.appendChild(ctr);
    main.appendChild(el('div', { class: 'readouts' + (d.wide ? ' wide' : ''), id: 'readouts', 'aria-live': 'polite' }));
    if (LAB.mode === 'learn') {
      main.appendChild(el('section', { class: 'crit' }, `<h2>${U('criteria')}</h2><ul id="crit"></ul><p class="pass" id="pass" hidden>${U('passMsg')}</p>`));
    }
    const pn = el('div', { class: 'pn' });
    pn.appendChild(el('button', { type: 'button', class: 'act ghost', onclick: () => go(LAB.cur - 1) }, U('prev'))).disabled = LAB.cur === 0;
    pn.appendChild(el('button', { type: 'button', class: 'act ghost', onclick: () => go(LAB.cur + 1) }, U('next'))).disabled = LAB.cur === LAB.stations.length - 1;
    main.appendChild(pn);
    notes(d); update(true);
  }
  function control(d, c) {
    const w = el('div', { class: 'ctl ctl-' + c.type });
    if (c.type === 'range') {
      const id = `${d.id}-${c.id}`;
      w.innerHTML = `<label for="${id}">${esc(T(c.label))} <output id="${id}-o"></output></label><input type="range" id="${id}" min="${c.min}" max="${c.max}" step="${c.step}">`;
      const inp = $('input', w); inp.value = d.values[c.id];
      inp.addEventListener('input', () => { d.values[c.id] = +inp.value; update(); });
    } else if (c.type === 'select') {
      const id = `${d.id}-${c.id}`;
      w.innerHTML = `<label for="${id}">${esc(T(c.label))}</label><select id="${id}">${c.options.map((o) => `<option value="${o.value}">${esc(T(o.label))}</option>`).join('')}</select>`;
      const s = $('select', w); s.value = d.values[c.id];
      s.addEventListener('change', () => { d.values[c.id] = s.value; update(); });
    } else if (c.type === 'toggle') {
      const id = `${d.id}-${c.id}`;
      w.innerHTML = `<label class="tog" for="${id}"><input type="checkbox" id="${id}"> ${esc(T(c.label))}</label>`;
      const s = $('input', w); s.checked = !!d.values[c.id];
      s.addEventListener('change', () => { d.values[c.id] = s.checked; update(); });
    } else if (c.type === 'button') {
      const b = el('button', { type: 'button', class: 'act', onclick: () => act(d, c.action) }, esc(T(c.label))); w.appendChild(b);
    }
    return w;
  }
  function syncControls(d) {
    for (const c of d.controls) {
      if (!c.id) continue; const e = document.getElementById(`${d.id}-${c.id}`); if (!e) continue;
      if (c.type === 'range') { if (+e.value !== d.values[c.id]) e.value = d.values[c.id]; const o = document.getElementById(`${d.id}-${c.id}-o`); if (o) o.textContent = c.fmt ? c.fmt(d.values[c.id], LAB.H) : num(d.values[c.id], (String(c.step).split('.')[1] || '').length); }
      else if (c.type === 'select') e.value = d.values[c.id]; else if (c.type === 'toggle') e.checked = !!d.values[c.id];
    }
  }
  function act(d, name) {
    const r = d.actions[name](d.ctx, d.values, d.state);
    if (r && typeof r.next === 'function') runJob(d, r); else update();
  }
  function runJob(d, gen) {
    if (LAB.sync) { let x; do { x = gen.next(); } while (!x.done); update(); return; }
    d.ctx.busy = true; update();
    const step = () => { const t0 = Date.now(); let x; do { x = gen.next(); } while (!x.done && Date.now() - t0 < 30); if (x.done) { d.ctx.busy = false; } if (LAB.stations[LAB.cur] === d) update(); if (!x.done) setTimeout(step, 0); };
    setTimeout(step, 0);
  }
  function update(full) {
    const d = LAB.stations[LAB.cur]; if (!d || LAB.mode === 'exam') return;
    compute(d); if (!G.document) return; syncControls(d);
    const st = d.state;
    d.charts.forEach((ch, k) => {
      const cv = document.getElementById('cv' + k); if (!cv) return;
      const wbox = cv.parentElement.clientWidth || 520;
      const P = new Plot(cv, { w: Math.max(260, Math.floor(wbox)), h: Math.round(Math.max(260, Math.floor(wbox)) * (ch.aspect || 0.56)), margin: ch.margin });
      try { ch.draw(P, st, d.values, LAB.H); } catch (e) { console.error(e); }
      cv.setAttribute('aria-label', T(ch.alt) || T(d.title));
    });
    const ro = $('#readouts');
    if (ro) ro.innerHTML = d.readouts(st, d.values, LAB.H, d.ctx).map((r) => `<div class="ro ${r.tone || ''}"><div class="rl">${r.label}</div><div class="rv">${r.value}</div>${r.note ? `<div class="rn">${r.note}</div>` : ''}</div>`).join('');
    if (LAB.mode === 'learn') {
      const met = metCriteria(d); const prev = new Set(PROG.crit[d.id] || []); let changed = false;
      met.forEach((m, i) => { if (m && !prev.has(d.criteria[i].id)) { prev.add(d.criteria[i].id); changed = true; } });
      if (changed) { PROG.crit[d.id] = Array.from(prev); save(); nav(); }
      const ps = $('#pass'); if (ps) ps.hidden = !met.every(Boolean);
      const ul = $('#crit'); if (ul) ul.innerHTML = d.criteria.map((c, i) => `<li class="${met[i] ? 'met' : prev.has(c.id) ? 'was' : ''}"><span class="ck" aria-hidden="true">${met[i] ? '●' : prev.has(c.id) ? '◐' : '○'}</span><span>${T(c.text)}</span><span class="sr">${met[i] ? (fr() ? 'atteint' : 'met') : (fr() ? 'non atteint' : 'not met')}</span></li>`).join('');
    }
  }
  function redraw() { if (LAB.mode === 'exam') return; update(); }
  function notes(d) {
    const n = $('#notes'); const refs = (d.refs || []).map((k) => LAB.refs[k]).filter(Boolean);
    n.innerHTML = `<h2>${U('notes')}</h2><div class="nb">${T(d.notes)}</div><h3>${U('refs')}</h3><ol class="refs">${refs.map((r) => `<li>${r.text}${r.doi ? ` <a href="https://doi.org/${r.doi}" rel="noopener" target="_blank">doi:${r.doi}</a>` : ''}${r.url ? ` <a href="${r.url}" rel="noopener" target="_blank">${r.urlText || 'link'}</a>` : ''}</li>`).join('')}</ol>`;
    if (LAB.mode === 'learn') n.appendChild(quizBox(d));
    n.style.display = LAB.mode === 'exam' ? 'none' : '';
  }
  function quizBox(d) {
    const box = el('section', { class: 'quiz' }); box.innerHTML = `<h2>${U('quiz')}</h2>`;
    d.quiz.forEach((q, qi) => {
      const f = el('fieldset'); f.innerHTML = `<legend>${T(q.q)}</legend>`;
      const fb = el('div', { class: 'fb', 'aria-live': 'polite' });
      q.options.forEach((o, oi) => {
        const b = el('button', { type: 'button', class: 'opt', onclick: () => {
          f.querySelectorAll('.opt').forEach((x) => x.classList.remove('yes', 'no'));
          const ok = oi === q.answer; b.classList.add(ok ? 'yes' : 'no');
          fb.innerHTML = `<b>${ok ? U('correct') : U('wrong')}</b> ${T(q.why)}`;
          if (ok) { const s = new Set(PROG.quiz[d.id] || []); s.add(qi); PROG.quiz[d.id] = Array.from(s); save(); }
        } }, esc(T(o)));
        f.appendChild(b);
      });
      f.appendChild(fb); box.appendChild(f);
    });
    return box;
  }
  function faultBox(d) {
    const k = d.faultIdx || 0, f = d.faults[k];
    Object.assign(d.values, defaults(d), f.set || {}); d.ctx.extra = {}; if (f.seed) d.ctx.seed = f.seed;
    const box = el('section', { class: 'fault' });
    box.innerHTML = `<div class="rep"><div class="rh">${U('report')} · ${k + 1}/${d.faults.length}</div><blockquote>${T(f.report)}</blockquote></div><h2>${U('whatwrong')}</h2>`;
    const fb = el('div', { class: 'fb', 'aria-live': 'polite' });
    f.options.forEach((o, oi) => {
      const b = el('button', { type: 'button', class: 'opt', onclick: () => {
        box.querySelectorAll('.opt').forEach((x) => x.classList.remove('yes', 'no'));
        const ok = oi === f.answer; b.classList.add(ok ? 'yes' : 'no');
        fb.innerHTML = `<b>${ok ? U('correct') : U('wrong')}</b> ${ok ? T(f.why) : ''}`;
        if (ok) { const s = new Set(PROG.fault[d.id] || []); s.add(k); PROG.fault[d.id] = Array.from(s); save(); nav(); }
      } }, esc(T(o)));
      box.appendChild(b);
    });
    box.appendChild(fb);
    if (d.faults.length > 1) box.appendChild(el('button', { type: 'button', class: 'act', onclick: () => { d.faultIdx = (k + 1) % d.faults.length; station(); } }, U('nextfault')));
    return box;
  }

  /* ---------- exam ---------- */
  let EX = null;
  function exam() {
    const main = $('#main'); main.innerHTML = ''; $('#notes').style.display = 'none'; $('#nav').style.display = 'none';
    if (!EX || EX.done === undefined) {
      main.innerHTML = `<div class="head"><h1>${U('exam')}</h1><p class="idea">${U('examintro')}</p>${PROG.best !== null ? `<p>${U('best')}: ${PROG.best}/10</p>` : ''}</div>`;
      main.appendChild(el('button', { type: 'button', class: 'act big', id: 'examStart', onclick: () => { startExam(); exam(); } }, U('start'))); return;
    }
    const left = Math.max(0, EX.end - Date.now());
    const box = el('div', { class: 'exam' });
    box.innerHTML = `<div class="head"><h1>${U('exam')}</h1><p class="timer" id="timer">${EX.done ? '' : fmtTime(left) + ' ' + U('left')}</p></div>`;
    EX.items.forEach((it, i) => {
      const q = it.q, f = el('fieldset', { class: 'eq' });
      f.innerHTML = `<legend><span class="qn">${i + 1}.</span> ${T(q.q)} <span class="from">(${U('station')} ${it.d.n})</span></legend>`;
      q.options.forEach((o, oi) => {
        const b = el('button', { type: 'button', class: 'opt' + (EX.ans[i] === oi ? ' sel' : '') + (EX.done ? (oi === q.answer ? ' yes' : EX.ans[i] === oi ? ' no' : '') : ''), onclick: () => { if (EX.done) return; EX.ans[i] = oi; exam(); } }, esc(T(o)));
        if (EX.done) b.disabled = true; f.appendChild(b);
      });
      if (EX.done) f.appendChild(el('div', { class: 'fb' }, T(q.why)));
      box.appendChild(f);
    });
    if (!EX.done) box.appendChild(el('button', { type: 'button', class: 'act big', id: 'examSubmit', onclick: finishExam }, U('submit')));
    else { box.insertBefore(el('p', { class: 'score', id: 'examScore' }, `${U('score')}: ${EX.score}/10`), box.children[1]); box.appendChild(el('button', { type: 'button', class: 'act big', onclick: () => { EX = null; exam(); } }, U('again'))); }
    main.appendChild(box);
  }
  function fmtTime(ms) { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function startExam(seed) {
    const r = C.rng(seed || (Date.now() & 0x7fffffff)); const pool = [];
    LAB.stations.forEach((d) => d.quiz.forEach((q) => pool.push({ d, q })));
    r.shuffle(pool); EX = { items: pool.slice(0, 10), ans: {}, end: Date.now() + 15 * 60000, done: false };
    clearInterval(LAB.timer); LAB.timer = setInterval(() => { if (!EX || EX.done) { clearInterval(LAB.timer); return; } const t = $('#timer'); const left = EX.end - Date.now(); if (left <= 0) finishExam(); else if (t) t.textContent = fmtTime(left) + ' ' + U('left'); }, 1000);
  }
  function finishExam() { if (!EX || EX.done) return; EX.done = true; EX.score = EX.items.filter((it, i) => EX.ans[i] === it.q.answer).length; PROG.best = Math.max(PROG.best || 0, EX.score); save(); clearInterval(LAB.timer); exam(); }

  /* ---------- about ---------- */
  function about() {
    const dlg = el('dialog', { class: 'about' });
    dlg.innerHTML = T(LAB.aboutHtml) + `<form method="dialog"><button class="act">OK</button></form>`;
    document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove());
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ---------- navigation and state ---------- */
  function go(i) { LAB.cur = Math.max(0, Math.min(LAB.stations.length - 1, i)); render(); const m = $('#main'); if (m && m.focus) m.focus({ preventScroll: true }); G.scrollTo && G.scrollTo(0, 0); }
  function setLang(l) { LAB.lang = l === 'fr' ? 'fr' : 'en'; render(); }
  function setMode(m) { LAB.mode = m; if (m !== 'exam') { EX = EX && EX.done === false ? EX : EX; } render(); }
  function render() { chrome(); nav(); if (LAB.mode === 'exam') exam(); else station(); }

  LAB.H = { T, num, pct, pp, esc, fr, C, U };
  LAB.start = function () {
    const q = new URLSearchParams(G.location ? G.location.search : '');
    const nl = (navigator.language || 'en').slice(0, 2);
    LAB.lang = q.get('lang') || (nl === 'fr' ? 'fr' : 'en');
    const th = q.get('theme') || (G.matchMedia && G.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = th;
    if (q.get('mode')) LAB.mode = q.get('mode');
    const s = q.get('station'); if (s) { const i = LAB.stations.findIndex((d) => d.id === s || String(d.n) === s); if (i >= 0) LAB.cur = i; }
    shell(); render();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw); // the canvas needs the embedded fonts
  };

  /* ---------- programmatic interface, used by the automated tests ---------- */
  G.PDL = {
    version: () => LAB.version,
    list: () => LAB.stations.map((d) => d.id),
    go: (id) => { go(LAB.stations.findIndex((d) => d.id === id)); },
    lang: (l) => setLang(l), mode: (m) => setMode(m),
    reset: (id) => { const d = byId(id); d.values = defaults(d); d.ctx = { seed: d.seed || 1, extra: {} }; if (LAB.stations[LAB.cur] === d) station(); },
    set: (id, v, seed) => { const d = byId(id); Object.assign(d.values, v); if (seed !== undefined) d.ctx.seed = seed; compute(d); if (LAB.stations[LAB.cur] === d && LAB.mode !== 'exam') update(); return true; },
    run: (id, action) => { const d = byId(id); const was = LAB.sync; LAB.sync = true; compute(d); act(d, action); LAB.sync = was; compute(d); return true; },
    criteria: (id) => { const d = byId(id); compute(d); return metCriteria(d); },
    export: (id) => { const d = byId(id); compute(d); return JSON.parse(JSON.stringify(d.export(d.state, d.values, d.ctx), (k, x) => (x instanceof Float64Array || x instanceof Uint8Array ? Array.from(x) : x))); },
    controls: (id) => byId(id).controls.map((c) => Object.assign({}, c, { label: undefined, fmt: undefined, options: c.options ? c.options.map((o) => o.value) : undefined })),
    faults: (id) => byId(id).faults.length,
    examStart: (seed) => { LAB.mode = 'exam'; startExam(seed); render(); }, examFinish: () => finishExam(),
    progress: () => JSON.parse(JSON.stringify(PROG))
  };
  function byId(id) { const d = LAB.stations.find((s) => s.id === id); if (!d) throw new Error('no station ' + id); return d; }
  G.LAB = LAB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
