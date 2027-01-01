// Phone first: every change is saved here at once, the server only gets a copy. See ARCHITECTURE.md.
import { parseHealth, parseCronometer } from './engine.js';
import { clean, beats, fromDays, toState } from './records.js';

const KEY = 'garou2', V1 = 'garou', BATCH = 200;
const EMPTY = () => ({ v: 2, records: {}, outbox: {}, since: 0, server: null, syncedAt: null });
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const keyOf = r => `${r.kind}:${r.id}`;
const unpack = (key, r) => { const i = key.indexOf(':'); return { kind: key.slice(0, i), id: key.slice(i + 1), ...r }; };
const pack = ({ value, at, src }) => ({ value, at, ...(src === 'import' && { src }) });
const fail = (message, more) => Object.assign(new Error(message), more);

// at 1, 2, 3...: older than any real edit, order kept
function fromV1(b) {
  if (!obj(b?.days) || !Array.isArray(b.sets)) throw new Error('Нөөц файл биш байна.');
  return [
    ...Object.entries(b.days).flatMap(([d, v]) => Object.entries(v || {}).map(([k, value]) => ({ kind: 'day', id: `${d}:${k}`, value, src: 'import' }))),
    ...Object.entries(b.custom || {}).map(([id, value]) => ({ kind: 'custom', id, value })),
    ...b.sets.filter(obj).map(({ id, ...value }) => ({ kind: 'set', id, value })),
    ...(b.profile ? [{ kind: 'profile', id: 'me', value: b.profile }] : []),
  ].map((r, i) => ({ ...r, at: i + 1 }));
}

// shortcut: localStorage holds about 5 MB, some three or more years of logging; move the records to IndexedDB before that
export function createStore({ storage, events, fetch = (...a) => globalThis.fetch(...a), now = Date.now, delay = 1000 }) {
  let db, raw, state, running = null, again = false, timer, phase = 'idle', message = '';
  const listeners = new Set(), emit = () => listeners.forEach(fn => fn());
  const set = (p, m = '') => { phase = p; message = m; emit(); };

  function load() {
    const text = storage.getItem(KEY);
    if (db && text === raw) return;
    raw = text; state = null; db = EMPTY();
    if (text === null) return;
    try {
      const x = JSON.parse(text);
      if (x?.v !== 2 || !obj(x.records) || !Object.values(x.records).every(obj)) throw 0;
      db = { ...x, outbox: obj(x.outbox) ? x.outbox : {}, since: Number.isSafeInteger(x.since) ? x.since : 0, server: obj(x.server) ? x.server : null };
    } catch { // keep the unreadable text, start clean
      storage.removeItem(KEY); storage.setItem(`${KEY}-broken-${now()}`, text); raw = null;
      phase = 'error'; message = 'Утсан дээрх датаг уншиж чадсангүй. Эвдэрсэн хуулбарыг нь устгаагүй. Серверт дахин холбогдох эсвэл нөөцөө сэргээнэ үү.';
    }
  }

  // Reads storage again before every change, so a second open tab never overwrites the first. fn returns true if records changed.
  function change(fn) {
    load();
    const changed = fn(db), text = JSON.stringify(db);
    try { storage.setItem(KEY, text); }
    catch { db = null; load(); throw new Error('Утасны санах ой дүүрсэн тул хадгалж чадсангүй. Нөөцөө татаж ав.'); }
    raw = text; if (changed) state = null;
    emit();
  }

  function write(list) {
    if (!list.length) return;
    change(db => {
      for (const r of list) {
        const k = keyOf(r);
        db.records[k] = pack({ ...r, at: Math.max(now(), (db.records[k]?.at || 0) + 1) }); // later than what it replaces, even if the clock went back
        if (db.server) db.outbox[k] = 1;
      }
      return true;
    });
    if (db.server) later(delay);
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); timer.unref?.(); };

  function put(list) {
    const ready = list.map(({ kind, id, value }) => ({ kind, id, value: clean({ kind, id, value }) }));
    if (ready.some(r => r.value === undefined)) throw new Error('Оруулсан утга буруу байна. Тоогоо шалгаад дахин оролд.');
    write(ready);
  }

  function importDays(parsed, dropPartial) {
    load();
    write(fromDays(parsed.days, dropPartial).filter(r => { const old = db.records[keyOf(r)]; return !old || (old.src === 'import' && old.value !== r.value); }));
    return parsed;
  }

  // ---------- backup ----------
  function exportBackup() {
    load();
    return JSON.stringify({ v: 2, records: Object.entries(db.records).filter(([, r]) => r.value !== null).map(([k, r]) => unpack(k, r)) });
  }

  function importBackup(text) {
    let b; try { b = JSON.parse(text); } catch { throw new Error('Нөөц файл биш байна.'); }
    const list = (b?.v === 2 && Array.isArray(b.records) ? b.records : fromV1(b))
      .map(r => ({ ...r, value: clean(r) })).filter(r => r.value !== undefined && r.value !== null);
    if (!list.length) throw new Error('Нөөц файлд сэргээх дата алга.');
    const days = new Set(); let sets = 0;
    change(db => {
      for (const r of list) {
        const k = keyOf(r), old = db.records[k], deleted = old?.value === null;
        r.at = Number.isSafeInteger(r.at) && r.at > 0 ? Math.min(r.at, now()) : 1; // no time given: anything already here is newer
        if (deleted) { r.at = Math.max(now(), old.at + 1); delete r.src; } // restoring a backup is asking for the deleted things back
        else if (!beats(r, old)) continue;
        db.records[k] = pack(r); if (db.server) db.outbox[k] = 1;
        if (r.kind === 'day') days.add(r.id.slice(0, 10));
        if (r.kind === 'set') sets++;
      }
      return true;
    });
    if (db.server) later(delay);
    return { days: days.size, sets };
  }

  // ---------- sync ----------
  async function api(server, method, path, body, wait = 20000, lost = 'Сервертэй холбогдож чадсангүй. Өөрчлөлтүүд утсанд хадгалагдсан, дараа өөрөө илгээнэ.') {
    let res, j;
    try {
      res = await fetch(server.url + path, { method, headers: { authorization: `Bearer ${server.token}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(wait) });
      j = await res.json().catch(e => { if (e instanceof SyntaxError) return null; throw e; });
    } catch { throw fail(lost, { phase: 'offline', retry: true }); }
    if (!res.ok || !obj(j)) throw fail(typeof j?.error === 'string' ? j.error : `Сервер алдаа өглөө (${res.status}). Дараа дахин оролдоно.`, { retry: res.status === 429 || res.status >= 500 });
    return j;
  }

  async function exchange() {
    load();
    const { server } = db, todo = Object.keys(db.outbox); let refused = 0, more;
    if (!server) return;
    do {
      const sent = todo.splice(0, BATCH).filter(k => db.records[k]).map(k => unpack(k, db.records[k]));
      const res = await api(server, 'POST', '/v1/sync', { since: db.since, offset: -new Date(now()).getTimezoneOffset(), changes: sent });
      if (!Array.isArray(res.settled) || res.settled.length !== sent.length || !Array.isArray(res.records) || !Number.isSafeInteger(res.seq)) throw fail('Серверийн хариу танигдсангүй.', { retry: true });
      const good = r => obj(r) && clean(r) !== undefined && Number.isSafeInteger(r.at);
      change(db => {
        if (db.server?.token !== server.token || db.server.url !== server.url) return; // disconnected or moved meanwhile
        let changed = false;
        const take = (k, r) => { changed ||= JSON.stringify(db.records[k]?.value) !== JSON.stringify(r.value); db.records[k] = pack(r); };
        sent.forEach((s, i) => {
          const k = keyOf(s), r = res.settled[i];
          if (!good(r) || keyOf(r) !== k) refused++;
          else if (db.records[k]?.at === s.at) { take(k, r); delete db.outbox[k]; } // edited during the request: stays in the outbox
        });
        for (const r of res.records) if (good(r) && !(keyOf(r) in db.outbox) && !beats(db.records[keyOf(r)] || { src: 'import', at: 0 }, r)) take(keyOf(r), r);
        db.since = Math.max(db.since, res.seq); db.syncedAt = now();
        return changed;
      });
      more = res.more === true;
    } while ((todo.length || more) && db.server?.token === server.token);
    if (refused) throw fail(`Сервер ${refused} бичлэгийг хүлээж авсангүй. Утсан дээр чинь хэвээрээ байгаа.`);
  }

  function sync() {
    if (!db.server) return Promise.resolve();
    again = true;
    return running ||= (async () => {
      clearTimeout(timer); set('syncing');
      try { while (again) { again = false; await exchange(); } set('idle'); }
      catch (e) { set(e.phase || 'error', e.message); if (e.retry) later(60000); }
      finally { running = null; if (again) sync(); }
    })();
  }

  async function connect(url, token) {
    let u; try { u = new URL(String(url).trim()); } catch { throw new Error('Серверийн хаяг буруу байна.'); }
    if (u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) throw new Error('Серверийн хаяг https:// гэж эхлэх ёстой.');
    const server = { url: u.origin, token: String(token).trim() };
    if (!/^[\w-]{20,200}$/.test(server.token)) throw new Error('Token буруу байна. Бүтнээр нь хуулж тавина уу.');
    await api(server, 'POST', '/v1/sync', { since: Number.MAX_SAFE_INTEGER, changes: [] });
    change(db => { Object.assign(db, { server, since: 0, syncedAt: null, outbox: Object.fromEntries(Object.keys(db.records).map(k => [k, 1])) }); });
    await sync();
  }
  function disconnect() {
    clearTimeout(timer); change(db => { Object.assign(db, { server: null, since: 0, syncedAt: null, outbox: {} }); }); set('idle');
  }
  const connected = () => { if (!db.server) throw new Error('Эхлээд серверт холбогдоно уу.'); return db.server; };

  // ---------- start ----------
  load();
  if (raw === null && storage.getItem(V1)) {
    let old = []; try { old = fromV1(JSON.parse(storage.getItem(V1))); } catch { /* unreadable: v1 stays where it is */ }
    try { change(db => { for (const r of old) { const value = clean(r); if (value) db.records[keyOf(r)] = pack({ ...r, value }); } return true; }); }
    catch (e) { set('error', e.message); }
  }
  events?.addEventListener('online', () => sync());
  events?.addEventListener('visibilitychange', () => { if (events.document?.visibilityState !== 'hidden' || Object.keys(db.outbox).length) sync(); });
  events?.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); emit(); } });
  sync();

  return {
    getState() {
      state ||= toState(Object.entries(db.records).map(([k, r]) => unpack(k, r)));
      if (state.profile) state.profile.age = new Date(now()).getFullYear() - state.profile.born;
      return state;
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    put, exportBackup, importBackup, sync, connect, disconnect,
    importHealth: text => importDays(parseHealth(text), true),
    importCronometer: text => importDays(parseCronometer(text), false),
    syncStatus: () => ({ state: db.server ? phase : 'off', at: db.syncedAt, message, url: db.server?.url || null }),
    appToken: () => connected().token, // only to add Face ID to this account
    async token(scope) { return (await api(connected(), 'POST', `/v1/tokens?scope=${scope}`))[scope]; }, // the old widget token stops working, the last Shortcut code stays good once more
rest: (sec, next) => api(connected(), 'POST', '/v1/rest', { sec, next }, 8000), // rings this account's phones after that many seconds, 0 = not any more
    push: sub => api(connected(), 'POST', '/v1/push', sub), // this phone wants notifications
    async coach(body) { // the open answer; the reader is in coach.js
      const server = connected(); let res;
      try { res = await fetch(`${server.url}/v1/coach`, { method: 'POST', headers: { authorization: `Bearer ${server.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) }); } catch { throw new Error('AI-тай холбогдож чадсангүй. Интернэтээ шалгаад дахин асуугаарай.'); }
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'AI хариулсангүй. Дахин оролдоно уу.');
      return res;
    },
    health: () => Object.entries(db.records).reduce((o, [k, r]) => { if (r.src === 'import' && k.startsWith('day:') && r.value !== null) { const [, d, f] = k.split(':'); if (!(o[f] > d)) o[f] = d; } return o; }, {}), // last day each kind of Health data arrived for
    healthAt: () => Object.entries(db.records).reduce((t, [k, r]) => r.src === 'import' && k.startsWith('day:') ? Math.max(t, r.at) : t, 0),
    async deleteServerData() { await api(connected(), 'DELETE', '/v1/me'); disconnect(); },
  };
}

const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) }; };
const browser = typeof document !== 'undefined';
if (browser) navigator.storage?.persist?.();
export const { getState, subscribe, put, importHealth, importCronometer, exportBackup, importBackup, sync, syncStatus, connect, disconnect, token, appToken, push, rest, coach, health, healthAt, deleteServerData } =
  createStore(browser ? { storage: localStorage, events: window } : { storage: memory() });
