import { addDays, parseHealth, widget } from '../engine.js';
import { clean, fromDays, toState } from '../records.js';

const MAX_BODY = 1_000_000, MAX_CHANGES = 500, MAX_IMPORT = 5000, MAX_RECORDS = 50_000, PAGE = 500;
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

async function room(db, userId, more) {
  const { n } = await db.prepare('SELECT count(*) n FROM records WHERE user_id = ?').bind(userId).first();
  if (n + more > MAX_RECORDS) throw new HttpError(413, 'Серверийн багтаамж дүүрсэн.');
}

async function sync(request, db) {
  const u = await user(request, db, 'app');
  let b; try { b = JSON.parse(await readBody(request)); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'Хүсэлт JSON биш байна.'); }
  if (!Number.isSafeInteger(b?.since) || b.since < 0 || !Array.isArray(b.changes)) throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  if (b.changes.length > MAX_CHANGES) throw new HttpError(413, `Нэг удаад ${MAX_CHANGES}-аас олон бичлэг илгээж болохгүй.`);
  const now = Date.now(), index = [], good = [];
  b.changes.forEach((r, i) => {
    const value = clean(r); if (value === undefined || !Number.isSafeInteger(r.at) || r.at < 1) return;
    index.push(i); good.push({ kind: r.kind, id: r.id, value, at: Math.min(r.at, now), src: r.src });
  });
  const batch = [];
  if (good.length) {
    await room(db, u.id, good.length);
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
  if (!changes.length) return { days: 0, count: 0, changed: 0 };
  await room(db, u.id, changes.length);
  const res = await db.batch(writes(db, u.id, changes).statements);
  return { days: new Set(changes.map(r => r.id.slice(0, 10))).size, count: changes.length, changed: res[1].meta.changes };
}

const rows = r => r.results.map(record);

// Only what the engine's widget() looks at: 90 days, plus older rows that still decide a number (last five weigh-ins, first day,
// each exercise's heaviest, latest and first sets). Parsing years of sets would pass the free plan's 10 ms of CPU.
const RECENT = `WITH s AS (SELECT id, value->>'ex' ex, value->>'date' date, value->>'kg' kg FROM records WHERE user_id = ?1 AND kind = 'set' AND value IS NOT NULL)
  SELECT kind, id, value, at, hand FROM records WHERE user_id = ?1 AND value IS NOT NULL AND (kind NOT IN ('day', 'set')
    OR (kind = 'day' AND (id >= ?2 OR id = (SELECT min(id) FROM records WHERE user_id = ?1 AND kind = 'day' AND value IS NOT NULL)
      OR id IN (SELECT id FROM records WHERE user_id = ?1 AND kind = 'day' AND value IS NOT NULL AND id LIKE '%:kg' ORDER BY id DESC LIMIT 5)))
    OR (kind = 'set' AND id IN (SELECT id FROM s WHERE date >= ?2
      UNION SELECT id FROM (SELECT id, row_number() OVER (PARTITION BY ex ORDER BY kg DESC) heaviest, rank() OVER (PARTITION BY ex ORDER BY date DESC) latest, rank() OVER (PARTITION BY ex ORDER BY date) first FROM s) WHERE 1 IN (heaviest, latest, first))))
  ORDER BY seq`;

async function lockScreen(request, db) {
  const u = await user(request, db, 'widget'), today = new Date(Date.now() + u.tz * 60000).toISOString().slice(0, 10), key = `${u.seq} ${today}`;
  const last = u.lock && JSON.parse(u.lock); if (last?.key === key) return last.data; // nothing changed since the last answer
  const state = toState(rows(await db.prepare(RECENT).bind(u.id, addDays(today, -90)).all()), u.tz);
  if (!state.profile) throw new HttpError(409, 'Garou аппаа нээж профайлаа бөглөөд сервертэй холбоно уу.');
  const data = widget(state, today);
  await db.prepare('UPDATE users SET lock = ? WHERE id = ?').bind(JSON.stringify({ key, data }), u.id).run();
  return data;
}

async function tokens(request, db) {
  const only = new URL(request.url).searchParams.get('scope'), scopes = ['ingest', 'widget'].filter(x => !only || x === only);
  if (!scopes.length) throw new HttpError(400, 'Ийм эрх алга.');
  const u = await user(request, db, 'app'), out = Object.fromEntries(scopes.map(x => [x, newToken()])), now = Date.now();
  const add = async scope => db.prepare('INSERT INTO tokens (hash, user_id, scope, created) VALUES (?, ?, ?, ?)').bind(await sha256(out[scope]), u.id, scope, now);
  await db.batch([...scopes.map(x => db.prepare('DELETE FROM tokens WHERE user_id = ? AND scope = ?').bind(u.id, x)), ...await Promise.all(scopes.map(add))]);
  return out;
}

// shortcut: one answer for everything; past some 5,000 records this may pass the free 10 ms of CPU, page it by seq then (sync already does)
async function backup(request, db) {
  const { id } = await user(request, db, 'app');
  return { v: 2, records: rows(await db.prepare('SELECT kind, id, value, at, hand FROM records WHERE user_id = ? AND value IS NOT NULL ORDER BY seq').bind(id).all()) };
}

async function erase(request, db) {
  const { id } = await user(request, db, 'app');
  await db.batch(['DELETE FROM records WHERE user_id = ?', 'DELETE FROM tokens WHERE user_id = ?', 'DELETE FROM users WHERE id = ?'].map(q => db.prepare(q).bind(id)));
  return { deleted: true };
}

// The coach's model runs on this account's free Workers AI allowance (10,000 neurons a day, about 70 per question), so nobody needs a key.
const MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/aisingapore/gemma-sea-lion-v4-27b-it']; // best Mongolian of the free ones, compared 2026-12-31
const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
async function coach(request, db, ai) {
  await user(request, db, 'app');
  let b; try { b = JSON.parse(await readBody(request)); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'Хүсэлт JSON биш байна.'); }
  if (!text(b?.system, 60_000) || !Array.isArray(b.messages) || !b.messages.length || b.messages.length > 12 || !b.messages.every(m => ['user', 'assistant'].includes(m?.role) && text(m.content, 8000))) throw new HttpError(400, 'Хүсэлтийн хэлбэр буруу байна.');
  const messages = [{ role: 'system', content: b.system }, ...b.messages.map(({ role, content }) => ({ role, content }))];
  for (const model of MODELS) {
    try {
      const r = await ai.run(model, { messages, max_tokens: 1200, temperature: 0.4, chat_template_kwargs: { enable_thinking: false } }), c = r.choices?.[0];
      const answer = c?.finish_reason === 'stop' && c.message?.content?.trim(); // cut off at the limit usually means it got stuck repeating itself
      if (answer) return { text: answer };
    } catch (e) {
      if (/neurons|4006/i.test(e.message)) throw new HttpError(429, 'Өнөөдрийн үнэгүй эрх дууссан. Өглөө 8 цагаас хойш дахин асуугаарай.'); // the allowance resets at 00:00 UTC
      console.error('coach', model, e.name);
    }
  }
  throw new HttpError(502, 'AI хариулсангүй. Дахин оролдоно уу.');
}

const ROUTES = { 'POST /v1/coach': coach, 'POST /v1/sync': sync, 'POST /v1/health': health, 'GET /v1/widget': lockScreen, 'POST /v1/tokens': tokens, 'GET /v1/export': backup, 'DELETE /v1/me': erase };

export default {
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
      return Response.json(await ROUTES[route](request, env.DB, env.AI), { headers });
    } catch (e) {
      if (/daily|quota|exceeded.*limit|limit.*exceeded/i.test(e.message) && !(e instanceof HttpError)) e = new HttpError(503, 'Серверийн өнөөдрийн үнэгүй эрх дууссан. Өглөө 8 цагаас хойш өөрөө ажиллана. Дата чинь утсанд хэвээрээ байгаа.'); // D1 free plan, resets at 00:00 UTC
      if (!(e instanceof HttpError)) console.error(ROUTES[route]?.name, e.name); // no message: it can quote the user's data
      return Response.json({ error: e instanceof HttpError ? e.message : 'Сервер дээр алдаа гарлаа. Дараа дахин оролдоно уу.' }, { status: e.status || 500, headers });
    }
  },
};
