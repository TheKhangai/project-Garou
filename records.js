// The one definition of a valid record. Phone and server both use it, so neither can store what the other refuses.
import { SUMMED, LIMITS, MUSCLES, EXERCISES, SESSIONS, DEFAULT_PLAN } from './engine.js';

const num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const int = (v, lo, hi) => Number.isInteger(v) && num(v, lo, hi);
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isEx = id => typeof id === 'string' && (Object.hasOwn(EXERCISES, id) || /^c-[\w-]{1,64}$/.test(id));
const muscles = (a, min) => Array.isArray(a) && a.length >= min && a.length <= 15 && a.every(m => Object.hasOwn(MUSCLES, m));
const LAST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function isDate(s) { // by hand: Date is ten times slower and this runs for every record
  if (typeof s !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(s)) return false;
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8);
  return d >= 1 && d <= LAST[m - 1] && (m !== 2 || d < 29 || y % 4 === 0);
}

function cleanPlan(p) {
  if (!obj(p) || !obj(p.days) || !obj(p.sessions)) return;
  const days = Object.entries(p.days).filter(([, s]) => s !== null), sessions = Object.entries(p.sessions);
  if (!days.every(([d, s]) => /^[0-6]$/.test(d) && Object.hasOwn(SESSIONS, s))) return;
  if (!sessions.every(([s, items]) => Object.hasOwn(SESSIONS, s) && Array.isArray(items) && items.length <= 20 && items.every(i => isEx(i?.ex) && int(i.sets, 1, 20)))) return;
  return { days: Object.fromEntries(days), sessions: Object.fromEntries(sessions.map(([s, items]) => [s, items.map(({ ex, sets }) => ({ ex, sets }))])) };
}

const KINDS = {
  day: {
    id: id => { const [date, field, more] = id.split(':'); return more === undefined && isDate(date) && Object.hasOwn(LIMITS, field); },
    value: (v, id) => num(v, ...LIMITS[id.split(':')[1]]) ? v : undefined,
  },
  set: {
    id: id => /^[\w-]{1,64}$/.test(id),
    value: v => obj(v) && isDate(v.date) && isEx(v.ex) && num(v.kg, 0, 1000) && int(v.reps, 1, 100) && num(v.rir, 0, 10)
      ? { date: v.date, ex: v.ex, kg: v.kg, reps: v.reps, rir: v.rir, ...(int(v.t, 1, 1e14) && { t: v.t }) } : undefined, // t: when it was first logged, keeps the order after an edit
  },
  custom: {
    id: id => id.startsWith('c-') && isEx(id),
    value: v => {
      if (!obj(v) || typeof v.name !== 'string' || !v.name.trim()) return;
      const { direct, indirect = [], range = [6, 10], bw = 0, load = 'total', reps = 'other', smith, club } = v;
      if (!muscles(direct, 1) || !muscles(indirect, 0) || !Array.isArray(range) || range.length !== 2 || !int(range[0], 1, 50) || !int(range[1], range[0], 50)) return;
      if (!num(bw, 0, 1) || !['total', 'side', 'hand'].includes(load) || !['press', 'legpress', 'other'].includes(reps)) return;
      return { name: v.name.trim().slice(0, 60), direct, indirect, range, bw, load, reps, ...(smith === true && { smith }), ...(club === true && { club }) };
    },
  },
  cardio: { // speed: km/h on the treadmill, steps a minute on the stairs
    id: id => /^[\w-]{1,64}$/.test(id),
    value: v => obj(v) && isDate(v.date) && ['treadmill', 'stairs'].includes(v.type) && num(v.min, 1, 300) && (v.type === 'stairs' ? num(v.speed, 10, 200) : num(v.speed, 1, 25) && num(v.incline, 0, 40))
      ? { date: v.date, type: v.type, min: v.min, speed: v.speed, ...(v.type === 'treadmill' && { incline: v.incline }) } : undefined,
  },
  goal: { id: isEx, value: v => num(v, 0.5, 1000) ? v : undefined },
  profile: {
    id: id => id === 'me',
    value: v => {
      if (!obj(v) || !['m', 'f'].includes(v.sex) || !['gain', 'hold', 'cut'].includes(v.mode)) return;
      const { smithBar = 0, plan = null, baseline = {}, macro } = v;
      if (macro !== undefined && !(obj(macro) && num(macro.p, 0.3, 2) && num(macro.f, 0.1, 1.5))) return;
      if (!int(v.born, 1900, new Date().getFullYear() - 18) || !num(v.height, 120, 230) || !num(v.goalKg, 35, 250) || !num(smithBar, 0, 50)) return;
      if (!obj(baseline) || !Object.entries(baseline).every(([ex, b]) => isEx(ex) && num(b?.kg, 0, 1000) && int(b.reps, 1, 100)) || Object.keys(baseline).length > 200) return;
      const p = plan && cleanPlan(plan); if (p === undefined) return;
      return { sex: v.sex, born: v.born, height: v.height, goalKg: v.goalKg, mode: v.mode, smithBar, plan: p, ...(macro && { macro: { p: macro.p, f: macro.f } }),
        baseline: Object.fromEntries(Object.entries(baseline).map(([ex, { kg, reps }]) => [ex, { kg, reps }])) };
    },
  },
};

// The value with only known fields, null for a deletion, undefined when the record is not valid.
export function clean(r) {
  if (!obj(r) || typeof r.id !== 'string' || typeof r.kind !== 'string' || !Object.hasOwn(KINDS, r.kind) || !KINDS[r.kind].id(r.id)) return;
  return r.value === null ? null : KINDS[r.kind].value(r.value, r.id);
}

// Conflict rule: a value typed (or deleted) by hand always beats an imported one, otherwise the newest wins. The Worker's SQL says the same.
const byHand = r => r.src !== 'import';
export const beats = (a, b) => !b || (byHand(a) === byHand(b) ? a.at > b.at : byHand(a));

// Shortcut's "last 30 days" starts at this hour of the first day, so that day's sums are partial and would replace full ones.
export function fromDays(days, dropPartial) {
  const dates = Object.keys(days).filter(isDate).sort(), partial = dropPartial && dates.length > 7 ? dates[0] : null;
  return dates.flatMap(d => Object.entries(days[d]).filter(([k]) => d !== partial || !SUMMED.has(k))
    .map(([k, value]) => ({ kind: 'day', id: `${d}:${k}`, value, src: 'import' }))).filter(r => clean(r) !== undefined);
}

// Records -> the State the engine takes. Anything invalid is left out, not repaired.
// partial: days whose food was last imported before 20:00 of that same day, so dinner may be missing
export function toState(records, offset = -new Date().getTimezoneOffset()) {
  const s = { days: {}, partial: {}, cardio: [], sets: [], exercises: { ...EXERCISES }, goals: {}, profile: null };
  for (const r of [...records].sort((a, b) => a.at - b.at)) {
    const v = clean(r); if (v === null || v === undefined) continue;
    if (r.kind === 'day') { const [date, field] = r.id.split(':'); (s.days[date] ||= {})[field] = v;
      if (field === 'kcal' && r.src === 'import') { const at = new Date(r.at + offset * 60000).toISOString(); if (at.slice(0, 10) === date && +at.slice(11, 13) < 20) s.partial[date] = true; } }
    if (r.kind === 'set') s.sets.push({ id: r.id, t: r.at, ...v });
    if (r.kind === 'cardio') s.cardio.push({ id: r.id, ...v });
    if (r.kind === 'custom') s.exercises[r.id] = v;
    if (r.kind === 'goal') s.goals[r.id] = v;
    if (r.kind === 'profile') s.profile = { ...v, age: new Date(Date.now() + offset * 60000).getUTCFullYear() - v.born, plan: v.plan || structuredClone(DEFAULT_PLAN) };
  }
  s.sets.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.t - b.t);
  return s;
}
