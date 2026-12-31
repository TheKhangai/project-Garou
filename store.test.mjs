import { toState } from './records.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createStore } from './store.js';
import { beats, clean, fromDays, isDate } from './records.js';
import { DEFAULT_PLAN } from './engine.js';

const TOKEN = 'a'.repeat(43), URL = 'https://x.test';
const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, full: false, getItem: k => m.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); m.set(k, v); }, removeItem: k => m.delete(k) }; };
const set = (id, kg = 75, date = '2026-12-28') => ({ kind: 'set', id, value: { date, ex: 'bench', kg, reps: 5, rir: 0 } });
const profile = { kind: 'profile', id: 'me', value: { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', plan: null } };
const outbox = s => Object.keys(JSON.parse(s.getItem('garou2')).outbox);

// the Worker's rules in a few lines; the real one is tested in server/worker.test.mjs
function server() {
  const rows = new Map(); let seq = 0;
  const s = { rows, down: false, calls: 0, during: null, status: 200 };
  s.fetch = async (url, { body, headers }) => {
    s.calls++; if (s.down) throw new TypeError('network');
    if (headers.authorization !== `Bearer ${TOKEN}`) return Response.json({ error: 'Token хүчингүй' }, { status: 401 });
    if (s.status !== 200) return new Response('oops', { status: s.status });
    const { since, changes } = JSON.parse(body);
    const settled = changes.map(r => { if (s.refuse?.(r)) return null; const k = r.kind + r.id; if (beats(r, rows.get(k))) rows.set(k, { ...r, at: Math.min(r.at, Date.now()), seq: ++seq }); return rows.get(k); });
    const after = [...rows.values()].filter(r => r.seq > since).sort((a, b) => a.seq - b.seq), page = after.slice(0, 3);
    const answer = Response.json({ settled, records: page, seq: page.length < after.length ? page.at(-1).seq : seq, more: page.length < after.length });
    await s.during?.(); return answer;
  };
  return s;
}
const phone = (srv, storage = memory(), more = {}) => Object.assign(createStore({ storage, fetch: srv?.fetch, delay: 1e6, ...more }), { storage });

test('put, delete and derived state', () => {
  const a = phone(); let calls = 0; const stop = a.subscribe(() => calls++);
  a.put([profile, set('s1'), { kind: 'goal', id: 'bench', value: 100 }, { kind: 'day', id: '2026-12-28:kg', value: 66 }, { kind: 'custom', id: 'c-1', value: { name: ' Туршилт ', direct: ['chest'] } }]);
  const s = a.getState();
  assert.equal(s.profile.age, new Date().getFullYear() - 2000); assert.deepEqual(s.profile.plan, DEFAULT_PLAN); assert.notEqual(s.profile.plan, DEFAULT_PLAN);
  assert.equal(s.exercises['c-1'].load, 'total'); assert.equal(s.exercises['c-1'].name, 'Туршилт'); assert.equal(s.goals.bench, 100); assert.equal(s.days['2026-12-28'].kg, 66); assert.equal(s.sets[0].id, 's1');
  a.put([{ kind: 'set', id: 's1', value: null }]); assert.equal(a.getState().sets.length, 0); assert.equal(calls, 2);
  stop(); a.put([set('s2')]); assert.equal(calls, 2);
  assert.equal(phone(null, a.storage).getState().sets[0].id, 's2'); assert.equal(a.syncStatus().state, 'off');
});

test('invalid values never get in', () => {
  const a = phone();
  for (const r of [{ kind: 'day', id: '2026-12-28:kg', value: 5 }, { kind: 'day', id: '2026-02-30:kg', value: 66 }, { kind: 'day', id: '2026-12-28:constructor', value: 1 }, { kind: 'set', id: 'x', value: { ...set('x').value, reps: 2.5 } },
    { kind: 'set', id: 'x', value: { ...set('x').value, ex: 'constructor' } }, { kind: 'constructor', id: 'x', value: 1 }, { kind: 'goal', id: 'bench', value: NaN }, { kind: 'profile', id: 'me', value: { ...profile.value, plan: { days: { 9: 'push' }, sessions: {} } } }])
    assert.throws(() => a.put([set('ok'), r]), /буруу/, JSON.stringify(r));
  assert.equal(a.getState().sets.length, 0); assert.equal(isDate('2028-02-29'), true);
  assert.equal('age' in clean({ ...profile, value: { ...profile.value, age: 3, junk: 1 } }), false);
});

test('two phones: newest wins, deletion travels, paging', async () => {
  const srv = server(), a = phone(srv), b = phone(srv);
  a.put([1, 2, 3, 4, 5, 6, 7].map(i => set('s' + i)));
  await a.connect(URL, TOKEN); await b.connect(URL + '/', TOKEN);
  assert.equal(b.getState().sets.length, 7); assert.deepEqual(outbox(a.storage), []); assert.equal(b.syncStatus().state, 'idle'); assert.ok(b.syncStatus().at);
  a.put([set('s1', 80)]); await new Promise(r => setTimeout(r, 5)); b.put([set('s1', 90), { kind: 'set', id: 's2', value: null }]);
  await b.sync(); await a.sync(); await b.sync();
  for (const p of [a, b]) { assert.equal(p.getState().sets.find(s => s.id === 's1').kg, 90); assert.equal(p.getState().sets.length, 6); }
});

test('offline: nothing lost, sent later', async () => {
  const srv = server(), a = phone(srv); await a.connect(URL, TOKEN);
  srv.down = true; a.put([set('s1')]); await a.sync();
  assert.equal(a.syncStatus().state, 'offline'); assert.deepEqual(outbox(a.storage), ['set:s1']);
  srv.down = false; srv.status = 500; await a.sync(); assert.equal(a.syncStatus().state, 'error'); assert.deepEqual(outbox(a.storage), ['set:s1']);
  srv.status = 200; const again = phone(srv, a.storage); await again.sync(); // app was closed in between
  assert.equal(srv.rows.size, 1); assert.deepEqual(outbox(a.storage), []);
});

test('an edit made while the request is on its way survives', async () => {
  const srv = server(), a = phone(srv); await a.connect(URL, TOKEN);
  a.put([set('s1', 75)]);
  srv.during = () => { srv.during = null; a.put([set('s1', 80), set('s2')]); };
  await a.sync(); assert.equal(a.getState().sets.find(s => s.id === 's1').kg, 80); assert.deepEqual(outbox(a.storage).sort(), ['set:s1', 'set:s2']);
  await a.sync(); assert.equal(srv.rows.get('sets1').value.kg, 80); assert.deepEqual(outbox(a.storage), []);
});

test('phone clock ahead or behind does not swallow a later edit', async () => {
  const srv = server(); let t = Date.now() + 36e5; const a = phone(srv, memory(), { now: () => t }); await a.connect(URL, TOKEN);
  a.put([set('s1', 75)]); await a.sync(); t -= 72e5; a.put([set('s1', 80)]); await a.sync();
  assert.equal(srv.rows.get('sets1').value.kg, 80); assert.deepEqual(outbox(a.storage), []);
});

test('a record the server refuses stays on the phone and does not block the others', async () => {
  const srv = server(), a = phone(srv); srv.refuse = r => r.id === 's1'; a.put([set('s1'), set('s2')]); await a.connect(URL, TOKEN);
  assert.equal(a.syncStatus().state, 'error'); assert.equal(a.getState().sets.length, 2); assert.deepEqual(outbox(a.storage), ['set:s1']); assert.equal(srv.rows.size, 1);
});

test('two tabs do not overwrite each other', () => {
  const events = new EventTarget(), storage = memory(), a = phone(null, storage), b = phone(null, storage, { events });
  a.put([set('s1')]); b.put([set('s2')]); a.put([set('s3')]);
  assert.equal(phone(null, storage).getState().sets.length, 3); assert.equal(b.getState().sets.length, 2);
  events.dispatchEvent(Object.assign(new Event('storage'), { key: 'garou2' })); assert.equal(b.getState().sets.length, 3);
});

test('full phone: throws, keeps what was there', () => {
  const a = phone(); a.put([set('s1')]); a.storage.full = true;
  assert.throws(() => a.put([set('s2')]), /санах ой дүүрсэн/); assert.equal(a.getState().sets.length, 1);
  a.storage.full = false; a.put([set('s3')]); assert.deepEqual(a.getState().sets.map(s => s.id), ['s1', 's3']);
});

test('corrupt storage is set aside, not destroyed', () => {
  for (const text of ['{"v":2,"rec', '{"v":2,"records":{"a":1}}', '[]']) {
    const a = phone(null, memory({ garou2: text })); assert.equal(a.getState().sets.length, 0); assert.match(a.syncStatus().message, /Эвдэрсэн/);
    a.put([set('s1')]); assert.equal(phone(null, a.storage).getState().sets.length, 1);
    assert.ok([...a.storage.m].some(([k, v]) => k.startsWith('garou2-broken') && v === text));
  }
  const odd = phone(null, memory({ garou2: JSON.stringify({ v: 2, records: { 'set:s1': { value: { kg: 'x' }, at: 1 }, 'day:2026-12-28:kg': { value: 66, at: 1 } }, outbox: {} }) }));
  assert.deepEqual([odd.getState().sets.length, odd.getState().days['2026-12-28'].kg], [0, 66]);
});

test('backup: round trip, bad files, deleted things come back', () => {
  const a = phone(); a.put([profile, set('s1'), { kind: 'day', id: '2026-12-28:kg', value: 66 }]);
  const file = a.exportBackup(), b = phone(); assert.deepEqual(b.importBackup(file), { days: 1, sets: 1 }); assert.deepEqual(b.getState(), a.getState());
  assert.deepEqual(b.importBackup(file), { days: 0, sets: 0 });
  b.put([{ kind: 'set', id: 's1', value: null }, { kind: 'day', id: '2026-12-28:kg', value: 70 }]); b.importBackup(file);
  assert.equal(b.getState().sets.length, 1); assert.equal(b.getState().days['2026-12-28'].kg, 70);
  for (const bad of ['', '{', 'null', '[]', '{"v":2}', '{"v":3,"records":[]}', '{"v":2,"records":[null,{"kind":"set","id":"__proto__","value":{}}]}']) assert.throws(() => b.importBackup(bad), /Нөөц/, bad);
});

test('private/start.json imports', { skip: !existsSync(new globalThis.URL('private/start.json', import.meta.url)) }, () => {
  const a = phone(); assert.deepEqual(a.importBackup(readFileSync(new globalThis.URL('private/start.json', import.meta.url), 'utf8')), { days: 1, sets: 0 });
  assert.ok(a.getState().profile.baseline.bench); assert.deepEqual(a.getState().profile.plan, DEFAULT_PLAN);
});

test('v1 data moves over once and stays where it was', () => {
  const v1 = JSON.stringify({ profile: { sex: 'm', born: 2000, height: 175, goalKg: 80, mode: 'gain', age: 26 }, days: { '2026-12-28': { kg: 66, kcal: 2500, junk: 1 } }, custom: { 'c-1': { name: 'X', direct: ['chest'], indirect: [], range: [6, 10], bw: 0 } }, sets: [set('b').value, { id: 'a', ...set('a').value, ex: 'c-1' }] });
  const storage = memory({ garou: v1 }), a = phone(null, storage), s = a.getState();
  assert.deepEqual(s.days['2026-12-28'], { kg: 66, kcal: 2500 }); assert.equal(s.sets.length, 1); assert.equal(s.profile.height, 175); assert.equal(storage.getItem('garou'), v1);
  a.put([{ kind: 'set', id: 'a', value: null }]); assert.equal(phone(null, storage).getState().sets.length, 0);
});

test('Health import fills and refreshes, never replaces what was typed', () => {
  const a = phone(), kg = v => a.importHealth(`WEIGHT\n2026-12-28\n${v}`), now = () => a.getState().days['2026-12-28']?.kg;
  kg(66); assert.equal(now(), 66); kg(67); assert.equal(now(), 67);
  a.put([{ kind: 'day', id: '2026-12-28:kg', value: 65 }]); kg(68); assert.equal(now(), 65);
  a.put([{ kind: 'day', id: '2026-12-28:kg', value: null }]); kg(68); assert.equal(now(), undefined);
  assert.throws(() => a.importHealth('hello'), /Shortcut/);
  const days = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(i => [`2026-12-0${i}`, { kcal: 2000, kg: 66 }]));
  assert.deepEqual([fromDays(days, true).length, fromDays(days, false).length], [15, 16]);
});

test('connect refuses a bad address or token; disconnect keeps the data', async () => {
  const srv = server(), a = phone(srv); a.put([set('s1')]);
  await assert.rejects(a.connect('http://x.test', TOKEN), /https/); await assert.rejects(a.connect('abc', TOKEN), /хаяг/); await assert.rejects(a.connect(URL, 'b'.repeat(43)), /Token/); await assert.rejects(a.token('widget'), /серверт/);
  assert.equal(a.syncStatus().state, 'off'); await a.connect(URL, TOKEN); assert.ok(!a.exportBackup().includes(TOKEN));
  a.disconnect(); assert.equal(a.getState().sets.length, 1); assert.equal(a.syncStatus().state, 'off');
});

test('editing a set keeps its place in the day', () => {
  const s = toState([{ kind: 'set', id: 'a', at: 9, value: { date: '2026-12-31', ex: 'bench', kg: 70, reps: 6, rir: 0, t: 1 } }, { kind: 'set', id: 'b', at: 2, value: { date: '2026-12-31', ex: 'bench', kg: 70, reps: 5, rir: 0, t: 2 } }]);
  assert.deepEqual(s.sets.map(x => x.id), ['a', 'b']);
});
