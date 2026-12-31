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
  t = E.nextTarget(s(9), 'bench', ex, '2026-12-31'); assert.deepEqual([t.kg, t.reps], [82.5, 5]);
  assert.equal(E.nextTarget([], 'bench', ex, '2026-12-31'), null);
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
