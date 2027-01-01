// End to end against the real Worker and a local D1 in a temporary folder: npm's wrangler is fetched by npx on first use.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import worker from './worker.js';
import { createStore } from '../store.js';
import { DEFAULT_PLAN, addDays, widget } from '../engine.js';

const PORT = 18787, URL = `http://127.0.0.1:${PORT}`, cwd = import.meta.dirname, dir = mkdtempSync(`${tmpdir()}/garou-`), env = { ...process.env, WRANGLER_HIDE_BANNER: 'true' };
let dev, token, narrow;
const createUser = (...more) => { const out = execFileSync('node', ['create-user.mjs', '--local', '--persist-to', dir, ...more], { cwd, env, encoding: 'utf8' }); return { id: out.match(/user:\s+(\S+)/)[1], token: out.match(/token: (\S+)/)[1] }; };
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
const phone = () => createStore({ storage: memory(), delay: 1e6 });
const call = async (method, path, { auth = token, body, headers } = {}) => { const res = await fetch(URL + path, { method, headers: { authorization: `Bearer ${auth}`, ...headers }, body: typeof body === 'object' ? JSON.stringify(body) : body }); return { status: res.status, headers: res.headers, json: res.status === 204 ? null : await res.json() }; };
const set = (id, kg, date = '2026-12-28') => ({ kind: 'set', id, value: { date, ex: 'bench', kg, reps: 5, rir: 0 } });
const push = (changes, since = 0, more) => call('POST', '/v1/sync', { body: { since, changes, ...more } });

before(async () => {
  execFileSync('npx', ['--yes', 'wrangler', 'd1', 'execute', 'garou', '--local', '--persist-to', dir, '--yes', '--file', 'schema.sql'], { cwd, env, stdio: 'ignore' });
  token = createUser().token;
  writeFileSync(`${dir}/wrangler.jsonc`, readFileSync(`${cwd}/wrangler.jsonc`, 'utf8').replace('"worker.js"', `"${cwd}/worker.js"`).replace('"limit": 20', '"limit": 1000')); // the tests sign in more often than a person
  dev = spawn('npx', ['--yes', 'wrangler', 'dev', '--config', `${dir}/wrangler.jsonc`, '--local', '--port', PORT, '--persist-to', dir], { cwd, env, detached: true, stdio: 'ignore' });
  for (let i = 0; ; i++) { try { await fetch(URL); break; } catch (e) { if (i > 120) throw e; await new Promise(r => setTimeout(r, 500)); } }
}, { timeout: 120000 });
after(() => { try { process.kill(-dev.pid); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });

test('two phones: conflict, deletion, more than one page', async () => {
  const a = phone(), b = phone();
  a.put(Array.from({ length: 1201 }, (_, i) => set('s' + i, 60)));
  await a.connect(URL, token); assert.equal(a.syncStatus().state, 'idle', a.syncStatus().message);
  await b.connect(URL, token); assert.equal(b.getState().sets.length, 1201);
  a.put([set('s1', 80)]); await new Promise(r => setTimeout(r, 5)); b.put([set('s1', 90), { kind: 'set', id: 's2', value: null }]);
  await b.sync(); await a.sync(); await b.sync();
  for (const p of [a, b]) { assert.equal(p.getState().sets.length, 1200); assert.equal(p.getState().sets.find(s => s.id === 's1').kg, 90); }
});

test('concurrent writers: every write gets its own number and is seen', async () => {
  const start = (await push([], Number.MAX_SAFE_INTEGER)).json.seq, last = async () => { let s = start, n = 0, r; do { r = (await push([], s)).json; n += r.records.length; s = r.seq; } while (r.more); return n; };
  const all = await Promise.all(Array.from({ length: 20 }, (_, i) => push([{ ...set('p' + i, 50), at: Date.now() }, { ...set('shared', 40 + i), at: Date.now() + i }])));
  assert.ok(all.every(r => r.status === 200)); assert.equal(await last(), 21);
});

test('time from the future is clamped, invalid records are refused one by one', async () => {
  const { json } = await push([{ ...set('f1', 50), at: Date.now() + 1e9 }, { ...set('f2', -5), at: 1 }, null, { ...set('f3', 50), at: 'x' }], Number.MAX_SAFE_INTEGER);
  assert.ok(json.settled[0].at <= Date.now()); assert.deepEqual(json.settled.slice(1), [null, null, null]);
});

test('tokens: wrong, missing, wrong scope, replaced', async () => {
  assert.equal((await call('POST', '/v1/sync', { auth: 'x'.repeat(43), body: { since: 0, changes: [] } })).status, 401);
  assert.equal((await call('GET', '/v1/widget', { auth: '' })).status, 401);
  const old = (await call('POST', '/v1/tokens')).json; narrow = (await call('POST', '/v1/tokens')).json;
  assert.match(narrow.ingest, /^[\w-]{43}$/);
  assert.equal((await call('GET', '/v1/widget', { auth: old.widget })).status, 401);
  for (const [m, p, auth] of [['GET', '/v1/widget', narrow.ingest], ['GET', '/v1/widget', token], ['POST', '/v1/health', narrow.widget], ['POST', '/v1/sync', narrow.widget], ['GET', '/v1/export', narrow.ingest], ['POST', '/v1/tokens', narrow.widget], ['DELETE', '/v1/me', narrow.ingest]])
    assert.equal((await call(m, p, { auth })).status, 403, m + p);
});

test('requests: size, shape, unknown address, CORS', async () => {
  assert.equal((await call('POST', '/v1/sync', { body: 'x'.repeat(1_100_000) })).status, 413);
  assert.equal((await call('POST', '/v1/sync', { body: '{' })).status, 400); assert.equal((await call('POST', '/v1/sync', { body: { since: -1, changes: [] } })).status, 400);
  assert.equal((await push(Array(501).fill(null))).status, 413); assert.equal((await call('GET', '/constructor')).status, 404);
  const cors = async o => (await call('OPTIONS', '/v1/sync', { headers: { origin: o } })).headers.get('access-control-allow-origin');
  assert.equal(await cors('https://thekhangai.github.io'), 'https://thekhangai.github.io'); assert.equal(await cors('http://localhost:8765'), 'http://localhost:8765');
  for (const o of ['https://evil.test', 'https://thekhangai.github.io.evil.test', 'http://localhost.evil.test']) assert.equal(await cors(o), null, o);
});

test('Health text: stored, refreshed, hand edit kept even if it was synced later', async () => {
  const health = body => call('POST', '/v1/health', { auth: narrow.ingest, body, headers: { 'content-type': 'text/plain' } });
  const before = Date.now() - 60000, kg = async () => (await call('GET', '/v1/export')).json.records.find(r => r.id === '2026-12-28:kg').value;
  assert.deepEqual((await health('WEIGHT\n2026-12-28T07:00:00+08:00\n66,5 kg\nSTEPS\n2026-12-28\n9,120 count')).json, { days: 1, count: 2, changed: 2 });
  assert.equal((await health('WEIGHT\n2026-12-28\n66.5')).json.changed, 0);
  assert.equal((await health('WEIGHT\n2026-12-28\n67')).json.changed, 1); assert.equal(await kg(), 67);
  await push([{ kind: 'day', id: '2026-12-28:kg', value: 65, at: before }]); assert.equal(await kg(), 65);
  assert.equal((await health('WEIGHT\n2026-12-28\n68')).json.changed, 0); assert.equal(await kg(), 65);
  const bad = await health('hello'); assert.equal(bad.status, 400); assert.match(bad.json.error, /Shortcut/);
});

test('Shortcut address: write-only token in the path, one scope replaced at a time', async () => {
  const body = '@@type\nSteps\n@@start\n2026-12-27T00:00:00+08:00\n@@value\n7001\n@@unit\ncount', send = t => call('POST', `/v1/health/${t}`, { auth: '', body, headers: { 'content-type': 'text/plain' } });
  assert.deepEqual((await send(narrow.ingest)).json, { days: 1, count: 1, changed: 1 });
  assert.equal((await send(narrow.widget)).status, 403); assert.equal((await send('x'.repeat(43))).status, 401); assert.equal((await call('GET', `/v1/health/${narrow.ingest}`, { auth: '' })).status, 404);
  const fresh = (await call('POST', '/v1/tokens?scope=ingest')).json; assert.deepEqual(Object.keys(fresh), ['ingest']);
  assert.equal((await send(narrow.ingest)).status, 200); const third = (await call('POST', '/v1/tokens?scope=ingest')).json;
  assert.equal((await send(narrow.ingest)).status, 401); assert.equal((await send(fresh.ingest)).status, 200); assert.equal((await send(third.ingest)).status, 200); assert.notEqual((await call('GET', '/v1/widget', { auth: narrow.widget })).status, 401); narrow.ingest = fresh.ingest;
  assert.equal((await call('POST', '/v1/tokens?scope=app')).status, 400);
});

test('food added to yesterday after midnight replaces yesterday\'s total and leaves today alone', async () => {
  const send = rows => call('POST', `/v1/health/${narrow.ingest}`, { auth: '', headers: { 'content-type': 'text/plain' }, body: `@@type\n${rows.map(() => 'Dietary Calories').join('\n')}\n@@start\n${rows.map(r => `${r[0]}T00:00:00+08:00`).join('\n')}\n@@value\n${rows.map(r => r[1]).join('\n')}\n@@unit\n${rows.map(() => 'kcal').join('\n')}` });
  const kcal = async () => Object.fromEntries((await call('GET', '/v1/export')).json.records.filter(r => /^2026-11-0[12]:kcal$/.test(r.id)).map(r => [r.id.slice(0, 10), r.value]));
  await send([['2026-11-01', 2300]]); assert.equal((await send([['2026-11-01', 2750], ['2026-11-02', 120]])).json.changed, 2);
  assert.deepEqual(await kcal(), { '2026-11-01': 2750, '2026-11-02': 120 });
});

test('widget: needs a profile, then today at the user\'s own clock', async () => {
  const get = async () => call('GET', '/v1/widget', { auth: narrow.widget });
  assert.equal((await get()).status, 409);
  await push([{ kind: 'profile', id: 'me', at: Date.now(), value: { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', plan: null, baseline: { bench: { kg: 90, reps: 3 } } } }]);
  const at = min => new Date(Date.now() + min * 60000).toISOString().slice(0, 10), names = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower' };
  const w = (await get()).json; assert.equal(w.date, at(480)); // Ulaanbaatar until the phone says otherwise
  assert.equal(w.session, names[DEFAULT_PLAN.days[new Date(w.date).getUTCDay()]] ?? null); assert.ok(w.next.date > w.date && w.kcalLeft > 1000 && w.proteinLeft > 80);
  for (const offset of [840, -720]) { await push([], 0, { offset }); assert.equal((await get()).json.date, at(offset)); }
  await push([], 0, { offset: 480 });
  const day = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(w.date, -i)); // whatever weekday it is, a plan with push every day shows the lift
  await push([{ kind: 'profile', id: 'me', at: Date.now(), value: { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', plan: { days: Object.fromEntries(day.map((_, i) => [i, 'push'])), sessions: { push: [{ ex: 'fly', sets: 2 }] } }, baseline: { fly: { kg: 45, reps: 9 } } } }]);
  assert.deepEqual((await get()).json.lift, { name: 'Pec deck fly', kg: 45, reps: 8 });
});

test('widget reads only part of a long history but says exactly what the phone says', async () => {
  const other = createUser(), a = phone(); await a.connect(URL, other.token);
  const today = new Date(Date.now() + 480 * 60000).toISOString().slice(0, 10), list = [{ kind: 'profile', id: 'me', value: { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', plan: null } }];
  const one = (id, back, ex, kg, reps = 5) => list.push({ kind: 'set', id, value: { date: addDays(today, -back), ex, kg, reps, rir: 0 } });
  for (const back of [400, 300, 200, 150]) { list.push({ kind: 'day', id: `${addDays(today, -back)}:kg`, value: 60 + back / 100 }); one('b' + back, back, 'bench', 60 + back / 10); one('q' + back, back, 'squat', 100 - back / 10); one('d' + back, back, 'deadlift', 120); }
  for (let back = 40; back >= 0; back -= 4) { one('r' + back, back, 'bench', 80 - back / 4); list.push({ kind: 'day', id: `${addDays(today, -back)}:kcal`, value: 2500 }); }
  a.put(list); await a.sync(); assert.equal(a.syncStatus().message, '');
  const auth = await a.token('widget'), get = async () => (await call('GET', '/v1/widget', { auth })).json;
  assert.deepEqual(await get(), widget(a.getState(), today)); assert.deepEqual(await get(), widget(a.getState(), today));
  a.put([{ kind: 'day', id: `${today}:kcal`, value: 1000 }]); await a.sync(); assert.deepEqual(await get(), widget(a.getState(), today));
});

test('export is a backup the app can read; users are separate; delete removes everything', async () => {
  const file = await call('GET', '/v1/export'), fresh = phone(); assert.ok(fresh.importBackup(JSON.stringify(file.json)).sets >= 1200);
  const other = createUser(), a = phone(); await a.connect(URL, other.token); assert.equal(a.getState().sets.length, 0);
  const renewed = createUser('--user', other.id); await a.sync(); assert.equal(a.syncStatus().state, 'error'); a.put([set('x', 50)]); await a.connect(URL, renewed.token); assert.equal(a.syncStatus().state, 'idle');
  await a.deleteServerData(); assert.equal(a.syncStatus().state, 'off'); assert.equal(a.getState().sets.length, 1);
  assert.equal((await call('GET', '/v1/export', { auth: renewed.token })).status, 401); assert.equal((await call('GET', '/v1/export')).status, 200);
});

test('coach: app token only, malformed prompts never reach the model', async () => {
  const good = { system: 'x', messages: [{ role: 'user', content: 'x' }] };
  assert.equal((await call('POST', '/v1/coach', { auth: 'x'.repeat(43), body: good })).status, 401);
  for (const body of [{}, { ...good, system: 1 }, { ...good, messages: [] }, { ...good, messages: Array(13).fill(good.messages[0]) }, { ...good, messages: [{ role: 'system', content: 'x' }] }, { ...good, system: 'x'.repeat(60_001) }]) assert.equal((await call('POST', '/v1/coach', { body })).status, 400);
});

test('Shortcut file is a download, not a page', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('AEA1'));
  const res = await worker.fetch(new Request('https://x.test/shortcut'), {});
  assert.equal(res.status, 200); assert.equal(res.headers.get('content-disposition'), 'attachment; filename="Garou.shortcut"'); assert.equal(await res.text(), 'AEA1');
});

test('sync looks records up by key instead of reading all of them for every change', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(`${cwd}/schema.sql`, 'utf8'));
  const sql = readFileSync(`${cwd}/worker.js`, 'utf8').match(/`(SELECT c\.key[^`]+)`/)[1];
  const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all('u', '[]').map(x => x.detail).join('\n');
  if (!/user_id=\? AND kind=\? AND id=\?/.test(plan)) throw new Error(plan);
});

// a pretend iPhone: makes and uses a passkey the way Safari does
const authenticator = async (origin = 'http://localhost:8080') => {
  const { generateKeyPairSync, createSign, createHash, randomBytes } = await import('node:crypto'), k = generateKeyPairSync('ec', { namedCurve: 'P-256' }), raw = randomBytes(20), id = raw.toString('base64url');
  const sha = x => createHash('sha256').update(x).digest(), head = flags => Buffer.concat([sha('localhost'), Buffer.from([flags, 0, 0, 0, 0])]), client = (type, challenge) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  const ask = async () => (await call('POST', '/v1/challenge')).json.challenge;
  return { ask, create: async c => ({ id, client: client('webauthn.create', c).toString('base64url'), auth: Buffer.concat([head(0x45), Buffer.alloc(16), Buffer.from([0, 20]), raw, Buffer.alloc(77)]).toString('base64url'), key: k.publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') }),
    get: async (c, flags = 5) => { const cd = client('webauthn.get', c), auth = head(flags); return { id, client: cd.toString('base64url'), auth: auth.toString('base64url'), sig: createSign('sha256').update(Buffer.concat([auth, sha(cd)])).sign(k.privateKey).toString('base64url') }; } };
};

test('Face ID: sign up, sign in on another phone, and every forged or repeated answer is refused', async () => {
  const me = await authenticator(), fresh = await me.create(await me.ask()), up = await fetch(`${URL}/v1/signup`, { method: 'POST', body: JSON.stringify(fresh) }).then(r => r.json());
  assert.match(up.token, /^[\w-]{43}$/);
  const send = (path, body) => fetch(URL + path, { method: 'POST', body: JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json() }));
  assert.equal((await send('/v1/signup', fresh)).status, 401); // the same answer twice
  const a = phone(), b = phone(); await a.connect(URL, up.token); a.put([set('mine', 70)]); await a.sync();
  for (let i = 0; i < 6; i++) { const answer = await me.get(await me.ask()), got = await send('/v1/signin', answer); assert.equal(got.status, 200, got.json.error); if (!i) { await b.connect(URL, got.json.token); assert.equal(b.getState().sets.length, 1); assert.equal((await send('/v1/signin', answer)).status, 401); } }
  assert.equal((await call('GET', '/v1/export', { auth: up.token })).status, 401); // sixth phone pushed the oldest out
  const spoil = async change => { const x = await me.get(await me.ask()); return (await send('/v1/signin', change(x))).status; }, other = await authenticator(), evil = await authenticator('https://evil.example');
  assert.equal(await spoil(x => ({ ...x, client: Buffer.from(Buffer.from(x.client, 'base64url').toString().replace('webauthn.get', 'webauthn.create')).toString('base64url') })), 401);
  assert.equal(await spoil(x => ({ ...x, sig: x.sig.slice(0, -6) + 'AAAAAA' })), 401); assert.equal(await spoil(() => ({})), 401);
  assert.equal((await send('/v1/signin', { ...await other.get(await other.ask()), id: fresh.id })).status, 401); // someone else's key
  assert.equal((await send('/v1/signin', await me.get(await me.ask(), 1))).status, 401); // nobody confirmed by face
  assert.equal((await send('/v1/signin', await me.get('made-up'))).status, 401); assert.equal((await send('/v1/signup', await evil.create(await evil.ask()))).status, 401);
});

test('Face ID can be added to an account that has only a token, and goes away with it', async () => {
  const u = createUser(), me = await authenticator(), add = await call('POST', '/v1/signup', { auth: u.token, body: await me.create(await me.ask()) }); assert.deepEqual(add.json, { added: true });
  const { json } = await fetch(`${URL}/v1/signin`, { method: 'POST', body: JSON.stringify(await me.get(await me.ask())) }).then(async r => ({ json: await r.json() }));
  assert.equal((await call('GET', '/v1/export', { auth: json.token })).status, 200); assert.equal((await call('DELETE', '/v1/me', { auth: json.token })).status, 200);
  assert.equal((await fetch(`${URL}/v1/signin`, { method: 'POST', body: JSON.stringify(await me.get(await me.ask())) })).status, 401);
});

test('rest alarm: a new set replaces the old one, a cancelled one is silent, it rings every phone once', async t => {
  assert.equal((await call('POST', '/v1/rest', { auth: narrow.widget, body: { sec: 1 } })).status, 403);
  for (const body of [{}, { sec: -1 }, { sec: 601 }, { sec: 1.5 }, { sec: 5, next: 7 }, { sec: 5, next: 'x'.repeat(121) }]) assert.equal((await call('POST', '/v1/rest', { body })).status, 400);
  assert.deepEqual((await call('POST', '/v1/rest', { body: { sec: 180, next: 'Bench press, 65 × 6' } })).json, { on: true }); assert.deepEqual((await call('POST', '/v1/rest', { body: { sec: 0 } })).json, { on: false });
  const { createECDH, generateKeyPairSync } = await import('node:crypto'), { Rest } = await import('./worker.js'), sent = [], m = new Map(); let alarm = null;
  const phones = ['a', 'b'].map(x => ({ endpoint: `https://web.push.apple.com/${x}`, p256dh: createECDH('prime256v1').generateKeys().toString('base64url'), auth: 'A'.repeat(22) }));
  t.mock.method(globalThis, 'fetch', async (url, o) => { sent.push(o); return new Response(null, { status: 201 }); });
  const r = new Rest({ storage: { put: async (k, v) => m.set(k, v), get: async k => m.get(k), deleteAll: async () => m.clear(), setAlarm: async x => { alarm = x; }, deleteAlarm: async () => { alarm = null; } } }, { VAPID: JSON.stringify(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' })), DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: phones }) }) }) } });
  const ask = b => r.fetch(new Request('https://rest/', { method: 'POST', body: JSON.stringify({ user: 'u', ...b }) }));
  await ask({ sec: 180 }); const first = alarm; await ask({ sec: 300 }); assert.ok(alarm > first + 100000);
  await r.alarm(); assert.equal(sent.length, 2); assert.equal(sent[0].headers.ttl, '60'); await r.alarm(); assert.equal(sent.length, 2);
  await ask({ sec: 180 }); await ask({ sec: 0 }); assert.equal(alarm, null); await r.alarm(); assert.equal(sent.length, 2);
});

test('strangers are slowed down before anything touches the database', async () => {
  const env = { LIMIT: { limit: async () => ({ success: false }) } };
  for (const path of ['challenge', 'signup', 'signin']) assert.equal((await worker.fetch(new Request(`https://x.test/v1/${path}`, { method: 'POST', body: '{}' }), env)).status, 429);
});
test('coach: a person gets a fixed number of questions a day', async () => {
  let asks = null, ran = 0; const day = new Date().toISOString().slice(0, 10);
  const DB = { prepare: sql => ({ bind: (...v) => ({ first: async () => ({ id: 'u', scope: 'app', asks }), run: async () => { if (sql.startsWith('UPDATE')) asks = v[0]; } }) }) }, AI = { run: async () => { ran++; return new Response('data: {}\n\n').body; } };
  const go = () => worker.fetch(new Request('https://x.test/v1/coach', { method: 'POST', headers: { authorization: `Bearer ${'x'.repeat(43)}` }, body: JSON.stringify({ system: 'x', messages: [{ role: 'user', content: 'x' }] }) }), { DB, AI });
  for (let i = 0; i < 15; i++) assert.equal((await go()).status, 200); assert.equal((await go()).status, 429); assert.equal(ran, 15); assert.equal(asks, `${day} 15`);
  asks = '2020-01-01 15'; assert.equal((await go()).status, 200);
});

test('push: only the owner, only real push services, and the phone can read what was sealed', async t => {
  assert.equal((await call('POST', '/v1/push', { auth: narrow.widget, body: {} })).status, 403);
  const { createECDH, createHmac, createDecipheriv, createPublicKey, generateKeyPairSync, randomBytes, verify } = await import('node:crypto');
  const phoneKey = createECDH('prime256v1'), pub = phoneKey.generateKeys(), auth = randomBytes(16), sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: pub.toString('base64url'), auth: auth.toString('base64url') } };
  for (const endpoint of ['http://web.push.apple.com/a', 'https://evil.test/a', 'https://web.push.apple.com.evil.test/a', 'https://evilpush.apple.com/a', 'https://web.push.apple.com:444/a', 'x']) assert.equal((await call('POST', '/v1/push', { body: { ...sub, endpoint } })).status, 400, endpoint);
  assert.equal((await call('POST', '/v1/push', { body: { ...sub, keys: { p256dh: 'x', auth: 'y' } } })).status, 400);

  const vapid = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }), sent = []; let status = 201;
  t.mock.method(globalThis, 'fetch', async (url, o) => { sent.push({ url, ...o }); return new Response(null, { status }); });
  // the same tables as the real server, in memory
  const { DatabaseSync } = await import('node:sqlite'), sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(`${cwd}/schema.sql`, 'utf8'));
  const DB = { prepare: q => { const st = v => ({ first: async () => sql.prepare(q).get(...v) ?? null, all: async () => ({ results: sql.prepare(q).all(...v) }), run: async () => sql.prepare(q).run(...v) }); return { bind: (...v) => st(v), ...st([]) }; }, batch: l => Promise.all(l.map(x => x.run())) }, env = { DB, VAPID: JSON.stringify(vapid) };
  const app = 'a'.repeat(43), { createHash } = await import('node:crypto');
  sql.exec(`INSERT INTO users (id, created) VALUES ('u', 1); INSERT INTO tokens VALUES ('${createHash('sha256').update(app).digest('hex')}', 'u', 'app', 1)`);
  const go = () => worker.fetch(new Request('https://x.test/v1/push', { method: 'POST', headers: { authorization: `Bearer ${app}` }, body: JSON.stringify(sub) }), env), count = () => sql.prepare('SELECT count(*) n FROM pushes').get().n;
  status = 403; assert.equal((await go()).status, 502); assert.equal(count(), 0); // not promised unless it arrived
  status = 201; assert.equal((await go()).status, 200); assert.equal(count(), 1);

  const open = body => { // RFC 8291 from the phone's side
    const b = Buffer.from(body), salt = b.subarray(0, 16), from = b.subarray(21, 86), h = (k, d) => createHmac('sha256', k).update(d).digest(), one = Buffer.from([1]);
    const ikm = h(h(auth, phoneKey.computeSecret(from)), Buffer.concat([Buffer.from('WebPush: info\0'), pub, from, one])), prk = h(salt, ikm), key = h(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), one])).subarray(0, 16), iv = h(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), one])).subarray(0, 12);
    const c = createDecipheriv('aes-128-gcm', key, iv); c.setAuthTag(b.subarray(-16)); const out = Buffer.concat([c.update(b.subarray(86, -16)), c.final()]); assert.equal(out.at(-1), 2); return JSON.parse(out.subarray(0, -1));
  };
  assert.equal(open(sent.at(-1).body).tag, 'hello');
  const [, head, claim, sig] = sent.at(-1).headers.authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=[\w-]{87}$/), c = JSON.parse(Buffer.from(claim, 'base64url'));
  assert.equal(c.aud, 'https://web.push.apple.com'); assert.ok(c.exp * 1000 - Date.now() < 24 * 36e5);
  assert.ok(verify('sha256', Buffer.from(`${head}.${claim}`), { key: createPublicKey({ key: vapid, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));

  // the clock: 20:00 in Ulaanbaatar with yesterday's food and none today
  const eight = Date.parse('2027-01-05T12:00:00Z'), put = (kind, id, value, seq) => sql.prepare('INSERT INTO records VALUES (?, ?, ?, ?, ?, 1, ?)').run('u', kind, id, JSON.stringify(value), 1, seq), due = x => sql.prepare('UPDATE pushes SET due = ?').run(x);
  put('profile', 'me', { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', plan: { days: {}, sessions: {} }, baseline: {} }, 1); put('day', '2027-01-04:kg', 70, 2); put('day', '2027-01-04:kcal', 2500, 3);
  t.mock.method(Date, 'now', () => eight + 60000); due(eight); const n = sent.length;
  await worker.scheduled({}, env); assert.equal(sent.length, n + 1); assert.equal(open(sent.at(-1).body).tag, 'food');
  await worker.scheduled({}, env); assert.equal(sent.length, n + 1); // once
  due(eight - 3 * 36e5); await worker.scheduled({}, env); assert.equal(sent.length, n + 1); // too late to be useful
  due(eight); status = 410; await worker.scheduled({}, env); assert.equal(count(), 0); // turned off on the phone
});
