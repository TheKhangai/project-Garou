import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './engine.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} ±${tol}`);
const profile = { sex: 'm', age: 22, height: 175, mode: 'gain', goalKg: 75 };
let seed = 1; const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647 - 0.5) * 2;

// a person whose true expenditure we know, with water noise on the scale and noisy eating
export function person({ tdee = 2800, eat = 2600, kg = 70, n = 60, today = '2026-12-31' } = {}) {
  const days = {}; let w = kg;
  for (let i = n; i >= 0; i--) {
    const kcal = eat + rnd() * 400;
    days[E.addDays(today, -i)] = { kg: w + rnd() * 0.7, kcal, protein: 130, sleep: 7.5, steps: 8000, fat: 18 + rnd() };
    w += (kcal - tdee) / E.density(w * 0.18);
  }
  return { days, sets: [], profile, exercises: E.EXERCISES };
}

test('recovers the true expenditure for eaters above and below it', () => {
  for (const [tdee, eat] of [[2800, 2600], [2400, 2900], [3200, 3200], [2100, 2300]]) {
    const errs = Array.from({ length: 30 }, () => { const a = E.analyse(person({ tdee, eat }), '2026-12-31'); return [a.tdee - tdee, a.tdeeSe]; });
    near(E.mean(errs.map(e => e[0])), 0, 130, `bias at ${tdee}`);
    assert.ok(errs.filter(e => Math.abs(e[0]) < 2 * e[1]).length >= 25, 'stated error covers the truth');
  }
});

test('half-logged days are left out', () => {
  const p = person({ eat: 2800 });
  for (const i of [3, 9, 15]) p.days[E.addDays('2026-12-31', -i)].kcal = 400;
  const a = E.analyse(p, '2026-12-31');
  assert.equal(a.skippedDays, 3); near(a.kcal, 2800, 150);
});

test('too little data gives the formula, not a claim', () => {
  const a = E.analyse({ days: { '2026-12-31': { kg: 70 } }, sets: [], profile, exercises: E.EXERCISES }, '2026-12-31');
  assert.equal(a.measured, false); assert.ok(a.tdee > 2000 && a.tdee < 3200);
  assert.equal(E.analyse({ days: {}, sets: [], profile, exercises: {} }, '2026-12-31').empty, true);
});

test('undereating in a gain phase is called out and the target closes the gap', () => {
  const a = E.analyse(person({ tdee: 2900, eat: 2500 }), '2026-12-31');
  assert.equal(a.findings.find(f => f.area === 'energy').title, 'Хоол дутаж байна');
  assert.ok(a.targetKcal > a.tdee && a.habit.reach === null && a.plan.reach > 0);
});

test('a cut never goes below 500 kcal deficit or resting expenditure', () => {
  const p = person({ kg: 110 }); p.profile = { ...profile, mode: 'cut', goalKg: 90 };
  const a = E.analyse(p, '2026-12-31');
  assert.ok(a.targetKcal >= a.tdee - 500.01);
});

test('growth curve matches the published tiers', () => {
  [[4, 2.05], [10, 4.1], [18.5, 6.15], [29.25, 8.2]].forEach(([s, g]) => near(E.growth(s), g, 0.2));
});

test('fractional sets, easy sets ignored', () => {
  const s = (ex, rir) => ({ ex, rir, date: '2026-12-30', kg: 60, reps: 8 });
  const v = E.volume([s('bench', 1), s('bench', 0), s('pushdown', 1), s('bench', 6)], E.EXERCISES, '2026-12-25', '2026-12-31');
  assert.deepEqual([v.chest, v.triceps, v.fdelt, v.quads], [2, 2, 1, 0]);
});

test('double progression', () => {
  const s = (reps, kg = 80) => [{ ex: 'bench', date: '2026-12-28', kg, reps, rir: 1 }], ex = E.EXERCISES.bench;
  let t = E.nextTarget(s(7), 'bench', ex, '2026-12-31'); assert.deepEqual([t.kg, t.reps], [80, 8]);
  t = E.nextTarget(s(9), 'bench', ex, '2026-12-31'); assert.deepEqual([t.kg, t.reps], [82.5, 7]);
  assert.equal(E.nextTarget([], 'bench', ex, '2026-12-31'), null);
  for (const x of [E.nextTarget([{ ...s(2, 90)[0], rir: 0 }], 'bench', ex, '2026-12-31'), E.nextTarget([], 'bench', ex, '2026-12-31', { kg: 90, reps: 2 })]) { // a heavy double becomes a set inside the range, no harder than it was
    assert.equal(x.reps, 5); assert.ok(x.eased && x.kg < 90 && x.kg % 2.5 === 0); assert.equal(x.rir, 1); assert.ok(E.e1rm(x, ex, {}) <= E.e1rm({ kg: 90, reps: 2, rir: 0 }, ex, {}) + 1e-9); }
});

test('Health text from the Shortcut', () => {
  const { days } = E.parseHealth(`WEIGHT
2026-12-29T07:00:00+08:00
2026-12-30T07:00:00+08:00
72,5 kg
160 lb
FAT
2026-12-30
0.18
KCAL
2026-12-29
2026-12-30
2,650 kcal
2700.4
PROTEIN
STEPS
2026-12-30
9,120 count
SLEEP
2026-12-29T23:00:00+08:00
2026-12-30T01:00:00+08:00
2026-12-30T00:30:00+08:00
2026-12-29T22:30:00+08:00
2026-12-30T01:00:00+08:00
2026-12-30T06:30:00+08:00
2026-12-30T02:00:00+08:00
2026-12-30T07:00:00+08:00
Core
REM
Deep
In Bed`);
  assert.equal(days['2026-12-29'].kg, 72.5); near(days['2026-12-30'].kg, 72.57, 0.01);
  assert.equal(days['2026-12-30'].fat, 18); assert.equal(days['2026-12-29'].kcal, 2650);
  assert.equal(days['2026-12-30'].steps, 9120); assert.equal(days['2026-12-30'].sleep, 7.5);
  assert.throws(() => E.parseHealth('hello')); assert.throws(() => E.parseHealth('WEIGHT\n12/30/26\n70'));
});

test('a stalled lift is reported, a growing one is not', () => {
  const p = person({ tdee: 2500, eat: 2750 });
  for (let i = 40; i > 0; i -= 4) for (const [ex, kg] of [['bench', 80], ['squat', 100 + (40 - i) * 0.4]])
    p.sets.push({ id: ex + i, ex, date: E.addDays('2026-12-31', -i), kg, reps: 6 + (i % 8 ? 1 : 0), rir: 1 });
  const f = E.analyse(p, '2026-12-31').findings.find(f => f.area === 'progress');
  assert.match(f.detail, /Bench/); assert.doesNotMatch(f.detail, /Squat/);
});

test('template lines left unfilled are skipped', () => {
  const { days } = E.parseHealth('WEIGHT\n2026-12-30\n70\nWAIST\n‹Waist: Start Date›\n‹Waist: Value›');
  assert.deepEqual(days, { '2026-12-30': { kg: 70 } });
});

test('Cronometer CSV', () => {
  const { days } = E.parseCronometer('Date,Energy (kcal),"Protein (g)","Fat, x"\n2026-12-30,2500.5,140,"a,b"\n2026-12-31,0,0,x\n');
  assert.deepEqual(days, { '2026-12-30': { kcal: 2500.5, protein: 140 } });
  assert.throws(() => E.parseCronometer('a,b\n1,2'));
});

test('1RM follows the published repetition table', () => {
  const b = E.EXERCISES.bench, r = (kg, reps, ex = b, ctx) => E.e1rm({ kg, reps, rir: 0 }, ex, ctx);
  assert.equal(r(100, 1), 100); near(r(90, 4), 100, 0.01); near(r(80, 9), 100, 0.01); near(r(70, 14), 100, 0.01);
  near(r(80, 13, E.EXERCISES.legpress), 100, 0.01);
  near(E.e1rm({ kg: 90, reps: 2, rir: 2 }, b), 100, 0.01);
});

test('plates per side: the bar is part of the lift', () => {
  const ex = E.EXERCISES.smithincline, ctx = { smithBar: 10 };
  assert.equal(E.totalLoad(25, ex, ctx), 60); assert.equal(E.writtenLoad(60, ex, ctx), 25);
  near(E.e1rm({ kg: 25, reps: 4, rir: 0 }, ex, ctx), (60 / 0.9 - 10) / 2, 0.01);
  near(E.e1rm({ kg: 10, reps: 4, rir: 0 }, E.EXERCISES.dip, { bodyKg: 70 }), 80 / 0.9 - 70, 0.01);
});

test('percentiles hit the source table and the kg to the next rank is right', () => {
  near(E.percentile('bench', 6.58 * 74 ** (2 / 3), 74, 'm'), 50, 0.01);
  const p = person({ tdee: 2500, eat: 2700, kg: 74 }); p.profile = { ...profile, baseline: { bench: { kg: 60, reps: 1 } } };
  const a = E.analyse(p, '2026-12-31'), r = a.rank.lifts.bench;
  assert.equal(r.name, 'Чоно'); near(E.percentile('bench', 60 + r.kgToNext, a.kg, 'm'), 10, 0.01);
});

test('100 kg club: estimated is ready, lifted is done', () => {
  const run = (kg, reps) => { const p = person(); p.sets.push({ id: 'x', ex: 'bench', date: '2026-12-30', kg, reps, rir: 0 }); return E.analyse(p, '2026-12-31').lifts.bench.club.status; };
  assert.deepEqual([run(60, 5), run(90, 5), run(100, 1)], ['open', 'ready', 'done']);
});

test('no date is promised without a measured gain', () => {
  assert.equal(E.eta(100, { now: 80, slope: 0.1, slopeSe: 0.2 }), null);
  const e = E.eta(100, { now: 80, slope: 1, slopeSe: 0.2 }); assert.equal(e.weeks, 20); assert.ok(e.soonest < 20 && e.latest > 20 && !e.far);
});

test('today follows the weekday plan, and the widget fits on a lock screen', () => {
  const p = person({ today: '2026-12-28' }); // Monday
  p.profile = { ...profile, plan: E.DEFAULT_PLAN, baseline: { bench: { kg: 90, reps: 3 } } };
  p.sets.push({ id: 'a', ex: 'bench', date: '2026-12-28', kg: 90, reps: 3, rir: 0 });
  const t = E.todayPlan(p, '2026-12-28');
  assert.equal(t.session, 'push'); assert.equal(t.current.ex, 'bench'); assert.equal(t.setsDone, 1); assert.equal(t.current.target.kg, 90);
  assert.equal(E.todayPlan(p, '2026-12-31').session, null); assert.deepEqual(E.todayPlan(p, '2026-12-31').next, { date: '2027-01-01', session: 'upper' });
  const w = E.widget(p, '2026-12-28'); assert.equal(w.session, 'Push'); assert.ok(JSON.stringify(w).length < 700);
});

test('every plan exercise and muscle exists', () => {
  for (const s of Object.values(E.DEFAULT_PLAN.sessions)) for (const i of s) assert.ok(E.EXERCISES[i.ex], i.ex);
  for (const [id, e] of Object.entries(E.EXERCISES)) for (const m of [...e.direct, ...e.indirect]) assert.ok(E.MUSCLES[m], id + m);
});

test('no profile yet, and odd lines in the Health text', () => {
  const s = { days: { '2026-12-31': { kg: 70 } }, sets: [], exercises: E.EXERCISES, goals: {}, profile: null };
  assert.equal(E.analyse(s, '2026-12-31').empty, true); assert.ok(E.todayPlan(s, '2026-12-28').items.length); assert.equal(E.widget(s, '2026-12-28').kg, null);
  assert.deepEqual(E.parseHealth('WEIGHT\n2026-12-30\n70\nFAT\nconstructor\n2026-12-30').days, { '2026-12-30': { kg: 70 } });
});

test('muscle rank counts the gain since the start, and 1RM is never under a weight just lifted', () => {
  const p = person({ n: 30 }), set = (date, kg) => ({ id: date, date, ex: 'fly', kg, reps: 8, rir: 0 });
  p.goals = {}; p.sets = [set('2026-12-03', 50)];
  const first = E.analyse(p, '2026-12-03').rank.muscles.chest; assert.equal(first.index, 0); assert.ok(Math.abs(first.pct) < 1e-9);
  p.sets.push(set('2026-12-29', 60)); const later = E.analyse(p, '2026-12-31').rank.muscles.chest;
  assert.equal(later.index, 2); assert.ok(Math.abs(later.pct - 20) < 1e-6);
  const q = person({ n: 40 }); q.goals = {}; q.sets = [70, 71, 70, 72, 71, 70, 71].map((kg, i) => ({ id: 'b' + i, date: E.addDays('2026-11-25', i * 5), ex: 'bench', kg, reps: 5, rir: 0 }));
  q.sets.push({ id: 'top', date: '2026-12-31', ex: 'bench', kg: 100, reps: 1, rir: 0 });
  assert.ok(E.analyse(q, '2026-12-31').lifts.bench.now >= 100);
});

test('columns from the Health shortcut', () => {
  const at = d => `2026-12-${d}T07:30:00+08:00`;
  const text = `@@type\nWeight\nBody Fat Percentage\nSteps\nDietary Energy\nDietary Energy\nProtein\n@@start\n${[30, 30, 30, 29, 30, 30].map(at).join('\n')}\n@@value\n70,4\n0.152\n9,120\n2510\n10460\n120.5\n@@unit\nkg\n%\nsteps\nkcal\nkJ\ng\n`;
  assert.deepEqual(E.parseHealth(text).days, { '2026-12-30': { kg: 70.4, fat: 15.2, steps: 9120, kcal: 2500, protein: 120.5 }, '2026-12-29': { kcal: 2510 } });
  assert.throws(() => E.parseHealth('@@type\n\n@@start\n\n@@value\n\n@@unit\n'), /Data Access/);
  assert.throws(() => E.parseHealth('@@type\nWeight\nSteps\n@@start\n2026-12-30\n@@value\n70\n@@unit\nkg'), /дутуу/);
});

test('plan review: judges the split, and every offered change fixes what it names', () => {
  const X = E.EXERCISES, plan = E.DEFAULT_PLAN, before = JSON.stringify(plan), r = E.reviewPlan(plan, X), find = (q, re) => q.items.find(i => re.test(i.title));
  assert.ok(r.keep); assert.equal(r.weekly.chest, 12); assert.equal(r.weekly.calves, 4); assert.equal(r.days.find(d => d.session === 'upper').sets, 22);
  for (const re of [/^Overhead press/, /^Deadlift/, /доод хязгаар/, /урт/]) { const i = find(r, re); assert.ok(i?.change, String(re)); assert.ok(!find(E.reviewPlan(i.change.plan, X), re), `${re} is still there after its change`); for (const x of i.src) assert.ok(E.SOURCES[x]); }
  const sets = p => Object.values(p.sessions).flat().reduce((n, i) => n + i.sets, 0);
  assert.equal(sets(find(r, /урт/).change.plan), sets(plan)); assert.equal(sets(find(r, /^Deadlift/).change.plan), sets(plan)); assert.equal(JSON.stringify(plan), before);
  const poor = E.reviewPlan({ days: { 1: 'push', 2: 'upper' }, sessions: { push: plan.sessions.push, upper: plan.sessions.upper } }, X);
  assert.ok(!poor.keep); assert.ok(find(poor, /дутуу/)); assert.ok(find(poor, /Дараалсан/)); assert.deepEqual(E.reviewPlan({ days: {}, sessions: {} }, X).items, []);
});

test('plan review: a 100 kg lift after its own muscles are tired is moved first', () => {
  const l = ids => ids.split(' ').map(ex => ({ ex, sets: 2 })), X = E.EXERCISES, plan = { days: { 1: 'push', 4: 'push' }, sessions: { push: l('cablelateral fly dbpress pushdown bench') } };
  const f = E.reviewPlan(plan, X).items.find(i => /^Bench press хэт/.test(i.title)); assert.equal(f.level, 'bad');
  assert.equal(f.change.plan.sessions.push[0].ex, 'bench'); assert.equal(f.change.plan.sessions.push.length, 5); assert.ok(!E.reviewPlan(f.change.plan, X).items.some(i => /хэт сүүлд/.test(i.title)));
});
test('plates per side', () => {
  assert.deepEqual(E.plates(77.5, 'bench'), [25, 2.5, 1.25]); assert.deepEqual(E.plates(100, 'squat'), [25, 15]); assert.equal(E.plates(71, 'bench'), null); assert.equal(E.plates(20, 'bench'), null); assert.equal(E.plates(80, 'fly'), null);
});

test('food split: protein and fat by weight, the rest carbs; fat in place of carbs is named', () => {
  const m = E.macros(70, 2600); assert.ok(Math.abs(m.protein - 123.5) < 0.1 && Math.abs(m.oil - 46.3) < 0.1); assert.ok(Math.abs(4 * m.protein + 9 * m.oil + 4 * m.carbs - 2600) < 1e-6);
  assert.equal(E.macros(70, 500).carbs, 0); assert.ok(E.macros(70, 2600, { p: 1, f: 0.4 }).carbs < m.carbs);
  const run = (oil, carbs) => { const days = {}; for (let i = 0; i < 28; i++) days[E.addDays('2026-12-28', -i)] = { kg: 70, kcal: 2600, protein: 125, oil, carbs }; return E.analyse({ days, sets: [], exercises: E.EXERCISES, profile: { sex: 'm', age: 24, height: 178, goalKg: 76, mode: 'gain', plan: E.DEFAULT_PLAN } }, '2026-12-28').findings.find(f => f.area === 'macro'); };
  assert.equal(run(95, 310).level, 'warn'); assert.match(run(95, 310).action, /нүүрс ус/); assert.match(run(25, 460).title, /хэт бага/); assert.equal(run(47, 420).level, 'good');
  const p = E.plate({ carbs: 200, protein: 60 }, 16); assert.ok(p.rice === 360 && p.chicken === 70); assert.deepEqual(E.plate({ carbs: -5, protein: 0 }, 20), { rice: 0, chicken: 0 });
});
test('Health columns: dietary fat and body fat stay apart, stored and shown names both work', () => {
  const T = ['Body Fat Percentage', 'Total Fat', 'Dietary Calories', 'Carbohydrates', 'Protein'], d = '2026-12-30T00:00:00+08:00';
  const text = `@@type\n${T.join('\n')}\n@@start\n${T.map(() => d).join('\n')}\n@@value\n15.2\n48\n2,510\n402.5\n118\n@@unit\n%\ng\nkcal\ng\ng`;
  assert.deepEqual(E.parseHealth(text).days, { '2026-12-30': { fat: 15.2, oil: 48, kcal: 2510, carbs: 402.5, protein: 118 } });
  assert.equal(E.parseHealth(text.replace('Dietary Calories', 'Dietary Energy')).days['2026-12-30'].kcal, 2510);
  assert.deepEqual(E.parseCronometer('Date,Energy (kcal),Protein (g),Carbs (g),Fat (g)\n2026-12-30,2500,120,400,45').days, { '2026-12-30': { kcal: 2500, protein: 120, carbs: 400, oil: 45 } });
});

test('a stalled lift gets one more set, then a fair trial before the next change', () => {
  const mk = (reps, n, today = '2027-02-26', from = 45) => { const p = person({ today, tdee: 2600, eat: 2860 }); p.profile = { ...profile, plan: { days: { 2: 'pull', 5: 'pull' }, sessions: { pull: [{ ex: 'curl', sets: 2 }] } } };
    for (let i = from, k = 0; i >= 0; i -= 3.5, k++) for (let j = 0; j < n; j++) p.sets.push({ id: `${i}${j}`, ex: 'curl', date: E.addDays(today, -Math.floor(i)), kg: 15, reps: reps(k), rir: 0 }); return p; };
  const ctx = { bodyKg: 70, smithBar: 0 }, day = '2027-02-26', st = p => E.stalled(p, ctx, day);
  const flat = mk(() => 8, 2); assert.deepEqual(st(flat), ['curl']); assert.deepEqual(st(mk(k => 6 + Math.floor(k / 2), 2)), []); assert.deepEqual(st(mk(() => 8, 2, day, 14)), []);
  const f = E.analyse(flat, day).findings.find(x => x.area === 'progress'); assert.equal(f.change?.plan.sessions.pull[0].sets, 3, JSON.stringify(f)); assert.equal(flat.profile.plan.sessions.pull[0].sets, 2);
  flat.profile.plan = f.change.plan; assert.deepEqual(st(flat), []);
});

test('the next target beats the best of the last three sessions, not a tired last one', () => {
  const st = (date, kg, reps) => ({ id: date + reps, ex: 'curl', date, kg, reps, rir: 0 }), X = E.EXERCISES.curl;
  const t = E.nextTarget([st('2027-01-04', 15, 9), st('2027-01-08', 15, 6)], 'curl', X, '2027-01-12'); assert.deepEqual([t.kg, t.reps + t.rir, t.date], [15, 10, '2027-01-04']);
  const old = E.nextTarget([st('2026-11-01', 20, 9), st('2027-01-08', 15, 6)], 'curl', X, '2027-01-12'); assert.deepEqual([old.kg, old.reps + old.rir], [15, 7]); // best was long ago: start from now
});
test('cardio: ACSM net cost, and dropping it lowers what is burnt today', () => {
  assert.ok(Math.abs(E.cardioKcal({ type: 'treadmill', min: 30, speed: 5, incline: 0 }, 70) - 87.5) < 0.1); // 0.1 x 83.3 m/min x 70 kg x 5 x 30 / 1000
  assert.ok(E.cardioKcal({ type: 'treadmill', min: 30, speed: 5, incline: 10 }, 70) > 240); assert.ok(E.cardioKcal({ type: 'treadmill', min: 30, speed: 10, incline: 0 }, 70) > 340);
  const st = E.cardioKcal({ type: 'stairs', min: 20, speed: 60 }, 70); assert.ok(st > 200 && st < 260, String(st));
  const p = person(), even = E.analyse(p, '2026-12-31'), on = n => Array.from({ length: n }, (_, i) => ({ id: 'c' + i, date: E.addDays('2026-12-31', -i), type: 'stairs', min: 20, speed: 60 }));
  assert.ok(Math.abs(E.analyse({ ...p, cardio: on(90) }, '2026-12-31').tdee - even.tdee) < 60); // same food, same weight: the total stays, cardio is inside it
  const dropped = E.analyse({ ...p, cardio: on(90).slice(14) }, '2026-12-31').tdee - even.tdee; assert.ok(dropped < -60 && dropped > -240, String(dropped));
});
test('expenditure: finds the truth from food and weight, follows a real change, says less when it knows less', () => {
  const run = (n, truth, gap = 0) => { let kg = 70, seed = 3; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5, list = []; for (let i = 0; i < n; i++) { const kcal = 2800 + 500 * r(); list.push({ kg: i % 7 < gap ? undefined : +(kg + 1.4 * r()).toFixed(1), kcal, burn: 0 }); kg += (kcal - truth(i)) / 7000; } return E.energy(list, 2300, 300, 7000); };
  const long = run(60, () => 2600), short = run(15, () => 2600), sparse = run(60, () => 2600, 4), moved = run(70, i => i < 40 ? 2500 : 2950);
  assert.ok(Math.abs(long.tdee - 2600) < 110, String(long.tdee)); assert.ok(short.se > long.se * 1.3 && sparse.se > long.se); assert.ok(moved.tdee > 2700, String(moved.tdee));
  assert.ok(Number.isFinite(E.energy([{ kg: 70, burn: 0 }, { kcal: 2500, burn: 0 }], 2300, 300, 7000).tdee));
});
test('a day whose dinner is not in yet does not count as eating little', () => {
  const p = person(), d = '2026-12-30', before = E.analyse(p, '2026-12-31').kcal; p.days[d].kcal = 1500; const fooled = E.analyse(p, '2026-12-31').kcal;
  const right = E.analyse({ ...p, partial: { [d]: true } }, '2026-12-31').kcal; assert.ok(Math.abs(right - before) < 25 && before - fooled > 20, `${before} ${fooled} ${right}`);
});
test('verdict, week review, own forecasts and the way to 100 kg', () => {
  const p = person({ tdee: 2600, eat: 2860 }), day = '2026-12-31'; p.profile = { ...profile, plan: { days: { 1: 'push', 4: 'push' }, sessions: { push: [{ ex: 'bench', sets: 2 }] } } };
  for (let i = 56, k = 0; i > 0; i -= 3.5, k++) for (const j of [0, 1]) p.sets.push({ id: `${i}${j}`, ex: 'bench', date: E.addDays(day, -Math.ceil(i)), kg: 70, reps: 5 + Math.floor(k / 4) - j, rir: 0 });
  const a = E.analyse(p, day), v = E.verdict(a), w = E.weekReview(p, day), f = E.proof(p, day);
  assert.equal(a.attend.need, 4); assert.ok(a.attend.did >= 3); assert.equal(v.weight, true); assert.equal(w.planned, 2); assert.equal(w.trained, 2); assert.equal(w.plannedSets, 4); assert.equal(w.tried, 2); assert.ok(w.hit <= 2);
  assert.ok(f.list.length >= 3 && f.error < 0.6, JSON.stringify(f)); assert.ok(f.list.every(x => x.date <= day));
  const r = E.road(a.lifts.bench, 100, E.EXERCISES.bench, a.ctx, 0.5); assert.ok(r.length <= 5 && r.at(-1).one >= 100 && r[0].one > a.lifts.bench.now && r.every((x, i) => !i || x.kg > r[i - 1].kg)); assert.deepEqual(E.road({ now: 120 }, 100, E.EXERCISES.bench, a.ctx, 1), []);
  assert.equal(E.verdict(E.analyse({ ...person({ n: 3 }), sets: [] }, day)).state, 'early');
});
test('state: a food import from the afternoon of the same day is marked, an evening or later one is not', async () => {
  const { toState, clean } = await import('./records.js'), at = t => Date.parse(t + '+08:00'), rec = (d, t, src = 'import') => ({ kind: 'day', id: `${d}:kcal`, value: 1500, at: at(t), src });
  assert.deepEqual(toState([rec('2026-12-28', '2026-12-28T15:00:00'), rec('2026-12-29', '2026-12-29T21:30:00'), rec('2026-12-30', '2026-12-31T07:00:00'), { ...rec('2026-12-27', '2026-12-27T12:00:00'), src: undefined }], 480).partial, { '2026-12-28': true });
  assert.deepEqual(clean({ kind: 'cardio', id: 'x', value: { date: '2026-12-31', type: 'stairs', min: 20, speed: 60, incline: 3 } }), { date: '2026-12-31', type: 'stairs', min: 20, speed: 60 }); assert.equal(clean({ kind: 'cardio', id: 'x', value: { date: '2026-12-31', type: 'treadmill', min: 20, speed: 60, incline: 0 } }), undefined);
});

test('water from a jump in intake is not taken for tissue', () => {
  const mk = wet => { const days = {}; let kg = 70; for (let n = 28; n >= 0; n--) { const eat = 2600 + (n > 16 ? 0 : 500) + (n % 3 - 1) * 80; days[E.addDays('2027-01-28', -n)] = { kg: +(kg + (n > 16 ? 0 : Math.min(wet, wet / 7 * (17 - n)))).toFixed(2), kcal: eat }; kg += (eat - 2600) / 5500; } return E.analyse({ profile, days, sets: [], exercises: E.EXERCISES }, '2027-01-28'); };
  const dry = mk(0), wet = mk(0.8); assert.ok(wet.water > 0.4 && wet.tdee > 2600 - 220, String(wet.tdee)); assert.ok(Math.abs(dry.tdee - 2600) < 200, String(dry.tdee)); assert.ok(Math.abs(E.analyse(person(), '2026-12-31').water) < 0.4);
});

test('starting plans: every main muscle gets its sets twice a week', () => {
  for (const [n, p] of Object.entries(E.PLANS)) { assert.equal(Object.keys(p.days).length, +n); const r = E.reviewPlan(p, E.EXERCISES), low = r.items.filter(i => i.level === 'bad'); if (n > 3) assert.ok(r.keep, `${n}: ${low.map(i => i.detail)}`); for (const l of Object.values(p.sessions)) for (const i of l) assert.ok(E.EXERCISES[i.ex], i.ex); }
});
test('food for the rest of the day adds up to what is left', () => {
  for (const left of [{ protein: 64, carbs: 283, oil: 9 }, { protein: 120, carbs: 350, oil: 45 }, { protein: 60, carbs: 60, oil: 25 }]) { const m = E.meals(left); assert.ok(Math.abs(m.protein - left.protein) < 5 && Math.abs(m.carbs - left.carbs) < 6 && m.oil < left.oil + 8, JSON.stringify([left, m])); }
  const none = E.meals({ protein: -5, carbs: -20, oil: -3 }); assert.equal(none.kcal, 0);
});

test('a muscle is ranked by the lifts really logged, each muscle on its own', () => {
  const p = person(), mk = (ex, kgs) => kgs.map((kg, i) => ({ id: ex + i, ex, date: E.addDays('2026-12-01', i * 7), kg, reps: 8, rir: 0 }));
  const r = E.analyse({ ...p, profile: { ...p.profile, baseline: { incline: { kg: 60, reps: 8 } } }, sets: [...mk('bench', [60, 64, 68, 72, 76]), ...mk('curl', [30, 30, 30, 30, 30])] }, '2026-12-31').rank.muscles;
  assert.ok(r.chest.index >= 2 && r.chest.pct > 15, JSON.stringify(r.chest)); assert.equal(r.biceps.index, 0); assert.ok(Math.abs(r.chest.pct + r.chest.toNext - 30) < 0.01); assert.equal(r.calves, undefined);
});

test('advice says how firm it is, and gets firmer as data comes in', () => {
  const today = '2026-12-31', at = n => { const p = person(); p.days = {}; for (let i = n; i >= 0; i--) p.days[E.addDays(today, -i)] = { kg: 70 + (i % 3) / 10, kcal: 2500 + (i % 5) * 40, protein: 90, sleep: 6 }; return Object.fromEntries(E.analyse(p, today).findings.map(f => [f.area, f.sure])); };
  const early = at(5), later = at(16), firm = at(80);
  assert.equal(early.protein.level, 0); assert.match(early.protein.next, /7 өдөр/); assert.equal(firm.protein.level, 2); assert.equal(firm.protein.next, '');
  assert.equal(later.energy.level, 0); assert.equal(firm.energy.level, 2); assert.equal(early.data, undefined);
});

test('RIR plan: heavy free lifts keep one, small ones end at failure, and the target reps leave room for it', () => {
  const X = E.EXERCISES, at = (ex, of) => Array.from({ length: of }, (_, n) => E.effort(X[ex], n, of).rir);
  assert.deepEqual([at('bench', 2), at('deadlift', 2), at('fly', 2), at('curl', 3), at('calf', 1)], [[1, 1], [1, 1], [1, 0], [1, 1, 0], [0]]);
  assert.equal(E.effort({ load: 'total', direct: ['chest'], indirect: ['triceps'] }, 1).rir, 1); assert.equal(E.effort({ load: 'hand', direct: ['chest'], indirect: ['triceps'] }, 1).rir, 0);
  const t = (rir, reps) => E.nextTarget([{ ex: 'bench', date: '2026-12-28', kg: 80, reps, rir }], 'bench', X.bench, '2026-12-31');
  assert.deepEqual([t(0, 6).reps, t(0, 6).rir], [6, 1]); assert.equal(t(1, 5).reps, t(0, 6).reps); // the same strength gives the same target
});

test('tape: a growing arm with a still waist is muscle, a change inside the tape error is not claimed', () => {
  const today = '2026-12-31', at = (first, last, mode = 'gain') => { const p = person(); p.profile = { ...profile, mode }; Object.assign(p.days[E.addDays(today, -56)], first); Object.assign(p.days[today], last); return E.analyse(p, today).findings.find(f => f.area === 'size'); };
  assert.equal(at({ arm: 33, waist: 74 }, { arm: 34, waist: 74.5 }).level, 'good');
  assert.equal(at({ arm: 33, waist: 74 }, { arm: 34, waist: 77 }).level, 'warn');
  assert.equal(at({ arm: 33 }, { arm: 33.4 }).level, 'info');
  assert.equal(at({ thigh: 55 }, { thigh: 53 }).level, 'warn'); assert.equal(at({ thigh: 55 }, { thigh: 53 }, 'cut').level, 'info');
  assert.equal(at({}, { arm: 33 }), undefined);
});

test('notifications: silent when things are fine, one clear message when something can still be done', () => {
  const today = '2026-12-28', tz = 480; // a Monday
  const at = (d, h) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00Z`) - tz * 60000;
  const make = (o = {}) => {
    const s = { days: {}, sets: [], exercises: E.EXERCISES, goals: {}, cardio: [], partial: {}, profile: { sex: 'm', born: 2000, age: 26, height: 175, goalKg: 80, mode: 'gain', smithBar: 0, baseline: { bench: { kg: 80, reps: 5 } }, plan: { days: { 1: 'push' }, sessions: { push: [{ ex: 'bench', sets: 2 }] } }, ...o } };
    for (let i = 1; i <= 21; i++) { const d = E.addDays(today, -i); s.days[d] = { kg: 70, kcal: 2800, protein: 130, carbs: 380, oil: 60 }; if (i % 7 === 0) s.sets.push({ id: 's' + i, date: d, ex: 'bench', kg: 80, reps: 5, rir: 0, t: at(d, 18) }); }
    return s;
  };
  const tags = (s, h) => E.notices(s, today, h, tz).map(n => n.tag), s = make(), a = E.analyse(s, today);
  assert.deepEqual([14, 17].map(h => tags(s, h)), [[], []]); // usual start is 18:00, too early to say anything
  assert.deepEqual(tags(s, 20), ['train', 'food']);          // no session, no food today
  assert.match(E.notices(s, today, 20, tz)[0].body, /Bench/i);
  s.sets.push({ id: 'x', date: today, ex: 'bench', kg: 80, reps: 5, rir: 0, t: at(today, 18) });
  s.days[today] = { kg: 70, kcal: a.targetKcal, protein: a.macro.protein, carbs: a.macro.carbs, oil: a.macro.oil };
  for (const h of [14, 17, 20]) assert.deepEqual(tags(s, h), []); // a good day is silent
  s.days[today].kcal -= 700; s.days[today].protein -= 40;
  const [n] = E.notices(s, today, 20, tz); assert.equal(n.tag, 'food'); assert.match(n.title, /ккал, \d+ г уураг дутуу/);
  const cut = make({ mode: 'cut' }); cut.sets.push({ ...s.sets.at(-1) }); cut.days[today] = { kcal: 500, protein: 500 };
  assert.deepEqual(tags(cut, 20), []); // eating less is the plan on a cut
  const gone = make(); for (let i = 1; i <= 4; i++) for (const k of ['kcal', 'kg']) delete gone.days[E.addDays(today, -i)][k];
  assert.ok(!tags(gone, 20).includes('food')); assert.ok(!tags(gone, 8).includes('weight')); // five days without weight: said yesterday, not again
  delete gone.days[E.addDays(today, -4)]; gone.days[E.addDays(today, -4)] = { kg: 70 }; assert.ok(tags(gone, 8).includes('weight'));
  const away = make(); away.sets = away.sets.filter(x => x.date < E.addDays(today, -10)); assert.ok(!tags(away, 20).includes('train')); // stopped training: no daily nagging
  assert.deepEqual(E.notices({ ...make(), profile: { ...s.profile }, days: {}, sets: [] }, today, 20, tz).map(x => x.tag), []);
});

test('notifications: the next look is at the user\'s own clock', () => {
  const next = (iso, tz) => new Date(E.nextNotice(Date.parse(iso), tz)).toISOString();
  assert.equal(next('2027-01-01T00:00:00Z', 480), '2027-01-01T06:00:00.000Z'); // exactly 08:00 there: the next one is 14:00
  assert.equal(next('2027-01-01T12:30:00Z', 480), '2027-01-02T00:00:00.000Z');
  assert.equal(next('2027-01-01T03:00:00Z', -300), '2027-01-01T13:00:00.000Z');
});

test('three goals of a day: planned rest counts, half a session does not, a swapped session is measured by its own size', () => {
  const plan = { days: { 1: 'push' }, sessions: { push: [{ ex: 'bench', sets: 3 }, { ex: 'fly', sets: 2 }], pull: [{ ex: 'curl', sets: 1 }, { ex: 'squat', sets: 1 }] } }, mon = '2026-12-28', sun = '2026-12-27';
  const g = (date, exs, d = { kg: 70, protein: 100 }) => E.dayGoals({ days: { [date]: d }, sets: exs.map(ex => ({ date, ex })), profile: { plan } }, date, 110);
  assert.equal(g(sun, []).all, true); assert.equal(g(sun, []).rest, true);
  assert.equal(g(mon, []).train, 0); assert.equal(g(mon, ['bench', 'fly']).train, 0.5); assert.equal(g(mon, ['bench', 'bench', 'fly', 'fly']).all, true);
  assert.equal(g(mon, ['curl', 'squat']).all, true); assert.equal(g(mon, ['curl']).train, 0.25);
  const two = { days: { 1: 'upper' }, sessions: { push: [{ ex: 'bench', sets: 1 }, { ex: 'fly', sets: 1 }], upper: [{ ex: 'bench', sets: 1 }, { ex: 'fly', sets: 1 }, { ex: 'curl', sets: 1 }] } }, did = d => ['bench', 'fly'].map(ex => ({ ex, date: d }));
  assert.equal(E.sessionOf(two, did(mon)), 'upper'); assert.equal(E.sessionOf(two, did(sun)), 'push');
  assert.equal(g(sun, [], { protein: 200 }).all, false); assert.equal(g(sun, [], { kg: 70, protein: 98 }).all, false);
  assert.equal(E.dayGoals({ days: {}, sets: [], profile: { plan } }, sun, undefined).protein, 0); // no weight yet, so no target
});
