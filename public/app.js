'use strict';
/* Formel-Lingo – Frontend (Vanilla JS, kein Build-Schritt).
   Ansichten: Login · Kurse · Lernpfad/Lektion · Admin (Kurse, Pfade, Übungen, Benutzer). */

const $ = id => document.getElementById(id);
const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tex = s => { try { return katex.renderToString(String(s ?? ''), { throwOnError: false, strict: 'ignore', trust: false }); } catch { return esc(s); } };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
const app = $('app');

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method, credentials: 'same-origin',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* leer */ }
  if (!res.ok) { const e = new Error(data?.error || `Fehler ${res.status}`); e.status = res.status; throw e; }
  return data;
}

/* ───────── Zustand & Grundgerüst ───────── */
let me = null, cfg = {}, stats = { xp: 0, streak: 0, dxp: 0 };
let ACT = {}, reload = () => {};
const BASE_ACT = {
  async logout() { try { await api('/logout', { method: 'POST' }); } catch { /* egal */ } me = null; stats = { xp: 0, streak: 0, dxp: 0 }; location.hash = '#/'; await loadMe(); route(); },
  pw() {
    dialog(`<h2>Passwort ändern</h2>
      <label>Aktuelles Passwort<input name="current" type="password" autocomplete="current-password" required></label>
      <label>Neues Passwort (mind. 8 Zeichen)<input name="next" type="password" autocomplete="new-password" minlength="8" required></label>`,
      async fd => { await api('/password', { method: 'POST', body: { current: fd.get('current'), next: fd.get('next') } }); });
  },
};
const setActs = o => { ACT = { ...BASE_ACT, ...o }; };

function shell(inner, wide = false) {
  const adm = me?.role === 'admin';
  app.innerHTML = `<header class="top"><div class="wrap${wide ? ' wide' : ''}">
    <a class="brand" href="#/">Formel-Lingo</a>
    <span class="stat" title="Tage in Folge">🔥 <span id="st">${stats.streak}</span></span>
    <span class="stat" title="XP">⚡ <span id="xp">${stats.xp}</span></span>
    <details class="menu"><summary>${esc(me.username)}</summary><div class="pop">
      <a href="#/">Kurse</a>${adm ? '<a href="#/admin">Admin</a>' : ''}
      <button data-act="pw">Passwort ändern</button><button data-act="logout">Abmelden</button></div></details>
    </div></header><main class="wrap${wide ? ' wide' : ''}">${inner}</main>`;
}
const loading = wide => shell('<p class="note">Lade …</p>', wide);
function fail(e, wide) {
  if (e.status === 401) { me = null; return viewAuth(); }
  shell(`<p class="err">${esc(e.message)}</p><p><a href="#/">Zurück</a></p>`, wide);
}

app.addEventListener('click', e => {
  const menu = e.target.closest('details.menu');
  if (menu && e.target.closest('.pop a, .pop button')) menu.open = false;
  const b = e.target.closest('[data-act]');
  const f = b && ACT[b.dataset.act];
  if (f) { e.preventDefault(); f(b.dataset, b); }
});
document.addEventListener('click', e => { if (!e.target.closest('.menu')) qa('details.menu[open]').forEach(d => { d.open = false; }); });

/* Dialog-Helfer */
function dialog(html, onSubmit, { submit = 'Speichern' } = {}) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog" class="dform">${html}<p class="err" role="alert"></p>
    <div class="acts end"><button type="button" class="btn" data-x>Abbrechen</button><button class="btn pri">${esc(submit)}</button></div></form>`;
  document.body.append(d);
  const f = q('form', d), err = q('.err', d);
  d.addEventListener('close', () => d.remove());
  q('[data-x]', d).onclick = () => d.close();
  f.addEventListener('submit', async e => {
    e.preventDefault(); err.textContent = '';
    try { await onSubmit(new FormData(f), f); d.close(); } catch (x) { err.textContent = x.message; }
  });
  d.showModal();
  q('input,textarea,select', d)?.focus();
  return d;
}

/* ───────── Start & Routing ───────── */
async function loadMe() {
  try { const r = await api('/me'); me = r.user; cfg = r; if (r.stats) stats = r.stats; }
  catch (e) { app.innerHTML = `<main class="wrap"><p class="err">${esc(e.message)}</p></main>`; throw e; }
}

function route() {
  closeLayers();
  if (!me) return viewAuth();
  const h = location.hash.replace(/^#/, '') || '/';
  let m;
  if (h === '/') return viewCourses();
  if ((m = h.match(/^\/c\/(\d+)$/))) return viewCourse(+m[1]);
  if (me.role === 'admin') {
    if (h === '/admin') return viewAdmin();
    if ((m = h.match(/^\/admin\/c\/(\d+)$/))) return viewAdminCourse(+m[1]);
    if (h === '/admin/users') return viewAdminUsers();
  }
  location.hash = '#/';
}

/* ───────── Login / Registrierung ───────── */
function viewAuth(mode = 'login') {
  const reg = mode === 'register';
  setActs({ mode: d => viewAuth(d.m) });
  app.innerHTML = `<main class="wrap auth"><h1>Formel-Lingo</h1>
    <p class="sub">${reg ? (cfg.firstUser ? 'Der erste Account wird automatisch Admin.' : 'Konto erstellen – dein Fortschritt wird gespeichert.') : 'Melde dich an, um weiterzulernen.'}</p>
    <form id="af" class="card">
      <label>Benutzername<input name="username" autocomplete="username" required minlength="3" maxlength="32" autocapitalize="none" spellcheck="false"></label>
      <label>Passwort<input name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="${reg ? 8 : 1}" maxlength="128"></label>
      ${reg && cfg.inviteRequired ? '<label>Einladungscode<input name="invite" required autocomplete="off"></label>' : ''}
      <p class="err" id="ae" role="alert"></p>
      <button class="big">${reg ? 'Registrieren' : 'Anmelden'}</button>
    </form>
    ${reg ? '<p class="note"><button class="reset" data-act="mode" data-m="login">Schon ein Konto? Anmelden</button></p>'
      : (cfg.registrationOpen ? `<p class="note"><button class="reset" data-act="mode" data-m="register">${cfg.firstUser ? 'Noch kein Konto – Admin-Account erstellen' : 'Noch kein Konto? Registrieren'}</button></p>` : '')}
  </main>`;
  q('#af').addEventListener('submit', async e => {
    e.preventDefault();
    q('#ae').textContent = '';
    try { const r = await api(reg ? '/register' : '/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); me = r.user; stats = r.stats; route(); }
    catch (x) { q('#ae').textContent = x.message; }
  });
  q('input[name=username]').focus();
}

/* ───────── Kursliste ───────── */
async function viewCourses() {
  setActs({}); loading();
  let r; try { r = await api('/courses'); } catch (e) { return fail(e); }
  const list = r.courses.map(c => {
    const pct = Math.round(c.mastery * 100);
    return `<a class="course" href="#/c/${c.id}"><b>${esc(c.title)}</b>${c.published ? '' : ' <span class="pill">Entwurf</span>'}
      <p class="muted">${esc(c.description)}</p><div class="meter"><i style="width:${pct}%"></i></div>
      <p class="muted" style="margin:6px 0 0">${c.units} Pfade · ${c.exercises} Übungen · ${pct}% sicher</p></a>`;
  }).join('');
  shell(`<h1>Deine Kurse</h1><p class="sub">Wähle einen Kurs und trainiere Formel für Formel.</p>${list ||
    `<div class="card"><p>Noch keine Kurse vorhanden.</p>${me.role === 'admin' ? '<a class="btn pri" href="#/admin">Im Admin-Bereich einen Kurs anlegen</a>' : '<p class="muted">Sobald ein Kurs freigegeben ist, erscheint er hier.</p>'}</div>`}`);
}

/* ───────── Kurs: Lernpfad ───────── */
let C = null, B = {}, U = [], ALL = [];
const box = l => B[l.id] || 0;
const mast = u => u.exercises.length ? Math.round(u.exercises.reduce((a, l) => a + Math.min(box(l), 4), 0) / (u.exercises.length * 4) * 100) : 0;
const full = l => `${l.lhs} ${l.op} ${l.rhs}`;

async function viewCourse(id) {
  setActs({}); loading();
  let r; try { r = await api('/courses/' + id); } catch (e) { return fail(e); }
  C = r.course; B = r.progress || {}; stats = r.stats; U = C.units; ALL = [];
  U.forEach(u => u.exercises.forEach(l => { l.u = u; ALL.push(l); }));
  paintCourse();
}

function paintCourse() {
  let armed = false;
  setActs({
    start: d => start(d.u === undefined ? null : +d.u),
    sheet: d => sheet(+d.u),
    async reset(d, b) {
      if (!armed) { armed = true; b.textContent = 'Wirklich zurücksetzen? Nochmals tippen'; setTimeout(() => { armed = false; b.textContent = 'Fortschritt in diesem Kurs zurücksetzen'; }, 4000); return; }
      try { await api(`/courses/${C.id}/reset`, { method: 'POST' }); B = {}; paintCourse(); } catch (e) { b.textContent = e.message; }
    },
  });
  shell(`<p class="crumb"><a href="#/">← Alle Kurse</a></p><h1>${esc(C.title)}</h1>
    <p class="sub">${esc(C.description || 'Tippe ein Kapitel an. Was du falsch hast, kommt später wieder – bis es sitzt.')}</p>
    <button class="big alt" data-act="start"${ALL.length ? '' : ' disabled'}>Schwächste Gesetze wiederholen</button>
    <div class="dayrow"><b>Tagesziel</b> · <span id="dg"></span><div class="goal"><i id="gb"></i></div></div>
    <div class="path" id="path"></div>
    ${U.length ? '' : '<p class="note">In diesem Kurs gibt es noch keine Inhalte.</p>'}
    <p class="note">Dein Fortschritt wird in deinem Konto gespeichert.</p>
    <button class="reset" data-act="reset">Fortschritt in diesem Kurs zurücksetzen</button>`);
  const off = [0, 70, 100, 70, 0, -70, -100, -70];
  $('path').innerHTML = U.map((u, i) => {
    const m = mast(u), c = 263.9, n = u.exercises.length;
    return `<div class="unit" style="transform:translateX(${off[i % 8]}px)">
      <button class="node${m >= 100 ? ' done' : ''}" data-act="start" data-u="${i}"${n ? '' : ' disabled'} aria-label="${esc(u.title)} üben">
        <svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="42" fill="none" stroke="var(--line)" stroke-width="7"/>
        <circle cx="48" cy="48" r="42" fill="none" stroke="var(--hi)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * m / 100} ${c}" transform="rotate(-90 48 48)"/></svg>
        <span class="disc">${u.symbol ? tex(u.symbol) : esc(u.title.slice(0, 1))}</span></button>
      <div class="ulab">${esc(u.title)}<small>${n} Gesetze · ${m}% sicher</small></div>
      ${n ? `<button class="spick" data-act="sheet" data-u="${i}">Spickzettel</button>` : ''}</div>`;
  }).join('');
  paintStats();
}

function paintStats() {
  if ($('st')) $('st').textContent = stats.streak;
  if ($('xp')) $('xp').textContent = stats.xp;
  if ($('dg')) {
    $('dg').textContent = `${Math.min(stats.dxp, 50)} / 50 XP` + (stats.dxp >= 50 ? ' – geschafft!' : '');
    $('gb').style.width = Math.min(100, stats.dxp * 2) + '%';
  }
}

/* ───────── Lektion ───────── */
let Q = [], qi = 0, hearts = 3, right = 0, wrong = 0, gain = 0, cur = null, unitIdx = null;

function start(ui) {
  const src = ui == null ? ALL : U[ui]?.exercises || [];
  if (!src.length) return;
  unitIdx = ui;
  const sorted = shuffle(src).sort((a, b) => box(a) - box(b));
  const laws = []; for (let i = 0; i < 8; i++) laws.push(sorted[i % sorted.length]);
  Q = laws.map(l => ({ l, t: typeFor(l) })); qi = 0; hearts = 3; right = 0; wrong = 0; gain = 0;
  $('sh').hidden = true; $('ls').hidden = false; document.body.style.overflow = 'hidden';
  show();
}
const typeFor = l => { const b = box(l); return b === 0 ? 'gap' : b === 1 ? pick(['gap', 'name']) : pick(['gap', 'tf', 'name']); };

function build(it) {
  const l = it.l;
  if (it.t === 'tf') {
    const ok = Math.random() < .5;
    return { pr: 'Stimmt dieses Gesetz?', stem: tex(`${l.lhs} ${l.op} ${ok ? l.rhs : l.distractors[0]}`), tf: 1, opts: [{ h: 'Stimmt', ok }, { h: 'Stimmt nicht', ok: !ok }] };
  }
  if (it.t === 'name') {
    let pool = l.u.exercises.filter(o => o !== l && o.lhs !== l.lhs);
    if (pool.length < 3) pool = pool.concat(ALL.filter(o => o.u !== l.u));
    const others = shuffle(pool).slice(0, 3);
    if (others.length >= 2) return { pr: `Welche Formel ist «${esc(l.name)}»?`, stem: '', opts: shuffle([{ h: tex(full(l)), ok: 1 }, ...others.map(o => ({ h: tex(full(o)), ok: 0 }))]) };
  }
  return { pr: 'Ergänze das Gesetz', stem: `${tex(`${l.lhs} ${l.op}`)} <span class="gap">?</span>`, opts: shuffle([{ h: tex(l.rhs), ok: 1 }, ...l.distractors.map(h => ({ h: tex(h), ok: 0 }))]) };
}

function show() {
  $('fb').hidden = true; $('pb').style.width = (qi / Q.length * 100) + '%'; $('hp').textContent = hearts;
  const it = Q[qi]; cur = build(it);
  $('qb').innerHTML = `<div class="unitTag">${esc(it.l.u.title)}</div><div class="prompt">${cur.pr}</div>
    ${cur.stem ? `<div class="stem">${cur.stem}</div>` : ''}
    <div class="opts${cur.tf ? ' tf' : ''}">${cur.opts.map((o, i) => `<button class="opt" data-i="${i}">${cur.tf ? '' : `<span class="k">${i + 1}</span>`}<span>${o.h}</span></button>`).join('')}</div>`;
}

function answer(i) {
  if (!cur || cur.done) return; cur.done = 1;
  const l = Q[qi].l, ok = !!cur.opts[i].ok, btns = qa('.opt', $('qb'));
  btns.forEach((b, j) => { b.disabled = true; if (cur.opts[j].ok) b.classList.add('ok'); });
  if (ok) { right++; gain += 10; B[l.id] = Math.min(box(l) + 1, 5); }
  else { wrong++; hearts--; btns[i].classList.add('bad'); B[l.id] = 0; Q.push({ l, t: 'gap' }); }
  api('/answer', { method: 'POST', body: { exerciseId: l.id, correct: ok } }).catch(() => {});
  $('hp').textContent = hearts;
  const fb = $('fb'); fb.className = 'fb ' + (ok ? 'ok' : 'bad'); fb.hidden = false;
  $('fh').textContent = ok ? pick(['Richtig!', 'Stark!', 'Genau so!', 'Sitzt!']) : 'Richtig wäre:';
  $('fa').innerHTML = tex(full(l)); $('ft').textContent = l.tip || ''; $('next').focus();
}

const next = () => { qi++; if (hearts <= 0 || qi >= Q.length) finish(); else show(); };

async function finish() {
  const passed = hearts > 0; if (passed && wrong === 0) gain += 10;
  $('pb').style.width = '100%'; $('fb').hidden = true; cur = null;
  try { stats = (await api('/finish', { method: 'POST', body: { gain, passed } })).stats; } catch { /* offline: Anzeige trotzdem */ }
  const acc = Math.round(right / Math.max(1, right + wrong) * 100);
  $('qb').innerHTML = `<div class="end"><div class="score">${passed ? '+' + gain + ' XP' : 'Keine Herzen mehr'}</div>
    <p class="sub" style="margin-top:12px">${passed ? (wrong === 0 ? 'Fehlerfrei – Bonus kassiert.' : 'Lektion geschafft. Die Fehler kommen in der nächsten Runde zuerst.') : 'Kein Problem: Genau diese Gesetze üben wir jetzt nochmals.'}</p>
    <div class="chips"><div class="chip"><b>${right}</b><span>richtig</span></div><div class="chip"><b>${acc}%</b><span>Trefferquote</span></div><div class="chip"><b>${stats.streak}</b><span>Tage in Folge</span></div></div>
    <button class="big" id="again">${passed ? 'Noch eine Runde' : 'Nochmal versuchen'}</button>
    <button class="reset" id="close2">Zurück zum Pfad</button></div>`;
  $('again').onclick = () => start(unitIdx); $('close2').onclick = closeLesson;
}

function closeLayers() { $('ls').hidden = true; $('sh').hidden = true; document.body.style.overflow = ''; cur = null; }
function closeLesson() { closeLayers(); if (C && /^#\/c\//.test(location.hash)) paintCourse(); }

/* Spickzettel */
let shU = 0;
function sheet(i) {
  shU = i; const u = U[i]; $('shT').textContent = u.title;
  $('shL').innerHTML = u.exercises.map(l => `<li><div class="nm">${esc(l.name)}<span class="lv">Stufe ${Math.min(box(l), 5)}/5</span></div><div class="fm">${tex(full(l))}</div><div class="tp">${esc(l.tip)}</div></li>`).join('');
  $('sh').hidden = false; document.body.style.overflow = 'hidden'; $('sh').scrollTop = 0;
}

$('qb').addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) answer(+b.dataset.i); });
$('next').onclick = next; $('lx').onclick = closeLesson; $('sx').onclick = closeLesson; $('shGo').onclick = () => start(shU);
document.addEventListener('keydown', e => {
  if ($('ls').hidden) return;
  if (cur && !cur.done && /^[1-4]$/.test(e.key) && +e.key <= cur.opts.length) answer(+e.key - 1);
  else if (e.key === 'Enter' && !$('fb').hidden) { e.preventDefault(); next(); }
  else if (e.key === 'Escape') closeLesson();
});

/* ───────── Admin: Hilfen ───────── */
async function keepScroll(fn) { const y = window.scrollY; await fn(); window.scrollTo(0, y); }
const ops = [['=', '='], ['\\Leftrightarrow', '⇔  (genau dann, wenn)'], ['\\Rightarrow', '⇒  (daraus folgt)'], ['\\neq', '≠'], ['\\approx', '≈']];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kurs';
const mv = d => api('/admin/move', { method: 'POST', body: { kind: d.kind, id: +d.id, dir: +d.dir } }).then(() => reload()).catch(e => alert(e.message));
const arrows = (kind, id) => `<button class="btn sm" data-act="mv" data-kind="${kind}" data-id="${id}" data-dir="-1" aria-label="Nach oben">↑</button><button class="btn sm" data-act="mv" data-kind="${kind}" data-id="${id}" data-dir="1" aria-label="Nach unten">↓</button>`;
const helpHtml = `<details class="help"><summary>LaTeX-Hilfe</summary><table class="help">
  ${[['Bruch', '\\dfrac{a}{b}'], ['Hochzahl', 'a^{n+1}'], ['Index', 'x_{1}'], ['Wurzel', '\\sqrt{x}  oder  \\sqrt[n]{x}'], ['Malpunkt', '\\cdot'], ['Text / Wörter', '\\text{keine Lösung}'],
    ['Vektor', '\\vec{a}   \\overrightarrow{AB}'], ['Funktionen', '\\sin  \\cos  \\tan  \\log'], ['Zeichen', '\\pm  \\pi  \\alpha  \\infty  ^\\circ  \\neq  \\leq'], ['Betrag', '|a|']]
    .map(([a, b]) => `<tr><td>${a}</td><td><code>${esc(b)}</code></td></tr>`).join('')}</table></details>`;

function bindPreview(dlg, render) {
  const pv = q('.preview', dlg); const upd = () => { pv.innerHTML = render(n => q(`[name=${n}]`, dlg)?.value.trim() ?? ''); };
  dlg.addEventListener('input', upd); upd();
}

/* ───────── Admin: Kursliste ───────── */
async function viewAdmin(quiet) {
  reload = () => keepScroll(() => viewAdmin(true));
  setActs({
    mv,
    newc() {
      dialog(`<h2>Neuer Kurs</h2><label>Titel<input name="title" required maxlength="100"></label><label>Beschreibung<input name="description" maxlength="500"></label>`,
        async fd => { const r = await api('/admin/courses', { method: 'POST', body: { title: fd.get('title'), description: fd.get('description') } }); location.hash = '#/admin/c/' + r.id; });
    },
    async seed() { try { const r = await api('/admin/seed', { method: 'POST' }); location.hash = '#/admin/c/' + r.id; } catch (e) { alert(e.message); } },
    imp() {
      const d = dialog(`<h2>Kurs importieren</h2><p class="muted">JSON im Format <code>formel-lingo/1</code> (z. B. ein Export aus diesem Admin-Bereich).</p>
        <label>Datei<input type="file" accept="application/json,.json" data-file></label>
        <label>…oder einfügen<textarea name="json" required spellcheck="false"></textarea></label>`,
        async fd => { let data; try { data = JSON.parse(fd.get('json')); } catch { throw new Error('Das ist kein gültiges JSON'); } const r = await api('/admin/import', { method: 'POST', body: data }); location.hash = '#/admin/c/' + r.id; }, { submit: 'Importieren' });
      q('[data-file]', d).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => { q('textarea', d).value = t; }); };
    },
    async delc(d) {
      if (!confirm(`Kurs «${d.t}» wirklich löschen?\nAlle Pfade, Übungen und der Lernfortschritt aller Benutzer in diesem Kurs gehen verloren.`)) return;
      try { await api('/admin/courses/' + d.id, { method: 'DELETE' }); reload(); } catch (e) { alert(e.message); }
    },
  });
  if (!quiet) loading(true);
  let r; try { r = await api('/courses'); } catch (e) { return fail(e, true); }
  const rows = r.courses.map(c => `<li><div><b>${esc(c.title)}</b> ${c.published ? '' : '<span class="pill">Entwurf</span>'}<div class="muted">${c.units} Pfade · ${c.exercises} Übungen</div></div>
    <div class="acts">${arrows('course', c.id)}<a class="btn sm" href="#/admin/c/${c.id}">Bearbeiten</a><button class="btn sm danger" data-act="delc" data-id="${c.id}" data-t="${esc(c.title)}">Löschen</button></div></li>`).join('');
  shell(`<p class="crumb"><a href="#/">← Zur App</a> · <a href="#/admin/users">Benutzer verwalten</a></p><h1>Admin</h1>
    <section class="card"><h2>Kurse</h2>${rows ? `<ul class="list">${rows}</ul>` : '<p class="muted">Noch keine Kurse.</p>'}
    <div class="acts" style="margin-top:12px"><button class="btn pri" data-act="newc">+ Neuer Kurs</button><button class="btn" data-act="seed">Beispielkurs «BM Mathe – Formeln» laden</button><button class="btn" data-act="imp">JSON importieren</button></div></section>`, true);
}

/* ───────── Admin: Kurs bearbeiten ───────── */
async function viewAdminCourse(id, quiet) {
  reload = () => keepScroll(() => viewAdminCourse(id, true));
  if (!quiet) { setActs({}); loading(true); }
  let r; try { r = await api('/courses/' + id); } catch (e) { return fail(e, true); }
  const c = r.course, UN = new Map(c.units.map(u => [u.id, u])), EX = new Map();
  c.units.forEach(u => u.exercises.forEach(e => EX.set(e.id, { ...e, unit_id: u.id })));

  const exDialog = (ex, unitId) => {
    const e = ex || { name: '', lhs: '', op: '=', rhs: '', distractors: ['', '', ''], tip: '' };
    const d = dialog(`<h2>${ex ? 'Übung bearbeiten' : 'Neue Übung'}</h2>
      <label>Name<input name="name" required maxlength="100" value="${esc(e.name)}" placeholder="z. B. Gleiche Basis multiplizieren"></label>
      <div class="two"><label>Linke Seite (LaTeX)<input name="lhs" required maxlength="400" value="${esc(e.lhs)}" spellcheck="false"></label>
        <label>Verbindung<select name="op">${ops.map(([v, t]) => `<option value="${esc(v)}"${v === e.op ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
      <label>Richtige rechte Seite (LaTeX)<input name="rhs" required maxlength="400" value="${esc(e.rhs)}" spellcheck="false"></label>
      <label>Falsche Antworten (mind. 2, LaTeX)
        <input name="d0" required maxlength="400" value="${esc(e.distractors[0] || '')}" spellcheck="false">
        <input name="d1" required maxlength="400" value="${esc(e.distractors[1] || '')}" spellcheck="false">
        <input name="d2" maxlength="400" value="${esc(e.distractors[2] || '')}" spellcheck="false" placeholder="optional"></label>
      <label>Merksatz (normaler Text)<input name="tip" maxlength="300" value="${esc(e.tip)}"></label>
      <div class="preview" aria-label="Vorschau"></div>${helpHtml}`,
      async fd => {
        const body = { name: fd.get('name'), lhs: fd.get('lhs'), op: fd.get('op'), rhs: fd.get('rhs'), distractors: ['d0', 'd1', 'd2'].map(k => fd.get(k).trim()).filter(Boolean), tip: fd.get('tip') };
        if (ex) await api('/admin/exercises/' + ex.id, { method: 'PATCH', body }); else await api(`/admin/units/${unitId}/exercises`, { method: 'POST', body });
        reload();
      });
    bindPreview(d, g => `<div class="stem">${tex(`${g('lhs')} ${g('op')} ${g('rhs')}`)}</div>` +
      [g('rhs'), g('d0'), g('d1'), g('d2')].map((x, i) => x ? `<div class="popt${i ? '' : ' ok'}">${tex(x)}</div>` : '').join(''));
  };
  const unitDialog = u => {
    const d = dialog(`<h2>${u ? 'Pfad bearbeiten' : 'Neuer Pfad'}</h2><label>Titel<input name="title" required maxlength="100" value="${esc(u?.title)}"></label>
      <label>Symbol im Pfad-Knopf (LaTeX, optional)<input name="symbol" maxlength="100" value="${esc(u?.symbol)}" spellcheck="false" placeholder="z. B. \\sqrt{x}"></label>
      <div class="preview" aria-label="Vorschau"></div>${helpHtml}`,
      async fd => {
        const body = { title: fd.get('title'), symbol: fd.get('symbol') };
        if (u) await api('/admin/units/' + u.id, { method: 'PATCH', body }); else await api(`/admin/courses/${id}/units`, { method: 'POST', body });
        reload();
      });
    bindPreview(d, g => `<span class="sym" style="display:inline-grid">${tex(g('symbol'))}</span>`);
  };

  setActs({
    mv,
    newu: () => unitDialog(null),
    editu: d => unitDialog(UN.get(+d.id)),
    async delu(d) {
      const u = UN.get(+d.id);
      if (!confirm(`Pfad «${u.title}» mit ${u.exercises.length} Übungen löschen? Der Lernfortschritt dazu geht verloren.`)) return;
      try { await api('/admin/units/' + d.id, { method: 'DELETE' }); reload(); } catch (e) { alert(e.message); }
    },
    newe: d => exDialog(null, +d.u),
    ede: d => exDialog(EX.get(+d.id)),
    async dele(d) {
      if (!confirm(`Übung «${EX.get(+d.id).name}» löschen?`)) return;
      try { await api('/admin/exercises/' + d.id, { method: 'DELETE' }); reload(); } catch (e) { alert(e.message); }
    },
    editc() {
      dialog(`<h2>Kurs bearbeiten</h2><label>Titel<input name="title" required maxlength="100" value="${esc(c.title)}"></label>
        <label>Beschreibung<input name="description" maxlength="500" value="${esc(c.description)}"></label>
        <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="published" style="width:auto;min-height:0"${c.published ? ' checked' : ''}> Für Lernende sichtbar (veröffentlicht)</label>`,
        async fd => { await api('/admin/courses/' + id, { method: 'PATCH', body: { title: fd.get('title'), description: fd.get('description'), published: fd.get('published') === 'on' } }); reload(); });
    },
    async export() {
      try {
        const j = await api(`/admin/courses/${id}/export`);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: 'application/json' })); a.download = slug(c.title) + '.json';
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch (e) { alert(e.message); }
    },
  });

  const units = c.units.map(u => `<section class="card"><div class="uhead"><span class="sym">${tex(u.symbol)}</span><h2>${esc(u.title)}</h2>
      <div class="acts">${arrows('unit', u.id)}<button class="btn sm" data-act="editu" data-id="${u.id}">Bearbeiten</button><button class="btn sm danger" data-act="delu" data-id="${u.id}">Löschen</button></div></div>
    ${u.exercises.length ? `<ul class="list">${u.exercises.map(e => `<li><div><b>${esc(e.name)}</b><div>${tex(full(e))}</div></div>
      <div class="acts">${arrows('exercise', e.id)}<button class="btn sm" data-act="ede" data-id="${e.id}">Bearbeiten</button><button class="btn sm danger" data-act="dele" data-id="${e.id}" aria-label="Übung löschen">✕</button></div></li>`).join('')}</ul>` : '<p class="muted">Noch keine Übungen in diesem Pfad.</p>'}
    <div class="acts" style="margin-top:10px"><button class="btn" data-act="newe" data-u="${u.id}">+ Übung</button></div></section>`).join('');
  shell(`<p class="crumb"><a href="#/admin">← Admin</a></p><h1>${esc(c.title)}</h1>
    <p class="sub">${esc(c.description)} ${c.published ? '' : '<span class="pill">Entwurf – nur für Admins sichtbar</span>'}</p>
    <div class="acts"><button class="btn" data-act="editc">Kurs bearbeiten</button><button class="btn" data-act="export">Als JSON exportieren</button><a class="btn" href="#/c/${id}">Als Lernende ansehen</a></div>
    ${units}<div class="acts" style="margin-top:14px"><button class="btn pri" data-act="newu">+ Neuer Pfad</button></div>`, true);
}

/* ───────── Admin: Benutzer ───────── */
async function viewAdminUsers(quiet) {
  reload = () => keepScroll(() => viewAdminUsers(true));
  if (!quiet) loading(true);
  let r; try { r = await api('/admin/users'); } catch (e) { return fail(e, true); }
  const byId = new Map(r.users.map(u => [u.id, u]));
  setActs({
    async role(d) { try { await api('/admin/users/' + d.id, { method: 'PATCH', body: { role: d.to } }); reload(); } catch (e) { alert(e.message); } },
    pwu(d) {
      dialog(`<h2>Neues Passwort für ${esc(byId.get(+d.id).username)}</h2><label>Neues Passwort (mind. 8 Zeichen)<input name="pw" type="password" minlength="8" required autocomplete="new-password"></label>
        <p class="muted">Alle bestehenden Sitzungen dieses Benutzers werden beendet.</p>`,
        async fd => { await api('/admin/users/' + d.id, { method: 'PATCH', body: { password: fd.get('pw') } }); });
    },
    async delu(d) {
      if (!confirm(`Benutzer «${byId.get(+d.id).username}» samt Lernfortschritt löschen?`)) return;
      try { await api('/admin/users/' + d.id, { method: 'DELETE' }); reload(); } catch (e) { alert(e.message); }
    },
  });
  shell(`<p class="crumb"><a href="#/admin">← Admin</a></p><h1>Benutzer</h1><p class="sub">${r.users.length} Konten</p>
    <section class="card"><ul class="list">${r.users.map(u => `<li><div><b>${esc(u.username)}</b> ${u.role === 'admin' ? '<span class="pill admin">Admin</span>' : ''}
      <div class="muted">${u.xp} XP · zuletzt aktiv: ${esc(u.last_day || '–')} · seit ${esc(u.created_at.slice(0, 10))}</div></div>
      <div class="acts"><button class="btn sm" data-act="pwu" data-id="${u.id}">Passwort</button>
      ${u.id === r.me ? '' : `<button class="btn sm" data-act="role" data-id="${u.id}" data-to="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? 'Zu Benutzer' : 'Zu Admin'}</button><button class="btn sm danger" data-act="delu" data-id="${u.id}">Löschen</button>`}</div></li>`).join('')}</ul></section>`, true);
}

/* ───────── Start ───────── */
(async function boot() {
  window.addEventListener('hashchange', route);
  try { await loadMe(); } catch { return; }
  route();
})();
