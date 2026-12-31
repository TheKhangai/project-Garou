// End to end against the real Worker and a local D1 in a temporary folder: npm's wrangler is fetched by npx on first use.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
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
  dev = spawn('npx', ['--yes', 'wrangler', 'dev', '--local', '--port', PORT, '--persist-to', dir], { cwd, env, detached: true, stdio: 'ignore' });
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
  assert.equal((await send(narrow.ingest)).status, 401); assert.notEqual((await call('GET', '/v1/widget', { auth: narrow.widget })).status, 401); narrow.ingest = fresh.ingest;
  assert.equal((await call('POST', '/v1/tokens?scope=app')).status, 400);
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
  assert.deepEqual((await get()).json.lift, { name: 'Pec deck fly', kg: 45, reps: 9 });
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
  const { DatabaseSync } = await import('node:sqlite'), { readFileSync } = await import('node:fs');
  const db = new DatabaseSync(':memory:'); db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  const sql = readFileSync(new URL('worker.js', import.meta.url), 'utf8').match(/`(SELECT c\.key[^`]+)`/)[1];
  const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all('u', '[]').map(x => x.detail).join('\n');
  if (!/user_id=\? AND kind=\? AND id=\?/.test(plan)) throw new Error(plan);
});
