// Pure calculations: no DOM, no storage. Sources are listed in SOURCES and README.md.

export const MUSCLES = {
  chest: 'Цээж', back: 'Нуруу', traps: 'Трапец', fdelt: 'Мөр (урд)', sdelt: 'Мөр (хажуу)', rdelt: 'Мөр (ар)',
  biceps: 'Бицепс', triceps: 'Трицепс', quads: 'Гуя (урд)', hams: 'Гуя (ар)', glutes: 'Өгзөг', calves: 'Шилбэ', abs: 'Хэвлий',
};

// [name, direct muscles, indirect muscles, rep range, share of body weight lifted]
const E = (name, direct, indirect = '', range = [8, 12], bw = 0) =>
  ({ name, direct: direct.split(' '), indirect: indirect ? indirect.split(' ') : [], range, bw });
const C = [5, 9];
export const EXERCISES = {
  bench: E('Bench press', 'chest', 'triceps fdelt', C),
  incline: E('Incline press', 'chest fdelt', 'triceps', C),
  dbbench: E('Dumbbell bench press', 'chest', 'triceps fdelt', C),
  chestmachine: E('Machine chest press', 'chest', 'triceps fdelt', C),
  fly: E('Chest fly / pec deck', 'chest'),
  dip: E('Dip', 'chest triceps', 'fdelt', C, 1),
  pushup: E('Push-up', 'chest', 'triceps fdelt', [8, 20], 0.64),
  ohp: E('Overhead press', 'fdelt', 'triceps sdelt', C),
  lateral: E('Lateral raise', 'sdelt', '', [10, 15]),
  reardelt: E('Rear delt fly / face pull', 'rdelt', 'back', [10, 15]),
  pullup: E('Pull-up / chin-up', 'back', 'biceps rdelt', C, 1),
  pulldown: E('Lat pulldown', 'back', 'biceps rdelt', [6, 10]),
  row: E('Barbell / dumbbell row', 'back', 'biceps rdelt traps', [6, 10]),
  cablerow: E('Cable / machine row', 'back', 'biceps rdelt traps', [6, 10]),
  shrug: E('Shrug', 'traps'),
  curl: E('Biceps curl', 'biceps'),
  hammer: E('Hammer curl', 'biceps'),
  pushdown: E('Triceps pushdown', 'triceps'),
  ohext: E('Overhead triceps extension', 'triceps'),
  skull: E('Skull crusher', 'triceps'),
  squat: E('Squat', 'quads glutes', '', C),
  hack: E('Hack squat', 'quads', 'glutes', C),
  legpress: E('Leg press', 'quads', 'glutes', [6, 10]),
  split: E('Bulgarian split squat / lunge', 'quads glutes', '', [6, 10]),
  legext: E('Leg extension', 'quads'),
  deadlift: E('Deadlift', 'hams glutes', 'back traps quads', [3, 6]),
  rdl: E('Romanian deadlift', 'hams glutes', 'back', C),
  legcurl: E('Leg curl', 'hams'),
  hipthrust: E('Hip thrust', 'glutes', 'hams', [6, 10]),
  calf: E('Calf raise', 'calves', '', [8, 15]),
  crunch: E('Cable / machine crunch', 'abs', '', [8, 15]),
  legraise: E('Hanging leg raise', 'abs', '', [8, 15]),
};

export const SOURCES = {
  volume: ['Pelland et al. 2026, Sports Med', '67 судалгаа, 2058 хүн. Сет нэмэхэд булчин илүү өсөх ч ашиг нь багасаж явдаг. 4 сетээс илэрнэ, 5–10 сет хамгийн үр ашигтай.', 'https://doi.org/10.1007/s40279-025-02344-w'],
  effort: ['Robinson et al. 2024, Sports Med', 'Мета-регресс. Сетийг failure-т ойртуулах тусам булчин илүү өсдөг, хүчинд бараг нөлөөгүй.', 'https://doi.org/10.1007/s40279-024-02069-2'],
  single: ['Hermann et al. 2025, Med Sci Sports Exerc', '42 туршлагатай хүн, дасгал бүрд нэг сет, долоо хоногт 2 удаа: 8 долоо хоногт булчин, хүч хоёулаа нэмэгдсэн.', 'https://doi.org/10.1249/MSS.0000000000003728'],
  rir: ['Refalo et al. 2024, J Sports Sci', 'Failure хүртэл болон 1–2 RIR үлдээхэд гуяны өсөлт ижил, ядаргаа нь failure дээр илүү.', 'https://doi.org/10.1080/02640414.2024.2321021'],
  load: ['Schoenfeld et al. 2017, J Strength Cond Res', '21 судалгаа. Failure хүртэл хийвэл хөнгөн, хүнд жин булчинг адил өсгөнө. Хүчинд хүнд жин илүү.', 'https://doi.org/10.1519/JSC.0000000000002200'],
  freq: ['Schoenfeld et al. 2019, J Sports Sci', '25 судалгаа. Нийт сет ижил бол долоо хоногт хэдэн удаа хуваах нь булчинд бараг хамаагүй.', 'https://doi.org/10.1080/02640414.2018.1555906'],
  rest: ['Singer et al. 2024, Front Sports Act Living', '9 судалгаа. Сет хооронд 60 секундээс илүү амрах нь бага зэрэг дээр, 90 секундээс цааш ялгаа илрээгүй.', 'https://doi.org/10.3389/fspor.2024.1429789'],
  protein: ['Morton et al. 2018, Br J Sports Med', '49 судалгаа, 1863 хүн. Өдөрт 1.6 г/кг-аас дээш уураг нэмэлт ашиг өгөөгүй.', 'https://doi.org/10.1136/bjsports-2017-097608'],
  surplus: ['Iraki et al. 2019, Sports', 'Тойм. Массын үед жинг долоо хоногт 0.25–0.5%-иар нэмэх, уураг 1.6–2.2 г/кг.', 'https://doi.org/10.3390/sports7070154'],
  bigsurplus: ['Helms et al. 2023, Sports Med Open', '17 хүн. Жин хурдан нэмэх нь булчингаас илүү өөх нэмдэг.', 'https://doi.org/10.1186/s40798-023-00651-y'],
  deficit: ['Murphy & Koehler 2022, Scand J Med Sci Sports', 'Мета-анализ. Өдөрт 500 ккал орчим дутвал булчин нэмэгдэхээ больдог, хүч нэмэгдсээр байдаг.', 'https://doi.org/10.1111/sms.14075'],
  cut: ['Garthe et al. 2011, IJSNEM', '24 тамирчин. Долоо хоногт 0.7% хасахад булчин нэмэгдсэн, 1.4% хасахад нэмэгдээгүй.', 'https://doi.org/10.1123/ijsnem.21.2.97'],
  sleep: ['Nedeltcheva et al. 2010, Ann Intern Med', '10 хүн. 8.5 биш 5.5 цаг унтахад хассан жингийн өөхний хувь 55%-иар буурч, булчингийн алдагдал 60%-иар өссөн.', 'https://doi.org/10.7326/0003-4819-153-7-201010050-00006'],
  sleepperf: ['Craven et al. 2022, Sports Med', '69 судалгаа. 6 цаг ба түүнээс бага унтахад гүйцэтгэл дунджаар 7.6% муудсан.', 'https://doi.org/10.1007/s40279-022-01706-y'],
  steps: ['Paluch et al. 2022, Lancet Public Health', '15 судалгаа. Алхам олон байх тусам нас баралтын эрсдэл буурдаг.', 'https://doi.org/10.1016/S2468-2667(21)00302-9'],
  spot: ['Ramirez-Campillo et al. 2022, Human Movement', '13 судалгаа, 1158 хүн. Нэг хэсгийг дасгалжуулах нь тэр хэсгийн өөхийг тусгайлан хайлуулаагүй.', 'https://doi.org/10.5114/hm.2022.110373'],
  spot2: ['Brobakken et al. 2023, Physiol Rep', '16 хүний RCT. Хэвлийн удаан хугацааны дасгал их биеийн өөхийг илүү бууруулсан гэсэн эсрэг дүн. Давтагдаагүй.', 'https://doi.org/10.14814/phy2.15853'],
  bia: ['Siedler et al. 2023, Br J Nutr', '15 жин. Өөхний хувийн өөрчлөлтийг хэмжихэд нэг хүн дээр 1.7–2.6 хувийн алдаатай.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10404482/'],
  rfm: ['Woolcott & Bergman 2018, Sci Rep', 'Өндөр, бүсэлхийгээр өөхний хувь тооцох RFM томьёо (DXA-тай тулгасан).', 'https://doi.org/10.1038/s41598-018-29362-1'],
  energy: ['Hall 2007, Br J Nutr', 'Жин өөрчлөгдөхөд өөх, булчин ямар харьцаатай явахыг тооцдог Forbes-ийн загвар.', 'https://doi.org/10.1017/S0007114507691946'],
  bmr: ['Mifflin et al. 1990, Am J Clin Nutr', 'Амрах үеийн илчлэг зарцуулалтын томьёо. Дата хангалтгүй үеийн эхний таамагт ашиглав.', 'https://doi.org/10.1093/ajcn/51.2.241'],
  creatine: ['Burke et al. 2023, Nutrients', '10 судалгаа. Креатин дасгалтай хамт булчинд маш бага нэмэлт ашигтай.', 'https://doi.org/10.3390/nu15092116'],
};

// ---------- dates ----------
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayNum = s => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
export const addDays = (s, n) => new Date((dayNum(s) + n) * 864e5).toISOString().slice(0, 10);

// ---------- statistics ----------
export const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Least squares. Daily body weight errors are correlated (water, salt), so the plain
// standard error is too small; widen it for a day-to-day correlation of about 0.5.
export function trend(points) {
  const n = points.length;
  if (n < 3) return null;
  const mx = mean(points.map(p => p[0])), my = mean(points.map(p => p[1]));
  const sxx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  if (!sxx) return null;
  const slope = points.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  const at = x => my + slope * (x - mx);
  const rss = points.reduce((s, p) => s + (p[1] - at(p[0])) ** 2, 0);
  return { slope, se: Math.sqrt(rss / Math.max(1, n - 2) / sxx) * 1.73, at, n, span: points.at(-1)[0] - points[0][0] };
}

const series = (days, key, from, to) => Object.keys(days).filter(d => d >= from && d <= to && Number.isFinite(days[d][key]))
  .sort().map(d => [dayNum(d), days[d][key]]);

// ---------- body ----------
export const rfm = (sex, height, waist) => 64 - 20 * height / waist + (sex === 'f' ? 12 : 0);
export const bmr = p => 10 * p.kg + 6.25 * p.height - 5 * p.age + (p.sex === 'f' ? -161 : 5);
// kcal stored in one kg of weight change, given current fat mass (Forbes partition; 9441 kcal/kg fat, 1816 kcal/kg lean)
export const density = fatKg => (9441 * fatKg + 1816 * 10.4) / (fatKg + 10.4);

// adapt: kcal of extra expenditure per kg gained. 0 means intake is re-adjusted as weight moves (following the plan).
export function project({ kg, fatKg, kcal, tdee, goal, days = 364, adapt = 22 }) {
  const path = [kg]; let w = kg, f = fatKg, reach = null;
  for (let i = 1; i <= days; i++) {
    const dw = (kcal - tdee - adapt * (w - kg)) / density(f);
    f = Math.max(2, f + dw * f / (f + 10.4)); w += dw; path.push(w);
    if (reach === null && goal && (kg < goal ? w >= goal : w <= goal)) reach = i;
  }
  return { path, reach };
}

// ---------- training ----------
export const loadOf = (set, ex, bodyKg) => set.kg + (ex.bw || 0) * (bodyKg || 0);
// Epley, counting reps in reserve as reps that could have been done
export const e1rm = (load, reps, rir) => load * (1 + (reps + rir) / 30);
// Curve through the published efficiency tiers (4, 10, 18.5, 29 sets = 1..4 x 2.05 %); square-root best fit
export const growth = sets => Math.max(0, 1.764 * Math.sqrt(sets) - 1.48);
export const HARD_RIR = 4;

export function volume(sets, exercises, from, to) {
  const v = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0]));
  for (const s of sets) {
    const ex = exercises[s.ex];
    if (!ex || s.date < from || s.date > to || s.rir > HARD_RIR) continue;
    ex.direct.forEach(m => v[m] += 1);
    ex.indirect.forEach(m => v[m] += 0.5);
  }
  return v;
}

export function strengthHistory(sets, exId, exercises, bodyKg) {
  const best = {};
  for (const s of sets) if (s.ex === exId && s.reps + s.rir <= 15) {
    const v = e1rm(loadOf(s, exercises[exId], bodyKg), s.reps, s.rir);
    if (v > 0) best[s.date] = Math.max(best[s.date] || 0, v);
  }
  return Object.keys(best).sort().map(d => [dayNum(d), best[d]]);
}

// Double progression: add reps until the top of the range, then add weight.
export function nextTarget(sets, exId, ex, today) {
  const past = sets.filter(s => s.ex === exId && s.date < today);
  if (!past.length) return null;
  const date = past.reduce((a, s) => s.date > a ? s.date : a, '');
  const last = past.filter(s => s.date === date);
  const top = last.reduce((a, s) => s.kg > a.kg || (s.kg === a.kg && s.reps > a.reps) ? s : a);
  const [lo, hi] = ex.range;
  if (top.reps >= hi) {
    const step = top.kg >= 40 ? 2.5 : 1.25;
    return { date, last, kg: top.kg + Math.max(step, Math.round(top.kg * 0.025 / step) * step), reps: lo };
  }
  return { date, last, kg: top.kg, reps: top.reps + 1 };
}

// ---------- the analysis ----------
const PACE = { gain: [0.25, 0.35, 0.5], hold: [-0.15, 0, 0.15], cut: [-1, -0.7, -0.4] }; // % of body weight per week

export function analyse({ days, sets, profile, exercises }, today) {
  const from = addDays(today, -27), yesterday = addDays(today, -1);
  const out = { today, findings: [], enough: {} };
  const add = (area, level, title, detail, action, src = []) => out.findings.push({ area, level, title, detail, action, src });

  const allKg = series(days, 'kg', '0000', today);
  if (!allKg.length) return { ...out, empty: true };
  const kgPts = series(days, 'kg', from, today), kgTrend = trend(kgPts);
  const weightOk = !!kgTrend && kgTrend.n >= 8 && kgTrend.span >= 13;
  const t0 = dayNum(today);
  const kg = weightOk ? kgTrend.at(t0) : mean(allKg.slice(-5).map(p => p[1]));
  out.kg = kg; out.enough.weight = weightOk;

  // body fat: scale if present, else waist formula, else a population guess
  const bia = series(days, 'fat', addDays(today, -13), today).map(p => p[1]);
  const waists = series(days, 'waist', addDays(today, -56), today);
  const waist = waists.at(-1)?.[1];
  out.fatFrom = bia.length ? 'scale' : waist ? 'waist' : 'guess';
  const fatPct = clamp(bia.length ? mean(bia) : waist ? rfm(profile.sex, profile.height, waist) : profile.sex === 'f' ? 28 : 20, 4, 60);
  const fatKg = kg * fatPct / 100, rho = density(fatKg);
  Object.assign(out, { fatPct, fatKg, leanKg: kg - fatKg, waist });

  // expenditure: formula first, corrected by what weight did at the logged intake
  const p = { ...profile, kg };
  const steps = series(days, 'steps', from, yesterday).map(x => x[1]);
  const trainDays = new Set(sets.filter(s => s.date >= from && s.date <= today).map(s => s.date)).size / 4;
  const prior = bmr(p) * 1.3 + (steps.length ? mean(steps) : 6000) * 0.0005 * kg + trainDays * 250 / 7;
  const priorSe = 300;
  const eaten = series(days, 'kcal', from, yesterday);
  const full = eaten.filter(x => x[1] >= prior * 0.5); // below half: almost certainly a half-logged day
  out.skippedDays = eaten.length - full.length;
  const intakeOk = full.length >= 10;
  out.enough.intake = intakeOk;
  const kcal = full.length ? mean(full.map(x => x[1])) : null;
  let tdee = prior, tdeeSe = priorSe;
  if (weightOk && intakeOk) {
    const obs = kcal - kgTrend.slope * rho;
    const obsSe = Math.hypot(kgTrend.se * rho, sd(full.map(x => x[1])) / Math.sqrt(full.length) * Math.sqrt(1 - full.length / 28), 50);
    const a = 1 / priorSe ** 2, b = 1 / obsSe ** 2;
    tdee = (prior * a + obs * b) / (a + b); tdeeSe = Math.sqrt(1 / (a + b));
  }
  Object.assign(out, { tdee, tdeeSe, kcal, measured: weightOk && intakeOk });

  // targets
  const [lo, mid, hi] = PACE[profile.mode];
  let targetKcal = tdee + mid / 100 * kg / 7 * rho;
  if (profile.mode === 'cut') targetKcal = Math.max(targetKcal, tdee - 500, bmr(p));
  out.targetKcal = targetKcal;
  out.proteinTarget = [1.6 * kg, 2.2 * kg];

  // pace and projection
  if (weightOk) { out.pace = kgTrend.slope * 7 / kg * 100; out.paceSe = kgTrend.se * 7 / kg * 100; }
  if (kcal) {
    const run = (k, t) => project({ kg, fatKg, kcal: k, tdee: t, goal: profile.goalKg });
    out.habit = run(kcal, tdee);
    out.habitBand = [run(kcal, tdee + 1.28 * tdeeSe).path, run(kcal, tdee - 1.28 * tdeeSe).path];
  }
  out.plan = project({ kg, fatKg, kcal: targetKcal, tdee, goal: profile.goalKg, adapt: 0 });

  // --- findings, one per factor ---
  if (!weightOk) add('data', 'warn', 'Жингийн дата цөөн', `Сүүлийн 28 хоногт ${kgPts.length} удаа жинлэсэн.`, 'Өглөө бүр 00 орсны дараа, юм идэхээс өмнө жинлэ. 14 хоногт 8-аас дээш хэмжилт хэрэгтэй.');
  if (!intakeOk) add('data', 'warn', 'Хоолны дата цөөн', `Сүүлийн 28 хоногт бүтэн бүртгэсэн ${full.length} өдөр байна.`, 'Доод тал нь 10 өдөр бүтэн бүртгэвэл таны жинхэнэ зарцуулалтыг тооцно. Түүнээс өмнөх тоо томьёоны таамаг.', ['bmr']);

  if (kcal && weightOk) {
    const gap = Math.round((targetKcal - kcal) / 10) * 10, pace = out.pace;
    const unsure = pace > lo - 1.28 * out.paceSe && pace < hi + 1.28 * out.paceSe;
    const facts = `Жин долоо хоногт ${fmt(pace, 2, true)}% өөрчлөгдөж байна, зорилтот хүрээ ${fmt(lo, 2, true)}…${fmt(hi, 2, true)}%. Дунджаар ${Math.round(kcal)} ккал идэж, ${Math.round(tdee)} ккал зарцуулж байна.`;
    const src = profile.mode === 'cut' ? ['cut', 'deficit', 'energy'] : ['surplus', 'bigsurplus', 'energy'];
    if (pace >= lo && pace <= hi) add('energy', 'good', 'Илчлэг зорилгод таарч байна', facts, 'Энэ хэмжээгээрээ үргэлжлүүл.', src);
    else {
      const less = pace < lo;
      add('energy', unsure ? 'warn' : 'bad',
        less ? (profile.mode === 'cut' ? 'Жин хэт хурдан буурч байна' : 'Хоол дутаж байна') : (profile.mode === 'gain' ? 'Жин хэт хурдан нэмэгдэж байна' : 'Хоол илүүдэж байна'),
        facts + (unsure ? ' Хэлбэлзэл их тул дүгнэлт хараахан баттай биш.' : ''),
        Math.abs(gap) < 50 ? 'Одоохондоо өөрчлөх хэрэггүй, нэг долоо хоног ажигла.' : `Өдөрт ${Math.abs(gap)} ккал ${gap > 0 ? 'нэм' : 'хас'}: ойролцоогоор ${Math.round(targetKcal / 10) * 10} ккал.`, src);
    }
  }

  const prot = series(days, 'protein', addDays(today, -14), yesterday).map(x => x[1]);
  if (prot.length >= 4) {
    const g = mean(prot), r = g / kg; out.protein = g;
    add('protein', r >= 1.55 ? 'good' : r >= 1.2 ? 'warn' : 'bad', r >= 1.55 ? 'Уураг хангалттай' : 'Уураг дутуу',
      `Өдөрт ${Math.round(g)} г, жингийн кг тутамд ${fmt(r, 1)} г.`,
      r >= 1.55 ? (r > 2.4 ? 'Үүнээс ихийг идэх нь булчинд нэмэр болохгүй.' : 'Хэвээр нь.') : `Өдөрт ${Math.round(1.6 * kg - g)} г нэмж ${Math.round(1.6 * kg)} г-д хүргэ.`, ['protein']);
  }

  const slp = series(days, 'sleep', addDays(today, -13), today).map(x => x[1]);
  if (slp.length >= 4) {
    const h = mean(slp); out.sleep = h;
    add('sleep', h >= 7 ? 'good' : h > 6 ? 'warn' : 'bad', h >= 7 ? 'Нойр хангалттай' : 'Нойр дутуу', `Дунджаар ${fmt(h, 1)} цаг унтсан.`,
      h >= 7 ? 'Хэвээр нь.' : `Унтах цагаа ${Math.round((7.5 - h) * 60 / 5) * 5} минутаар урагшлуул.`, ['sleep', 'sleepperf']);
  }

  // training: average week over up to four weeks, starting from the first logged set
  const recent = sets.filter(s => s.date >= from && s.date <= today && exercises[s.ex]);
  if (recent.length) {
    const first = recent.reduce((a, s) => s.date < a ? s.date : a, today);
    const weeks = clamp((t0 - dayNum(first) + 1) / 7, 1, 4);
    const v = volume(sets, exercises, from, today);
    out.weekly = Object.fromEntries(Object.entries(v).map(([m, x]) => [m, x / weeks]));
    out.last7 = volume(sets, exercises, addDays(today, -6), today);
    const trained = Object.keys(MUSCLES).filter(m => out.weekly[m] > 0);
    const low = Object.keys(MUSCLES).filter(m => m !== 'traps' && out.weekly[m] < 4);
    const high = trained.filter(m => out.weekly[m] > 20);
    const names = a => a.map(m => MUSCLES[m]).join(', ');
    if (low.length) add('volume', low.length > 5 ? 'bad' : 'warn', 'Зарим булчинд сет дутуу', `Долоо хоногт 4 сет хүрэхгүй: ${names(low)}.`, 'Нэг нэг хүнд сет нэмж 4 давуул. Бага volume гэхдээ үүнээс доош ороход өсөлт бараг илрэхгүй.', ['volume', 'single']);
    else add('volume', 'good', 'Бүх булчинд сет хүрэлцэж байна', 'Булчин бүр долоо хоногт 4-өөс дээш хүнд сет авч байна.', 'Бага volume, өндөр intensity-ийн үр ашигтай хүрээ нь 5–10 сет.', ['volume', 'single']);
    if (high.length) add('volume', 'warn', 'Зарим булчинд сет хэт олон', `20-оос дээш: ${names(high)}.`, 'Сет хасаад тус бүрийг failure-т ойртуулж болно. Энэ хүрээнд нэмэлт сетийн ашиг бага.', ['volume']);

    const rir = mean(recent.map(s => s.rir)); out.rir = rir;
    add('effort', rir <= 2 ? 'good' : rir <= 3 ? 'warn' : 'bad', rir <= 2 ? 'Intensity сайн' : 'Сетээ эрт зогсоож байна', `Дунджаар ${fmt(rir, 1)} давталт үлдээж байна (RIR).`,
      rir <= 2 ? (rir < 0.5 ? 'Том дасгал дээр 1 RIR үлдээвэл ядаргаа багасна, өсөлт бараг хэвээр.' : 'Хэвээр нь.') : 'Цөөн сеттэй тул сет бүрээ 0–2 RIR хүртэл хий.', ['effort', 'rir']);

    // strength per exercise over six weeks
    out.strength = {};
    for (const id of new Set(recent.map(s => s.ex))) {
      const h = strengthHistory(sets, id, exercises, kg).filter(x => x[0] >= t0 - 41), t = trend(h);
      if (t && t.n >= 4 && t.span >= 14) out.strength[id] = { perWeek: t.slope * 7 / t.at(t0) * 100, se: t.se / 1.73 * 7 / t.at(t0) * 100, now: t.at(t0) };
    }
    const ids = Object.keys(out.strength);
    if (ids.length) {
      const stuck = ids.filter(i => out.strength[i].perWeek < Math.max(0.1, out.strength[i].se)) /* gain must exceed its own noise */, up = ids.length - stuck.length;
      const base = out.findings.filter(f => ['energy', 'protein', 'sleep', 'effort'].includes(f.area) && f.level !== 'good');
      const stuckMuscles = [...new Set(stuck.flatMap(i => exercises[i].direct))];
      const many = stuckMuscles.some(m => out.weekly[m] > 18);
      add('progress', !stuck.length ? 'good' : up >= stuck.length ? 'warn' : 'bad',
        stuck.length ? 'Зарим дасгалд хүч нэмэгдсэн нь харагдахгүй байна' : 'Бүх дасгалд хүч нэмэгдэж байна',
        stuck.length ? `Сүүлийн 6 долоо хоногт тодорхой өсөөгүй: ${stuck.map(i => exercises[i].name).join(', ')}.` : `${ids.length} дасгалын тооцоолсон 1RM өсөж байна.`,
        !stuck.length ? 'Хөтөлбөрөө битгий соль.'
          : base.length ? `Эхлээд үүнийг зас: ${base.map(f => f.title.toLowerCase()).join(', ')}. Тэгээд 2 долоо хоног хараад дасгалаа өөрчил.`
          : many ? 'Сет олон атал зогссон тул нэг долоо хоног сетээ хоёр дахин цөөл.' : 'Хоол, нойр, intensity дажгүй тул тэр булчинд долоо хоногт 1–2 сет нэм.', ['volume']);
    }
  } else add('volume', 'warn', 'Дасгал бүртгээгүй', 'Сүүлийн 28 хоногт сет алга.', 'Дасгалаа бүртгэвэл булчин тус бүрийг тооцно.');

  // body composition: say nothing the scale cannot see
  const comp = [];
  for (const d of Object.keys(days).sort()) if (d >= addDays(today, -56) && d <= today && Number.isFinite(days[d].kg) && Number.isFinite(days[d].fat)) comp.push([dayNum(d), days[d].kg, days[d].fat]);
  const lean = trend(comp.map(c => [c[0], c[1] * (1 - c[2] / 100)])), fat = trend(comp.map(c => [c[0], c[1] * c[2] / 100]));
  if (lean && lean.n >= 8 && lean.span >= 21) {
    out.comp = { lean: lean.slope * lean.span, fat: fat.slope * fat.span, error: kg * 0.021, span: lean.span };
    const c = out.comp, clear = Math.abs(c.lean) > c.error;
    add('body', clear ? (c.lean > 0 ? 'good' : 'bad') : 'info', clear ? (c.lean > 0 ? 'Өөхгүй жин нэмэгдсэн' : 'Өөхгүй жин буурсан') : 'Булчингийн өөрчлөлт жингийн алдаанаас бага',
      `${c.span} хоногт өөхгүй жин ${fmt(c.lean, 1, true)} кг, өөх ${fmt(c.fat, 1, true)} кг. Хэмжилтийн алдаа ±${fmt(c.error, 1)} кг.`,
      clear ? 'Өөхгүй жинд ус, гликоген багтдаг. Хүчний өсөлттэй нь хамт хар.' : 'Булчин нэмэгдсэн эсэхийг одоохондоо хүчний өсөлт, тойргийн хэмжээгээр дүгнэ.', ['bia']);
  }

  const wt = trend(waists);
  if (waist) {
    const change = wt && wt.n >= 4 && wt.span >= 21 ? wt.slope * 28 : null, ratio = waist / profile.height;
    out.waistChange = change;
    add('waist', ratio >= 0.5 || change > 1 ? 'warn' : 'good', change === null ? 'Бүсэлхийг цааш хэмж' : change < -0.5 ? 'Хэвлийн өөх буурч байна' : change > 0.5 ? 'Хэвлийн өөх нэмэгдэж байна' : 'Бүсэлхий тогтвортой',
      `Бүсэлхий ${fmt(waist, 1)} см${change === null ? '' : `, 4 долоо хоногт ${fmt(change, 1, true)} см`}. Өндрийн ${fmt(ratio * 100, 0)}%.`,
      'Хэвлийн дасгал булчинг нь өсгөнө. Өөх нь голдуу нийт илчлэгийн дутагдлаар багасдаг.', ['spot', 'spot2']);
  }

  if (steps.length >= 7) {
    out.steps = mean(steps);
    if (out.steps < 5000) add('steps', 'warn', 'Алхалт бага', `Өдөрт дунджаар ${Math.round(out.steps)} алхам.`, 'Өдөрт 2000 алхам нэм. Булчинд шууд нөлөөгүй ч эрүүл мэнд, илчлэгийн зарцуулалтад нэмэр.', ['steps']);
  }
  const rank = { bad: 0, warn: 1, info: 2, good: 3 };
  out.findings.sort((a, b) => rank[a.level] - rank[b.level]);
  return out;
}

export function fmt(x, digits = 0, sign = false) {
  const s = Math.abs(x).toFixed(digits);
  return (Number(s) === 0 ? '' : x < 0 ? '−' : sign ? '+' : '') + s;
}

// ---------- import ----------
export const LIMITS = { kg: [25, 300], fat: [3, 70], waist: [40, 200], kcal: [0, 12000], protein: [0, 600], steps: [0, 100000], sleep: [0.5, 20] };
const SECTION = { weight: 'kg', fat: 'fat', waist: 'waist', kcal: 'kcal', protein: 'protein', steps: 'steps', sleep: 'sleep' };
const SUMMED = new Set(['kcal', 'protein', 'steps']);

export function number(text, whole = false) {
  let s = String(text).replace(/[\s\u00a0\u202f]/g, '').match(/-?[\d.,]+/)?.[0];
  if (!s) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf('.') > s.lastIndexOf(',') ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (whole && /^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(',', '.');
  return Number(s);
}

const put = (days, date, key, value) => {
  const [lo, hi] = LIMITS[key];
  if (!(value >= lo && value <= hi)) return 0;
  (days[date] ||= {})[key] = Math.round(value * 100) / 100;
  return 1;
};

function sleepByNight(starts, ends, kinds) {
  const nights = {};
  starts.forEach((s, i) => {
    const a = Date.parse(s.slice(0, 19) + 'Z'), b = Date.parse(ends[i].slice(0, 19) + 'Z');
    if (!(b > a) || /awake/i.test(kinds[i])) return;
    const night = new Date(a + 6 * 36e5).toISOString().slice(0, 10); // after 18:00 counts for the next morning
    ((nights[night] ||= { asleep: [], bed: [] })[/in ?bed/i.test(kinds[i]) ? 'bed' : 'asleep']).push([a, b]);
  });
  const out = {};
  for (const [night, n] of Object.entries(nights)) { // union, so watch + phone do not count twice
    let total = 0, end = -Infinity;
    for (const [a, b] of (n.asleep.length ? n.asleep : n.bed).sort((x, y) => x[0] - y[0])) { total += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); }
    out[night] = total / 36e5;
  }
  return out;
}

// Text made by the iOS Shortcut: a section name, then all dates, then all values.
export function parseHealth(text) {
  const parts = {}; let cur = null;
  for (const line of text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('‹'))) { // ‹…› = template line left unfilled
    const key = SECTION[line.toLowerCase().replace(/:$/, '')];
    if (key) cur = parts[key] = [];
    else if (cur) cur.push(line);
  }
  if (!Object.keys(parts).length) throw new Error('Health-ийн дата биш байна. Эхлээд Shortcut-аа ажиллуул.');
  const days = {}; let count = 0;
  for (const [key, lines] of Object.entries(parts)) {
    if (!lines.length) continue;
    const dates = lines.filter(l => /^\d{4}-\d\d-\d\d/.test(l)), values = lines.filter(l => !/^\d{4}-\d\d-\d\d/.test(l));
    if (dates.length !== values.length * (key === 'sleep' ? 2 : 1) || !dates.length)
      throw new Error(`«${key}» хэсэгт огноо ${dates.length}, утга ${values.length} байна. Shortcut дахь огнооны хэлбэр ISO 8601 эсэхийг шалга.`);
    if (key === 'sleep') {
      const n = values.length;
      for (const [d, h] of Object.entries(sleepByNight(dates.slice(0, n), dates.slice(n), values))) count += put(days, d, 'sleep', h);
      continue;
    }
    const groups = {};
    dates.forEach((d, i) => {
      let v = number(values[i], key === 'kcal' || key === 'steps');
      if (/lb/i.test(values[i])) v *= 0.45359237;
      if (/kj/i.test(values[i])) v /= 4.184;
      if (/\bin\b/i.test(values[i])) v *= 2.54;
      if (key === 'fat' && v <= 1) v *= 100;
      if (Number.isFinite(v)) (groups[d.slice(0, 10)] ||= []).push(v);
    });
    for (const [d, a] of Object.entries(groups)) count += put(days, d, key, SUMMED.has(key) ? a.reduce((x, y) => x + y, 0) : mean(a));
  }
  return { days, count };
}

// Cronometer web export: Daily Nutrition or Food & Recipe Entries.
export function parseCronometer(text) {
  const rows = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map(l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '')));
  const head = rows.shift() || [], at = re => head.findIndex(h => re.test(h));
  const d = at(/^(date|day)$/i), k = at(/^energy \(kcal\)/i), p = at(/^protein \(g\)/i);
  if (d < 0 || k < 0 || p < 0) throw new Error('Cronometer-ийн Daily Nutrition CSV биш байна.');
  const sum = {};
  for (const r of rows) if (/^\d{4}-\d\d-\d\d$/.test(r[d])) { const s = sum[r[d]] ||= [0, 0]; s[0] += Number(r[k]) || 0; s[1] += Number(r[p]) || 0; }
  const days = {}; let count = 0;
  for (const [date, [kc, pr]] of Object.entries(sum)) if (kc > 0) count += put(days, date, 'kcal', kc) + put(days, date, 'protein', pr);
  return { days, count };
}
