import { addDays, nextNotice, notices, parseHealth, widget } from '../engine.js';
import { clean, fromDays, toState } from '../records.js';
import { checkNew, checkSigned } from './passkey.js';
import { send, validSub } from './push.js';

const MAX_BODY = 1_000_000, MAX_CHANGES = 500, MAX_IMPORT = 5000, MAX_RECORDS = 50_000, PAGE = 500, MAX_USERS = 100, ASKS = 15; // the last two share out the free plan, see README
const SHORTCUT = 'https://thekhangai.github.io/project-Garou/shortcut/Garou.shortcut';
const ORIGIN = /^(https:\/\/thekhangai\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

const INGEST = /^\/v1\/health\/([\w-]{43})$/; // the Shortcut has one field to fill in, so its write-only token is part of the address

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const newToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

async function readBody(request) {
  const chunks = []; let size = 0;
  for await (const c of request.body || []) { // counted while reading: content-length may be missing
    size += c.length; if (size > MAX_BODY) throw new HttpError(413, 'Илгээсэн дата хэт том байна.');
    chunks.push(c);
  }
  return new Blob(chunks).text();
}

async function user(request, db, scope) {
  const token = request.headers.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1] || (scope === 'ingest' && new URL(request.url).pathname.match(INGEST)?.[1]);
  const row = token && await db.prepare('SELECT u.*, t.scope FROM tokens t JOIN users u ON u.id = t.user_id WHERE t.hash = ?').bind(await sha256(token)).first();
  if (!row) throw new HttpError(401, 'Token хүчингүй байна. Дахин холбоно уу.');
  if (row.scope !== scope) throw new HttpError(403, 'Энэ token-д ийм эрх алга.');
  return row;
}

// One batch is one transaction. Numbers are reserved first, so two writers can never share or skip past a seq.
// The WHERE is beats() from records.js; the last line keeps a repeated Health import from making new versions of the same value.
function writes(db, userId, changes) {
  const json = JSON.stringify(changes.map(r => ({ kind: r.kind, id: r.id, value: r.value === null ? null : JSON.stringify(r.value), at: r.at, hand: r.src === 'import' ? 0 : 1 })));
  return { json, statements: [
    db.prepare('UPDATE users SET seq = seq + ?2 WHERE id = ?1').bind(userId, changes.length),
    db.prepare(`INSERT INTO records (user_id, kind, id, value, at, hand, seq)
      SELECT ?1, c.value->>'kind', c.value->>'id', c.value->>'value', c.value->>'at', c.value->>'hand', (SELECT seq FROM users WHERE id = ?1) - c.key FROM json_each(?2) c WHERE true
      ON CONFLICT (user_id, kind, id) DO UPDATE SET value = excluded.value, at = excluded.at, hand = excluded.hand, seq = excluded.seq
      WHERE (excluded.hand > records.hand OR (excluded.hand = records.hand AND excluded.at > records.at))
        AND NOT (excluded.hand = 0 AND excluded.value IS records.value)`).bind(userId, json),
  ] };
}
const record = r => ({ kind: r.kind, id: r.id, value: r.value === null ? null : JSON.parse(r.value), at: r.at, ...(!r.hand && { src: 'import' }) });

async function room(db, u, more) { // counting reads every record, and reads are what the free plan runs out of: seq is never below the count, and past it one write in twenty counts
  if (u.seq + more <= MAX_RECORDS || Math.random() > 0.05) return;
  const { n } = await db.prepare('SELECT count(*) n FROM records WHERE user_id = ?').bind(u.id).first();
  if (n + more > MAX_RECORDS) throw new HttpError(413, 'Серверийн багтаамж дүүрсэн.');
}

async function json(request) {
  let b; try { b = JSON.parse(await readBody(request)); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'Хүсэлт JSON биш байна.'); }
  if (b === null || typeof b !== 'object') throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  return b;
}

// ---------- accounts ----------
const LIFE = 5 * 60_000;
async function slow(request, env) { // the only routes open to strangers
  if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'local' })).success) throw new HttpError(429, 'Хэт олон оролдлоо. Нэг минутын дараа дахин үз.');
}
async function challenge(request, db, env) {
  await slow(request, env); const id = newToken(), now = Date.now();
  await db.batch([db.prepare('DELETE FROM challenges WHERE created < ?').bind(now - LIFE), db.prepare('INSERT INTO challenges (id, created) VALUES (?, ?)').bind(id, now)]);
  return { challenge: id };
}
const spend = async (db, id) => { // each challenge once
  const gone = id && await db.prepare('DELETE FROM challenges WHERE id = ? AND created >= ? RETURNING id').bind(id, Date.now() - LIFE).first();
  if (!gone) throw new HttpError(401, 'Баталгаажуулалт хүчингүй боллоо. Дахин оролд.');
};
async function signup(request, db, env) {
  await slow(request, env);
  const mine = request.headers.has('authorization') ? await user(request, db, 'app') : null, b = await json(request);
  await spend(db, await checkNew(b, ORIGIN)); const now = Date.now();
  const add = id => db.prepare('INSERT INTO passkeys (id, user_id, key, created) VALUES (?, ?, ?, ?)').bind(b.id, id, b.key, now);
  if (mine) { await add(mine.id).run(); return { added: true }; }
  if ((await db.prepare('SELECT count(*) n FROM users').first()).n >= MAX_USERS) throw new HttpError(503, 'Одоогоор шинэ бүртгэлийн тоо дүүрсэн. Аппыг бүртгэлгүйгээр ашиглаж болно.');
  const id = crypto.randomUUID(), token = newToken();
  await db.batch([db.prepare('INSERT INTO users (id, created) VALUES (?, ?)').bind(id, now), add(id), db.prepare("INSERT INTO tokens (hash, user_id, scope, created) VALUES (?, ?, 'app', ?)").bind(await sha256(token), id, now)]);
  return { token };
}
async function signin(request, db, env) {
  await slow(request, env); const b = await json(request);
  const row = typeof b.id === 'string' && await db.prepare('SELECT user_id, key FROM passkeys WHERE id = ?').bind(b.id).first(); if (!row) throw new HttpError(401, 'Энэ бүртгэл серверт алга. Шинээр бүртгүүлнэ үү.');
  await spend(db, await checkSigned(b, row.key, ORIGIN)); const token = newToken(), now = Date.now();
  await db.batch([db.prepare("INSERT INTO tokens (hash, user_id, scope, created) VALUES (?, ?, 'app', ?)").bind(await sha256(token), row.user_id, now),
    db.prepare("DELETE FROM tokens WHERE user_id = ?1 AND scope = 'app' AND hash NOT IN (SELECT hash FROM tokens WHERE user_id = ?1 AND scope = 'app' ORDER BY created DESC LIMIT 5)").bind(row.user_id)]); // five phones at most
  return { token };
}

async function sync(request, db) {
  const u = await user(request, db, 'app');
  const b = await json(request);
  if (!Number.isSafeInteger(b.since) || b.since < 0 || !Array.isArray(b.changes)) throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  if (b.changes.length > MAX_CHANGES) throw new HttpError(413, `Нэг удаад ${MAX_CHANGES}-аас олон бичлэг илгээж болохгүй.`);
  const now = Date.now(), index = [], good = [];
  b.changes.forEach((r, i) => {
    const value = clean(r); if (value === undefined || !Number.isSafeInteger(r.at) || r.at < 1) return;
    index.push(i); good.push({ kind: r.kind, id: r.id, value, at: Math.min(r.at, now), src: r.src });
  });
  const batch = [];
  if (good.length) {
    await room(db, u, good.length);
    const { json, statements } = writes(db, u.id, good);
    // CROSS JOIN fixes the order: a plain JOIN read every record once per change and used up the free 5 million rows a day
    batch.push(...statements, db.prepare(`SELECT c.key i, r.kind, r.id, r.value, r.at, r.hand FROM json_each(?2) c CROSS JOIN records r ON r.user_id = ?1 AND r.kind = c.value->>'kind' AND r.id = c.value->>'id'`).bind(u.id, json));
  }
  if (Number.isInteger(b.offset) && b.offset >= -720 && b.offset <= 840 && b.offset !== u.tz) batch.push(db.prepare('UPDATE users SET tz = ? WHERE id = ?').bind(b.offset, u.id));
  batch.push(db.prepare('SELECT kind, id, value, at, hand, seq FROM records WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?').bind(u.id, b.since, PAGE + 1),
    db.prepare('SELECT seq FROM users WHERE id = ?').bind(u.id));
  const res = await db.batch(batch);

  const settled = b.changes.map(() => null); // null = refused as invalid
  if (good.length) for (const r of res[2].results) settled[index[r.i]] = record(r);
  const page = res.at(-2).results, more = page.length > PAGE; if (more) page.pop();
  return { settled, records: page.map(record), seq: more ? page.at(-1).seq : res.at(-1).results[0].seq, more };
}

async function health(request, db) {
  const u = await user(request, db, 'ingest'), text = await readBody(request);
  let parsed; try { parsed = parseHealth(text); } catch (e) { throw new HttpError(400, e.message); }
  const now = Date.now(), changes = fromDays(parsed.days, true).map(r => ({ ...r, value: clean(r), at: now }));
  if (changes.length > MAX_IMPORT) throw new HttpError(413, 'Нэг удаад хэт олон өдөр илгээсэн байна.');
  // the Shortcut sends the same two weeks many times a day: what the server already has is not written again, so the widget's cached answer stays good
  const have = changes.length ? (await db.prepare(`SELECT c.key i, r.value, r.hand FROM json_each(?2) c CROSS JOIN records r ON r.user_id = ?1 AND r.kind = 'day' AND r.id = c.value`).bind(u.id, JSON.stringify(changes.map(r => r.id))).all()).results : [];
  const known = new Set(have.filter(h => h.hand || h.value === JSON.stringify(changes[h.i].value)).map(h => h.i)), fresh = changes.filter((_, i) => !known.has(i)), done = changed => ({ days: new Set(changes.map(r => r.id.slice(0, 10))).size, count: changes.length, changed });
  if (!fresh.length) return done(0);
  await room(db, u, fresh.length);
  return done((await db.batch(writes(db, u.id, fresh).statements))[1].meta.changes);
}

const rows = r => r.results.map(record);

// Only what the engine's widget() looks at. The free plan counts every row a query passes and allows 10 ms of CPU, so:
// FRESH, on each change: profile, goals and the last 90 days, straight from the indexes.
// OLD, once a day and kept with the answer: older rows that still decide a number (first day, last five weigh-ins, each exercise's heaviest, latest and first sets).
const ROW = 'SELECT kind, id, value, at, hand, seq FROM records WHERE user_id = ?1 AND value IS NOT NULL AND kind =';
const FRESH = `${ROW.replace('kind =', "kind IN ('profile', 'custom', 'goal', 'cardio')")} UNION ALL ${ROW} 'day' AND id >= ?2 UNION ALL ${ROW.replace('records', 'records INDEXED BY records_sets')} 'set' AND value->>'date' >= ?2`;
const OLD = `WITH e AS MATERIALIZED (SELECT value->>'ex' ex, max(value->>'date') last, min(value->>'date') first, max(value->>'kg') top FROM records WHERE user_id = ?1 AND kind = 'set' AND value IS NOT NULL AND value->>'date' < ?2 GROUP BY 1)
  SELECT * FROM (${ROW} 'day' AND id < ?2 ORDER BY id LIMIT 1) UNION SELECT * FROM (${ROW} 'day' AND id < ?2 AND id LIKE '%:kg' ORDER BY id DESC LIMIT 5)
  UNION SELECT r.kind, r.id, r.value, r.at, r.hand, r.seq FROM records r CROSS JOIN e ON e.ex = r.value->>'ex' WHERE r.user_id = ?1 AND r.kind = 'set' AND r.value IS NOT NULL AND r.value->>'date' < ?2 AND (r.value->>'date' IN (e.last, e.first) OR r.value->>'kg' = e.top)`;

async function recent(db, u, today, last) {
  const from = addDays(today, -90), old = last?.old && last.key.endsWith(today) ? last.old : rows(await db.prepare(OLD).bind(u.id, from).all()); // shortcut: a set older than 90 days that is edited now shows in the widget tomorrow
  return { old, state: toState([...old, ...rows(await db.prepare(FRESH).bind(u.id, from).all())], u.tz) };
}
const localTime = u => new Date(Date.now() + u.tz * 60000).toISOString();

async function lockScreen(request, db) {
  const u = await user(request, db, 'widget'), today = localTime(u).slice(0, 10), key = `${u.seq} ${today}`;
  const last = u.lock && JSON.parse(u.lock); if (last?.key === key) return last.data; // nothing changed since the last answer
  const { old, state } = await recent(db, u, today, last);
  if (!state.profile) throw new HttpError(409, 'FF2FF аппаа нээж профайлаа бөглөөд сервертэй холбоно уу.');
  const data = widget(state, today);
  await db.prepare('UPDATE users SET lock = ? WHERE id = ?').bind(JSON.stringify({ key, data, old }), u.id).run();
  return data;
}

// ---------- notifications ----------
async function subscribe(request, db, env) {
  const u = await user(request, db, 'app'), sub = await json(request);
  if (!validSub(sub)) throw new HttpError(400, 'Энэ төхөөрөмжийн мэдэгдлийн хаяг танигдсангүй.');
  // the first message proves the whole way to the phone works before anything is promised
  const status = await send(sub, { tag: 'hello', title: 'Мэдэгдэл асаалттай', body: 'Дасгал, хоол, жин дутсан үед л бичнэ. Болж байгаа өдөр чимээгүй.' }, env.VAPID).catch(() => 0);
  if (status < 200 || status > 299) { console.error('push', status); throw new HttpError(502, 'Мэдэгдэл илгээж чадсангүй. Дахин оролдоно уу.'); }
  const now = Date.now();
  await db.batch([db.prepare('INSERT OR REPLACE INTO pushes (endpoint, user_id, p256dh, auth, due, created) VALUES (?, ?, ?, ?, ?, ?)').bind(sub.endpoint, u.id, sub.keys.p256dh, sub.keys.auth, nextNotice(now, u.tz), now),
    db.prepare('DELETE FROM pushes WHERE user_id = ?1 AND endpoint NOT IN (SELECT endpoint FROM pushes WHERE user_id = ?1 ORDER BY created DESC LIMIT 5)').bind(u.id)]);
  return { on: true };
}

// shortcut: one phone a run, because a free run has 10 ms of CPU. Every 5 minutes with 4 looks a day carries about 70 phones; then run it every minute.
async function remind(db, env) {
  const now = Date.now(), p = await db.prepare('SELECT p.*, u.id, u.seq, u.tz, u.lock FROM pushes p JOIN users u ON u.id = p.user_id WHERE p.due <= ? ORDER BY p.due LIMIT 1').bind(now).first();
  if (!p) return;
  await db.prepare('UPDATE pushes SET due = ? WHERE endpoint = ?').bind(nextNotice(now, p.tz), p.endpoint).run(); // first, so a failure is never repeated every five minutes
  if (now - p.due > 2 * 36e5) return; // the server was down: too late to be useful
  const today = localTime(p).slice(0, 10), hour = new Date(p.due + p.tz * 60000).getUTCHours(), last = p.lock && JSON.parse(p.lock), { old, state } = await recent(db, p, today, last);
  if (!last?.key.endsWith(today)) await db.prepare('UPDATE users SET lock = ? WHERE id = ?').bind(JSON.stringify({ key: `- ${today}`, old }), p.id).run(); // the costly old rows are read once a day, for the widget too
  if (!state.profile) return;
  for (const n of notices(state, today, hour, p.tz)) {
    const status = await send({ endpoint: p.endpoint, keys: p }, n, env.VAPID);
    if (status === 404 || status === 410) return db.prepare('DELETE FROM pushes WHERE endpoint = ?').bind(p.endpoint).run(); // turned off on the phone
    if (status > 299) console.error('push', status);
  }
}

// The end of a rest, to the second: a cron only knows minutes and a locked phone runs no timers. One object per person holds one alarm; a new set replaces it.
async function rest(request, db, env) {
  const u = await user(request, db, 'app'), b = await json(request);
  if (!Number.isInteger(b.sec) || b.sec < 0 || b.sec > 600 || (b.next !== undefined && !text(b.next, 120))) throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  await env.REST.get(env.REST.idFromName(u.id)).fetch('https://rest/', { method: 'POST', body: JSON.stringify({ user: u.id, sec: b.sec, next: b.next }) });
  return { on: b.sec > 0 };
}
export class Rest {
  constructor(ctx, env) { this.storage = ctx.storage; this.env = env; }
  async fetch(request) {
    const b = await request.json();
    if (b.sec) { await this.storage.put('rest', b); await this.storage.setAlarm(Date.now() + b.sec * 1000); } else { await this.storage.deleteAlarm(); await this.storage.deleteAll(); }
    return new Response();
  }
  async alarm() {
    const b = await this.storage.get('rest'); if (!b) return;
    await this.storage.deleteAll(); // first: a retried alarm must not ring twice
    const { results } = await this.env.DB.prepare('SELECT endpoint, p256dh, auth FROM pushes WHERE user_id = ?').bind(b.user).all();
    await Promise.allSettled(results.map(p => send({ endpoint: p.endpoint, keys: p }, { tag: 'rest', title: 'Амралт дууслаа', body: b.next || 'Дараагийн сетээ эхэл.' }, this.env.VAPID, { ttl: 60, urgency: 'high' })));
  }
}

// The last Shortcut code stays good beside the new one: a Shortcut cannot say that it was refused, so setting up again must not silence the one in use.
async function tokens(request, db) {
  const only = new URL(request.url).searchParams.get('scope'), scopes = ['ingest', 'widget'].filter(x => !only || x === only);
  if (!scopes.length) throw new HttpError(400, 'Ийм эрх алга.');
  const u = await user(request, db, 'app'), out = Object.fromEntries(scopes.map(x => [x, newToken()])), now = Date.now();
  const add = async scope => db.prepare('INSERT INTO tokens (hash, user_id, scope, created) VALUES (?, ?, ?, ?)').bind(await sha256(out[scope]), u.id, scope, now);
  await db.batch([...scopes.map(x => db.prepare(`DELETE FROM tokens WHERE user_id = ?1 AND scope = ?2 AND (?2 <> 'ingest' OR hash NOT IN (SELECT hash FROM tokens WHERE user_id = ?1 AND scope = 'ingest' ORDER BY created DESC LIMIT 1))`).bind(u.id, x)), ...await Promise.all(scopes.map(add))]);
  return out;
}

// shortcut: one answer for everything; past some 5,000 records this may pass the free 10 ms of CPU, page it by seq then (sync already does)
async function backup(request, db) {
  const { id } = await user(request, db, 'app');
  return { v: 2, records: rows(await db.prepare('SELECT kind, id, value, at, hand FROM records WHERE user_id = ? AND value IS NOT NULL ORDER BY seq').bind(id).all()) };
}

async function erase(request, db) {
  const { id } = await user(request, db, 'app');
  await db.batch(['DELETE FROM pushes WHERE user_id = ?', 'DELETE FROM records WHERE user_id = ?', 'DELETE FROM passkeys WHERE user_id = ?', 'DELETE FROM tokens WHERE user_id = ?', 'DELETE FROM users WHERE id = ?'].map(q => db.prepare(q).bind(id)));
  return { deleted: true };
}

// The coach's model runs on this account's free Workers AI allowance (10,000 neurons a day, about 50 per question), so nobody needs a key.
const MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/aisingapore/gemma-sea-lion-v4-27b-it']; // best Mongolian of the free ones, compared 2026-12-31
const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
async function coach(request, db, { AI: ai }) {
  const u = await user(request, db, 'app'), b = await json(request);
  if (!text(b.system, 60_000) || !Array.isArray(b.messages) || !b.messages.length || b.messages.length > 12 || !b.messages.every(m => ['user', 'assistant'].includes(m?.role) && text(m.content, 8000))) throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  const day = new Date().toISOString().slice(0, 10), used = u.asks?.startsWith(day) ? +u.asks.slice(11) : 0; // shortcut: two questions at the same moment may count as one
  if (used >= ASKS) throw new HttpError(429, `Өдрийн ${ASKS} асуултаа асуучихжээ. Өглөө 8 цагаас дахин асууна.`);
  await db.prepare('UPDATE users SET asks = ? WHERE id = ?').bind(`${day} ${used + 1}`, u.id).run();
  const messages = [{ role: 'system', content: b.system }, ...b.messages.map(({ role, content }) => ({ role, content }))];
  for (const model of MODELS) {
    try { // passed on as it is written: the first words are there in a second, the whole answer takes ten
      return new Response(await ai.run(model, { messages, stream: true, max_tokens: 700, temperature: 0.3, chat_template_kwargs: { enable_thinking: false } }), { headers: { 'content-type': 'text/event-stream' } });
    } catch (e) {
      if (/neurons|4006/i.test(e.message)) throw new HttpError(429, 'Өнөөдрийн үнэгүй эрх дууссан. Өглөө 8 цагаас хойш дахин асуугаарай.'); // the allowance resets at 00:00 UTC
      console.error('coach', model, e.name);
    }
  }
  throw new HttpError(502, 'AI хариулсангүй. Дахин оролдоно уу.');
}

const ROUTES = { 'POST /v1/challenge': challenge, 'POST /v1/signup': signup, 'POST /v1/signin': signin, 'POST /v1/coach': coach, 'POST /v1/sync': sync, 'POST /v1/health': health, 'GET /v1/widget': lockScreen, 'POST /v1/tokens': tokens, 'POST /v1/push': subscribe, 'POST /v1/rest': rest, 'GET /v1/export': backup, 'DELETE /v1/me': erase };

export default {
  async scheduled(event, env) { await remind(env.DB, env); },
  async fetch(request, env) {
    const origin = request.headers.get('origin'), path = new URL(request.url).pathname, route = `${request.method} ${INGEST.test(path) ? '/v1/health' : path}`;
    const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin', ...(origin && ORIGIN.test(origin) && { 'access-control-allow-origin': origin }) };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET, POST, DELETE', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' } });
    if (route === 'GET /shortcut') { // sent as a download: Safari shows the plain file as a page of unreadable text
      const file = await fetch(SHORTCUT).catch(() => null);
      return file?.ok ? new Response(file.body, { headers: { ...headers, 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="Garou.shortcut"' } }) : new Response('Файл түр татагдахгүй байна. Дахин оролдоно уу.', { status: 502, headers: { ...headers, 'content-type': 'text/plain; charset=utf-8' } });
    }
    try {
      if (!Object.hasOwn(ROUTES, route)) throw new HttpError(404, 'Ийм хаяг алга.');
      const out = await ROUTES[route](request, env.DB, env);
      if (out instanceof Response) { for (const [k, v] of Object.entries(headers)) out.headers.set(k, v); return out; }
      return Response.json(out, { headers });
    } catch (e) {
      if (/daily|quota|exceeded.*limit|limit.*exceeded/i.test(e.message) && !(e instanceof HttpError)) e = new HttpError(503, 'Серверийн өнөөдрийн үнэгүй эрх дууссан. Өглөө 8 цагаас хойш өөрөө ажиллана. Дата чинь утсанд хэвээрээ байгаа.'); // D1 free plan, resets at 00:00 UTC
      if (!(e instanceof HttpError)) console.error(ROUTES[route]?.name, e.name); // no message: it can quote the user's data
      return Response.json({ error: e instanceof HttpError ? e.message : 'Сервер дээр алдаа гарлаа. Дараа дахин оролдоно уу.' }, { status: e.status || 500, headers });
    }
  },
};
