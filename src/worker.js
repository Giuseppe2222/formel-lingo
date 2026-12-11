// Formel-Lingo – Cloudflare Worker (API) + D1.
// Statische Dateien liefert Cloudflare direkt aus public/ aus; hier läuft nur /api/*.
import seedCourse from '../content/bm-mathe.json';

/* ───────── Hilfen ───────── */
const enc = new TextEncoder();
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg, status = 400) => { throw new HttpError(status, msg); };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
});

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

/* ───────── Passwörter (PBKDF2-SHA256, selbstbeschreibendes Format) ───────── */
const iterations = env => Math.min(100000, Math.max(1000, parseInt(env.PBKDF2_ITERATIONS, 10) || 100000));
async function derive(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
async function hashPw(env, pw) {
  const iter = iterations(env), salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iter}$${hex(salt)}$${await derive(pw, salt, iter)}`;
}
async function checkPw(env, pw, stored) {
  const [, iter, salt, hash] = (stored || '').split('$');
  if (!hash) { await derive(pw, new Uint8Array(16), iterations(env)); return false; } // gleiche Laufzeit wie echter Check
  return same(await derive(pw, unhex(salt), +iter), hash);
}

/* ───────── Validierung ───────── */
const S = (v, { min = 0, max = 200, name = 'Wert' } = {}) => {
  if (typeof v !== 'string') bad(`${name} fehlt`);
  v = v.trim();
  if (v.length < min || v.length > max) bad(`${name}: ${min === 0 ? 'höchstens' : `${min}–`}${min === 0 ? ' ' : ''}${max} Zeichen`);
  return v;
};
const OPS = ['=', '\\Leftrightarrow', '\\Rightarrow', '\\neq', '\\approx'];
function cleanExercise(b) {
  if (!b || typeof b !== 'object') bad('Übung ungültig');
  const d = b.distractors;
  if (!Array.isArray(d) || d.length < 2 || d.length > 3) bad('2 bis 3 falsche Antworten nötig');
  if (!OPS.includes(b.op)) bad('Verbindung ungültig');
  const rhs = S(b.rhs, { min: 1, max: 400, name: 'Rechte Seite' });
  const distractors = d.map((x, i) => S(x, { min: 1, max: 400, name: `Falsche Antwort ${i + 1}` }));
  if (distractors.some(x => x === rhs)) bad('Eine falsche Antwort ist identisch mit der richtigen');
  return {
    name: S(b.name, { min: 1, max: 100, name: 'Name' }),
    lhs: S(b.lhs, { min: 1, max: 400, name: 'Linke Seite' }),
    op: b.op, rhs, distractors,
    tip: S(b.tip ?? '', { max: 300, name: 'Merksatz' }),
  };
}
function cleanCourse(b) {
  if (!b || typeof b !== 'object' || !Array.isArray(b.units)) bad('Kurs-JSON ungültig (units fehlt)');
  if (b.units.length > 60) bad('Höchstens 60 Pfade pro Kurs');
  return {
    title: S(b.title, { min: 1, max: 100, name: 'Titel' }),
    description: S(b.description ?? '', { max: 500, name: 'Beschreibung' }),
    units: b.units.map(u => {
      if (!u || !Array.isArray(u.exercises)) bad('Pfad ungültig (exercises fehlt)');
      if (u.exercises.length > 300) bad('Höchstens 300 Übungen pro Pfad');
      return { title: S(u.title, { min: 1, max: 100, name: 'Pfad-Titel' }), symbol: S(u.symbol ?? '', { max: 100, name: 'Symbol' }), exercises: u.exercises.map(cleanExercise) };
    }),
  };
}
const cleanUsername = v => {
  v = S(v, { min: 3, max: 32, name: 'Benutzername' });
  if (!/^[A-Za-z0-9_.-]+$/.test(v)) bad('Benutzername: nur Buchstaben, Zahlen, _ . -');
  return v;
};
const cleanPassword = v => { if (typeof v !== 'string' || v.length < 8 || v.length > 128) bad('Passwort: 8–128 Zeichen'); return v; };
const intId = v => { const n = Number(v); if (!Number.isInteger(n) || n < 1) bad('Ungültige ID'); return n; };

/* ───────── Datum / Statistik ───────── */
const dayStr = (env, d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: env.TZ || 'Europe/Zurich' });
const prevDay = t => { const d = new Date(t + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
async function getStats(env, uid) {
  const r = await env.DB.prepare('SELECT xp, streak, last_day, day, dxp FROM user_stats WHERE user_id = ?').bind(uid).first()
    || { xp: 0, streak: 0, last_day: '', day: '', dxp: 0 };
  const t = dayStr(env);
  return { xp: r.xp, streak: r.last_day === t || r.last_day === prevDay(t) ? r.streak : 0, dxp: r.day === t ? r.dxp : 0, doneToday: r.last_day === t };
}

/* ───────── Sitzungen ───────── */
const SESSION_MS = 30 * 864e5;
const cookieName = 'fl_session';
const readCookie = (req, name) => (req.headers.get('cookie') || '').split(/;\s*/).map(c => c.split('=')).find(([k]) => k === name)?.[1];
const cookie = (c, val, maxAge) =>
  `${cookieName}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${c.url.protocol === 'https:' ? '; Secure' : ''}`;

async function userFromRequest(c) {
  const t = readCookie(c.req, cookieName);
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  return await c.env.DB.prepare(
    'SELECT u.id, u.username, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  ).bind(await sha256(t), Date.now()).first();
}
async function startSession(c, user, status = 200) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    c.env.DB.prepare('INSERT INTO sessions(token_hash, user_id, expires_at) VALUES(?,?,?)').bind(await sha256(token), user.id, Date.now() + SESSION_MS),
  ]);
  return json({ user, stats: await getStats(c.env, user.id) }, status, { 'set-cookie': cookie(c, token, SESSION_MS / 1000) });
}

/* ───────── Router ───────── */
const routes = [];
const add = (method, path, auth, handler) =>
  routes.push({ method, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), auth, handler });
const NONE = 0, USER = 1, ADMIN = 2;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await handle(req, env, url); }
    catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Interner Fehler' }, 500);
    }
  },
};

async function handle(req, env, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  let route, params;
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(path);
    if (m) { route = r; params = m.groups || {}; break; }
  }
  if (!route) bad('Nicht gefunden', 404);

  if (req.method !== 'GET') {
    const origin = req.headers.get('origin');
    if (origin && new URL(origin).host !== url.host) bad('Ungültiger Ursprung', 403);
  }
  let body = {};
  if (req.method === 'POST' || req.method === 'PATCH') {
    const text = await req.text();
    if (text.length > 2_000_000) bad('Anfrage zu gross', 413);
    if (text) { try { body = JSON.parse(text); } catch { bad('Ungültiges JSON'); } }
  }
  const c = { req, env, url, params, body };
  c.user = await userFromRequest(c);
  if (route.auth >= USER && !c.user) bad('Nicht angemeldet', 401);
  if (route.auth >= ADMIN && c.user.role !== 'admin') bad('Nur für Admins', 403);
  return await route.handler(c);
}

/* ───────── Auth-Endpunkte ───────── */
add('GET', '/api/me', NONE, async c => {
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM users').first('n');
  return json({
    user: c.user,
    stats: c.user ? await getStats(c.env, c.user.id) : null,
    firstUser: n === 0,
    registrationOpen: n === 0 || c.env.ALLOW_REGISTRATION !== 'false',
    inviteRequired: n > 0 && !!c.env.INVITE_CODE,
  });
});

add('POST', '/api/register', NONE, async c => {
  const { env, body } = c;
  const username = cleanUsername(body.username), pw = cleanPassword(body.password);
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first('n');
  if (n > 0) {
    if (env.ALLOW_REGISTRATION === 'false') bad('Die Registrierung ist geschlossen', 403);
    if (env.INVITE_CODE && !same(String(body.invite || ''), env.INVITE_CODE)) bad('Einladungscode falsch', 403);
  }
  const stored = await hashPw(env, pw);
  try {
    // Der allererste Account wird atomar zum Admin.
    await env.DB.prepare(
      "INSERT INTO users(username, pw_hash, role) VALUES(?, ?, CASE WHEN (SELECT COUNT(*) FROM users) = 0 THEN 'admin' ELSE 'user' END)"
    ).bind(username, stored).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) bad('Dieser Benutzername ist schon vergeben', 409);
    throw e;
  }
  const user = await env.DB.prepare('SELECT id, username, role FROM users WHERE username = ?').bind(username).first();
  return startSession(c, user, 201);
});

add('POST', '/api/login', NONE, async c => {
  const username = typeof c.body.username === 'string' ? c.body.username.trim() : '';
  const pw = typeof c.body.password === 'string' ? c.body.password : '';
  const row = await c.env.DB.prepare('SELECT id, username, role, pw_hash FROM users WHERE username = ?').bind(username).first();
  const ok = await checkPw(c.env, pw, row?.pw_hash);
  if (!row || !ok) bad('Benutzername oder Passwort falsch', 401);
  return startSession(c, { id: row.id, username: row.username, role: row.role });
});

add('POST', '/api/logout', NONE, async c => {
  const t = readCookie(c.req, cookieName);
  if (t) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(t)).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie(c, '', 0) });
});

add('POST', '/api/password', USER, async c => {
  const row = await c.env.DB.prepare('SELECT pw_hash FROM users WHERE id = ?').bind(c.user.id).first();
  if (!(await checkPw(c.env, String(c.body.current || ''), row.pw_hash))) bad('Aktuelles Passwort falsch', 403);
  const stored = await hashPw(c.env, cleanPassword(c.body.next));
  const keep = await sha256(readCookie(c.req, cookieName));
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').bind(stored, c.user.id),
    c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(c.user.id, keep),
  ]);
  return json({ ok: true });
});

/* ───────── Kurse lesen ───────── */
add('GET', '/api/courses', USER, async c => {
  const admin = c.user.role === 'admin' ? 1 : 0;
  const { results } = await c.env.DB.prepare(
    `SELECT c.id, c.title, c.description, c.published,
            COUNT(DISTINCT u.id) AS units, COUNT(e.id) AS exercises,
            COALESCE(SUM(MIN(COALESCE(p.box, 0), 4)), 0) AS score
       FROM courses c
       LEFT JOIN units u ON u.course_id = c.id
       LEFT JOIN exercises e ON e.unit_id = u.id
       LEFT JOIN progress p ON p.exercise_id = e.id AND p.user_id = ?
      WHERE c.published = 1 OR ? = 1
      GROUP BY c.id ORDER BY c.position, c.id`
  ).bind(c.user.id, admin).all();
  return json({ courses: results.map(r => ({ ...r, mastery: r.exercises ? r.score / (r.exercises * 4) : 0 })) });
});

async function loadCourse(env, id, user) {
  const course = await env.DB.prepare('SELECT id, title, description, published FROM courses WHERE id = ?').bind(id).first();
  if (!course || (!course.published && user.role !== 'admin')) bad('Kurs nicht gefunden', 404);
  const [units, exs] = await Promise.all([
    env.DB.prepare('SELECT id, title, symbol FROM units WHERE course_id = ? ORDER BY position, id').bind(id).all(),
    env.DB.prepare(
      `SELECT e.id, e.unit_id, e.name, e.lhs, e.op, e.rhs, e.distractors, e.tip
         FROM exercises e JOIN units u ON u.id = e.unit_id WHERE u.course_id = ? ORDER BY e.position, e.id`
    ).bind(id).all(),
  ]);
  const byUnit = new Map(units.results.map(u => [u.id, { ...u, exercises: [] }]));
  for (const e of exs.results) byUnit.get(e.unit_id)?.exercises.push({ id: e.id, name: e.name, lhs: e.lhs, op: e.op, rhs: e.rhs, distractors: JSON.parse(e.distractors), tip: e.tip });
  return { ...course, units: [...byUnit.values()] };
}

add('GET', '/api/courses/:id', USER, async c => {
  const id = intId(c.params.id);
  const course = await loadCourse(c.env, id, c.user);
  const { results } = await c.env.DB.prepare(
    `SELECT p.exercise_id, p.box FROM progress p
       JOIN exercises e ON e.id = p.exercise_id JOIN units u ON u.id = e.unit_id
      WHERE u.course_id = ? AND p.user_id = ?`
  ).bind(id, c.user.id).all();
  return json({ course, progress: Object.fromEntries(results.map(r => [r.exercise_id, r.box])), stats: await getStats(c.env, c.user.id) });
});

add('POST', '/api/courses/:id/reset', USER, async c => {
  await c.env.DB.prepare(
    `DELETE FROM progress WHERE user_id = ? AND exercise_id IN
       (SELECT e.id FROM exercises e JOIN units u ON u.id = e.unit_id WHERE u.course_id = ?)`
  ).bind(c.user.id, intId(c.params.id)).run();
  return json({ ok: true });
});

/* ───────── Fortschritt ───────── */
add('POST', '/api/answer', USER, async c => {
  const id = intId(c.body.exerciseId), ok = c.body.correct === true ? 1 : 0;
  if (!(await c.env.DB.prepare('SELECT 1 AS x FROM exercises WHERE id = ?').bind(id).first())) bad('Übung nicht gefunden', 404);
  await c.env.DB.prepare(
    `INSERT INTO progress(user_id, exercise_id, box, updated_at) VALUES(?, ?, ?, ?)
     ON CONFLICT(user_id, exercise_id) DO UPDATE SET
       box = CASE WHEN ? = 1 THEN MIN(box + 1, 5) ELSE 0 END, updated_at = excluded.updated_at`
  ).bind(c.user.id, id, ok, Date.now(), ok).run();
  const box = await c.env.DB.prepare('SELECT box FROM progress WHERE user_id = ? AND exercise_id = ?').bind(c.user.id, id).first('box');
  return json({ box });
});

add('POST', '/api/finish', USER, async c => {
  const gain = Math.max(0, Math.min(200, Math.floor(Number(c.body.gain) || 0)));
  const passed = c.body.passed === true;
  const t = dayStr(c.env);
  const r = await c.env.DB.prepare('SELECT xp, streak, last_day, day, dxp FROM user_stats WHERE user_id = ?').bind(c.user.id).first()
    || { xp: 0, streak: 0, last_day: '', day: '', dxp: 0 };
  let streak = r.streak, last = r.last_day;
  if (passed && last !== t) { streak = last === prevDay(t) ? r.streak + 1 : 1; last = t; }
  await c.env.DB.prepare(
    `INSERT INTO user_stats(user_id, xp, streak, last_day, day, dxp) VALUES(?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET xp = excluded.xp, streak = excluded.streak, last_day = excluded.last_day, day = excluded.day, dxp = excluded.dxp`
  ).bind(c.user.id, r.xp + gain, streak, last, t, (r.day === t ? r.dxp : 0) + gain).run();
  return json({ stats: await getStats(c.env, c.user.id) });
});

/* ───────── Admin: Kurse ───────── */
const nextPos = async (env, table, col, id) =>
  (await env.DB.prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM ${table}${col ? ` WHERE ${col} = ?` : ''}`).bind(...(col ? [id] : [])).first('p'));

add('POST', '/api/admin/courses', ADMIN, async c => {
  const title = S(c.body.title, { min: 1, max: 100, name: 'Titel' });
  const description = S(c.body.description ?? '', { max: 500, name: 'Beschreibung' });
  const r = await c.env.DB.prepare('INSERT INTO courses(title, description, position, published) VALUES(?,?,?,?)')
    .bind(title, description, await nextPos(c.env, 'courses'), c.body.published === false ? 0 : 1).run();
  return json({ id: r.meta.last_row_id }, 201);
});

async function patch(env, table, id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) bad('Nichts zu ändern');
  const r = await env.DB.prepare(`UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...keys.map(k => fields[k]), id).run();
  if (!r.meta.changes) bad('Nicht gefunden', 404);
  return json({ ok: true });
}

add('PATCH', '/api/admin/courses/:id', ADMIN, c => {
  const f = {};
  if ('title' in c.body) f.title = S(c.body.title, { min: 1, max: 100, name: 'Titel' });
  if ('description' in c.body) f.description = S(c.body.description, { max: 500, name: 'Beschreibung' });
  if ('published' in c.body) f.published = c.body.published ? 1 : 0;
  return patch(c.env, 'courses', intId(c.params.id), f);
});

add('DELETE', '/api/admin/courses/:id', ADMIN, async c => {
  const id = intId(c.params.id), db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM progress WHERE exercise_id IN (SELECT e.id FROM exercises e JOIN units u ON u.id = e.unit_id WHERE u.course_id = ?)').bind(id),
    db.prepare('DELETE FROM exercises WHERE unit_id IN (SELECT id FROM units WHERE course_id = ?)').bind(id),
    db.prepare('DELETE FROM units WHERE course_id = ?').bind(id),
    db.prepare('DELETE FROM courses WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
});

/* ───────── Admin: Pfade ───────── */
add('POST', '/api/admin/courses/:id/units', ADMIN, async c => {
  const cid = intId(c.params.id);
  if (!(await c.env.DB.prepare('SELECT 1 AS x FROM courses WHERE id = ?').bind(cid).first())) bad('Kurs nicht gefunden', 404);
  const r = await c.env.DB.prepare('INSERT INTO units(course_id, title, symbol, position) VALUES(?,?,?,?)')
    .bind(cid, S(c.body.title, { min: 1, max: 100, name: 'Titel' }), S(c.body.symbol ?? '', { max: 100, name: 'Symbol' }), await nextPos(c.env, 'units', 'course_id', cid)).run();
  return json({ id: r.meta.last_row_id }, 201);
});

add('PATCH', '/api/admin/units/:id', ADMIN, c => {
  const f = {};
  if ('title' in c.body) f.title = S(c.body.title, { min: 1, max: 100, name: 'Titel' });
  if ('symbol' in c.body) f.symbol = S(c.body.symbol, { max: 100, name: 'Symbol' });
  return patch(c.env, 'units', intId(c.params.id), f);
});

add('DELETE', '/api/admin/units/:id', ADMIN, async c => {
  const id = intId(c.params.id), db = c.env.DB;
  await db.batch([
    db.prepare('DELETE FROM progress WHERE exercise_id IN (SELECT id FROM exercises WHERE unit_id = ?)').bind(id),
    db.prepare('DELETE FROM exercises WHERE unit_id = ?').bind(id),
    db.prepare('DELETE FROM units WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
});

/* ───────── Admin: Übungen ───────── */
add('POST', '/api/admin/units/:id/exercises', ADMIN, async c => {
  const uid = intId(c.params.id), e = cleanExercise(c.body);
  if (!(await c.env.DB.prepare('SELECT 1 AS x FROM units WHERE id = ?').bind(uid).first())) bad('Pfad nicht gefunden', 404);
  const r = await c.env.DB.prepare('INSERT INTO exercises(unit_id, position, name, lhs, op, rhs, distractors, tip) VALUES(?,?,?,?,?,?,?,?)')
    .bind(uid, await nextPos(c.env, 'exercises', 'unit_id', uid), e.name, e.lhs, e.op, e.rhs, JSON.stringify(e.distractors), e.tip).run();
  return json({ id: r.meta.last_row_id }, 201);
});

add('PATCH', '/api/admin/exercises/:id', ADMIN, c => {
  const e = cleanExercise(c.body);
  return patch(c.env, 'exercises', intId(c.params.id), { name: e.name, lhs: e.lhs, op: e.op, rhs: e.rhs, distractors: JSON.stringify(e.distractors), tip: e.tip });
});

add('DELETE', '/api/admin/exercises/:id', ADMIN, async c => {
  const id = intId(c.params.id), db = c.env.DB;
  await db.batch([db.prepare('DELETE FROM progress WHERE exercise_id = ?').bind(id), db.prepare('DELETE FROM exercises WHERE id = ?').bind(id)]);
  return json({ ok: true });
});

/* ───────── Admin: Reihenfolge ───────── */
const MOVE = { course: ['courses', null], unit: ['units', 'course_id'], exercise: ['exercises', 'unit_id'] };
add('POST', '/api/admin/move', ADMIN, async c => {
  const m = MOVE[c.body.kind], id = intId(c.body.id), dir = c.body.dir;
  if (!m || (dir !== -1 && dir !== 1)) bad('Ungültige Anfrage');
  const [table, parentCol] = m, db = c.env.DB;
  const row = await db.prepare(`SELECT id${parentCol ? `, ${parentCol} AS pid` : ''} FROM ${table} WHERE id = ?`).bind(id).first();
  if (!row) bad('Nicht gefunden', 404);
  const { results } = await db.prepare(`SELECT id, position FROM ${table}${parentCol ? ` WHERE ${parentCol} = ?` : ''} ORDER BY position, id`)
    .bind(...(parentCol ? [row.pid] : [])).all();
  const i = results.findIndex(r => r.id === id), j = i + dir;
  if (j < 0 || j >= results.length) return json({ ok: true });
  const unique = new Set(results.map(r => r.position)).size === results.length;
  if (unique) {
    await db.batch([
      db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).bind(results[j].position, results[i].id),
      db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).bind(results[i].position, results[j].id),
    ]);
  } else {
    const order = results.map(r => r.id);
    [order[i], order[j]] = [order[j], order[i]];
    await db.batch(order.map((oid, k) => db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).bind(k, oid)));
  }
  return json({ ok: true });
});

/* ───────── Admin: Import / Export / Beispielkurs ───────── */
async function importCourse(env, data) {
  const course = cleanCourse(data), db = env.DB;
  const m = await db.prepare(
    `SELECT (SELECT COALESCE(MAX(id), 0) FROM courses) AS c, (SELECT COALESCE(MAX(id), 0) FROM units) AS u,
            (SELECT COALESCE(MAX(id), 0) FROM exercises) AS e, (SELECT COALESCE(MAX(position), -1) + 1 FROM courses) AS p`
  ).first();
  const cid = m.c + 1;
  const stmts = [db.prepare('INSERT INTO courses(id, title, description, position, published) VALUES(?,?,?,?,1)').bind(cid, course.title, course.description, m.p)];
  const unitRows = [], exRows = [];
  let uid = m.u, eid = m.e;
  course.units.forEach((u, ui) => {
    uid++;
    unitRows.push([uid, cid, u.title, u.symbol, ui]);
    u.exercises.forEach((e, ei) => { eid++; exRows.push([eid, uid, ei, e.name, e.lhs, e.op, e.rhs, JSON.stringify(e.distractors), e.tip]); });
  });
  const chunk = (rows, size, table, cols) => {
    for (let i = 0; i < rows.length; i += size) {
      const part = rows.slice(i, i + size), ph = `(${cols.map(() => '?').join(',')})`;
      stmts.push(db.prepare(`INSERT INTO ${table}(${cols.join(', ')}) VALUES ${part.map(() => ph).join(',')}`).bind(...part.flat())); // max. 100 Parameter je Abfrage (D1)
    }
  };
  chunk(unitRows, 20, 'units', ['id', 'course_id', 'title', 'symbol', 'position']);
  chunk(exRows, 10, 'exercises', ['id', 'unit_id', 'position', 'name', 'lhs', 'op', 'rhs', 'distractors', 'tip']);
  await db.batch(stmts);
  return { id: cid, units: unitRows.length, exercises: exRows.length };
}

add('POST', '/api/admin/import', ADMIN, async c => json(await importCourse(c.env, c.body), 201));
add('POST', '/api/admin/seed', ADMIN, async c => json(await importCourse(c.env, seedCourse), 201));

add('GET', '/api/admin/courses/:id/export', ADMIN, async c => {
  const course = await loadCourse(c.env, intId(c.params.id), c.user);
  return json({
    format: 'formel-lingo/1', title: course.title, description: course.description,
    units: course.units.map(u => ({
      title: u.title, symbol: u.symbol,
      exercises: u.exercises.map(({ name, lhs, op, rhs, distractors, tip }) => ({ name, lhs, op, rhs, distractors, tip })),
    })),
  });
});

/* ───────── Admin: Benutzer ───────── */
add('GET', '/api/admin/users', ADMIN, async c => {
  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.role, u.created_at, COALESCE(s.xp, 0) AS xp, COALESCE(s.last_day, '') AS last_day
       FROM users u LEFT JOIN user_stats s ON s.user_id = u.id ORDER BY u.created_at, u.id`
  ).all();
  return json({ users: results, me: c.user.id });
});

add('PATCH', '/api/admin/users/:id', ADMIN, async c => {
  const id = intId(c.params.id), db = c.env.DB;
  const target = await db.prepare('SELECT id, role FROM users WHERE id = ?').bind(id).first();
  if (!target) bad('Benutzer nicht gefunden', 404);
  if ('role' in c.body) {
    if (!['user', 'admin'].includes(c.body.role)) bad('Rolle ungültig');
    if (target.role === 'admin' && c.body.role !== 'admin' && (await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").first('n')) <= 1) bad('Der letzte Admin kann nicht herabgestuft werden');
    await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(c.body.role, id).run();
  }
  if ('password' in c.body) {
    const stored = await hashPw(c.env, cleanPassword(c.body.password));
    await db.batch([db.prepare('UPDATE users SET pw_hash = ? WHERE id = ?').bind(stored, id), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id)]);
  }
  return json({ ok: true });
});

add('DELETE', '/api/admin/users/:id', ADMIN, async c => {
  const id = intId(c.params.id), db = c.env.DB;
  if (id === c.user.id) bad('Du kannst dich nicht selbst löschen');
  await db.batch([
    db.prepare('DELETE FROM progress WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM user_stats WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM users WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
});
