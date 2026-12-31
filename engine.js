// Pure calculations: no DOM, no storage. Sources are listed in SOURCES and README.md.

export const MUSCLES = {
  chest: 'Цээж', back: 'Нуруу', traps: 'Трапец', fdelt: 'Мөр (урд)', sdelt: 'Мөр (хажуу)', rdelt: 'Мөр (ар)',
  biceps: 'Бицепс', triceps: 'Трицепс', quads: 'Гуя (урд)', hams: 'Гуя (ар)', glutes: 'Өгзөг', adductors: 'Гуя (дотор)', calves: 'Шилбэ', abs: 'Хэвлий', forearms: 'Шуу',
};

// load: how the lifter writes the weight. total = everything incl. bar, side = plates on one side, hand = one dumbbell / one arm
// reps: which repetition table fits (press, legpress, other). bw: share of body weight lifted. club: counts for the 100 kg club
const E = (name, direct, indirect = '', o = {}) =>
  ({ name, direct: direct.split(' '), indirect: indirect ? indirect.split(' ') : [], range: [6, 10], bw: 0, load: 'total', reps: 'other', ...o });
const HEAVY = [4, 8], LIGHT = [8, 12], HAND = { load: 'hand' }, SMITH = { load: 'side', smith: true }, PRESS = { range: HEAVY, reps: 'press' };
const free = e => ({ ...e, free: true }); // a failed rep here pins you, costs form or tires the whole body
export const EXERCISES = {
  bench: free(E('Bench press', 'chest', 'triceps fdelt', { ...PRESS, club: true })),
  smithincline: E('Smith close-grip incline press', 'chest fdelt', 'triceps', { ...PRESS, ...SMITH }),
  incline: free(E('Incline barbell press', 'chest fdelt', 'triceps', PRESS)),
  dbbench: free(E('Dumbbell bench press', 'chest', 'triceps fdelt', { ...PRESS, ...HAND })),
  chestmachine: E('Machine chest press', 'chest', 'triceps fdelt', PRESS),
  fly: E('Pec deck fly', 'chest'),
  dip: free(E('Dip', 'chest triceps', 'fdelt', { ...PRESS, bw: 1 })),
  pushup: E('Push-up', 'chest', 'triceps fdelt', { range: [8, 20], bw: 0.64, reps: 'press' }),
  ohp: free(E('Overhead press', 'fdelt', 'triceps sdelt', { ...PRESS, club: true })),
  dbpress: free(E('Dumbbell shoulder press', 'fdelt', 'triceps sdelt', { ...PRESS, ...HAND })),
  lateral: E('Dumbbell lateral raise', 'sdelt', '', { range: LIGHT, ...HAND }),
  cablelateral: E('Single-arm cable lateral raise', 'sdelt', '', { range: LIGHT, ...HAND }),
  reardelt: E('Rear delt fly / face pull', 'rdelt', 'back', { range: LIGHT }),
  pullup: free(E('Pull-up / chin-up', 'back', 'biceps rdelt', { range: HEAVY, bw: 1 })),
  pulldown: E('Lat pulldown', 'back', 'biceps rdelt'),
  row: free(E('Barbell row', 'back', 'biceps rdelt traps')),
  widerow: E('Wide-grip upper back row', 'back rdelt', 'biceps traps', { range: HEAVY }),
  cablerow: E('Close-grip row', 'back', 'biceps rdelt traps'),
  shrug: E('Shrug', 'traps'),
  curl: E('Dumbbell biceps curl', 'biceps', '', HAND),
  hammer: E('Hammer curl', 'biceps', 'forearms', { ...HAND, range: HEAVY }),
  supination: E('Single-arm supination', 'forearms', 'biceps', { ...HAND, range: HEAVY }),
  pushdown: E('Triceps pushdown', 'triceps'),
  ohext: E('Single-arm triceps extension', 'triceps', '', HAND),
  skull: E('Skull crusher', 'triceps'),
  squat: free(E('Squat', 'quads glutes', 'adductors', { range: HEAVY, club: true })),
  hack: E('Hack squat', 'quads', 'glutes', { reps: 'legpress' }),
  legpress: E('Leg press', 'quads', 'glutes adductors', { reps: 'legpress' }),
  split: free(E('Bulgarian split squat / lunge', 'quads glutes', 'adductors', HAND)),
  legext: E('Leg extension', 'quads'),
  deadlift: free(E('Deadlift', 'hams glutes', 'back traps quads', { range: [3, 6], club: true })),
  rdl: free(E('Romanian deadlift', 'hams glutes', 'back', { range: HEAVY })),
  sldl: free(E('Machine stiff-leg deadlift', 'hams glutes', 'back', { range: HEAVY })),
  legcurl: E('Seated leg curl', 'hams'),
  hipthrust: free(E('Hip thrust', 'glutes', 'hams')),
  adduction: E('Hip adduction', 'adductors'),
  calf: E('Machine calf raise', 'calves', '', { range: LIGHT }),
  smithcalf: E('Smith calf raise', 'calves', '', { ...SMITH, load: 'total' }),
  crunch: E('Cable crunch', 'abs'),
  legraise: E('Hanging leg raise', 'abs', '', { range: LIGHT }),
};

export const SOURCES = {
  volume: ['Pelland et al. 2026, Sports Med', '67 судалгаа, 2058 хүн. Сет нэмэхэд булчин илүү өсөх ч ашиг нь багасаж явдаг. 4 сетээс илэрнэ, 5–10 сет хамгийн үр ашигтай.', 'https://doi.org/10.1007/s40279-025-02344-w'],
  effort: ['Robinson et al. 2024, Sports Med', 'Мета-регресс. Сетийг failure-т ойртуулах тусам булчин илүү өсдөг, хүчинд бараг нөлөөгүй.', 'https://doi.org/10.1007/s40279-024-02069-2'],
  single: ['Hermann et al. 2025, Med Sci Sports Exerc', '42 туршлагатай хүн, дасгал бүрд нэг сет, долоо хоногт 2 удаа: 8 долоо хоногт булчин, хүч хоёулаа нэмэгдсэн.', 'https://doi.org/10.1249/MSS.0000000000003728'],
  rir: ['Refalo et al. 2024, J Sports Sci', 'Failure хүртэл болон 1–2 RIR үлдээхэд гуяны өсөлт ижил, ядаргаа нь failure дээр илүү.', 'https://doi.org/10.1080/02640414.2024.2321021'],
  load: ['Schoenfeld et al. 2017, J Strength Cond Res', '21 судалгаа. Failure хүртэл хийвэл хөнгөн, хүнд жин булчинг адил өсгөнө. Хүчинд хүнд жин илүү.', 'https://doi.org/10.1519/JSC.0000000000002200'],
  session: ['Remmert et al. 2025, SportRxiv', 'Мета-регресс, хэвлэгдээгүй preprint. Нэг өдөрт хүчинд 2 орчим шууд сет, булчинд 11 орчим сетээс цааш нэмэлт ашиг илрээгүй.', 'https://doi.org/10.51224/SRXIV.537'],
  order: ['Nunes et al. 2021, Eur J Sport Sci', '11 судалгаа. Дасгалын эхэнд хийсэн хөдөлгөөний хүч илүү өснө. Булчингийн өсөлтөд дараалал нөлөөлөөгүй.', 'https://doi.org/10.1080/17461391.2020.1733672'],
  split: ['Ramos-Campo et al. 2024, J Strength Cond Res', '14 судалгаа, 392 хүн. Нийт сет ижил бол split, full body хоёрын хүч, булчингийн өсөлт ижил.', 'https://doi.org/10.1519/JSC.0000000000004774'],
  freq: ['Schoenfeld et al. 2019, J Sports Sci', '25 судалгаа. Нийт сет ижил бол долоо хоногт хэдэн удаа хуваах нь булчинд бараг хамаагүй.', 'https://doi.org/10.1080/02640414.2018.1555906'],
  rest: ['Singer et al. 2024, Front Sports Act Living', '9 судалгаа. Сет хооронд 60 секундээс илүү амрах нь бага зэрэг дээр, 90 секундээс цааш ялгаа илрээгүй.', 'https://doi.org/10.3389/fspor.2024.1429789'],
  protein: ['Morton et al. 2018, Br J Sports Med', '49 судалгаа, 1863 хүн. Өдөрт 1.6 г/кг-аас дээш уураг нэмэлт ашиг өгөөгүй.', 'https://doi.org/10.1136/bjsports-2017-097608'],
  macro: ['Iraki et al. 2019, Sports', 'Тойм. Массын үед уураг 1.6–2.2 г/кг, өөх тос 0.5–1.5 г/кг, үлдсэн илчлэгийг нүүрс уснаас (3–5 г/кг-аас доошгүй).', 'https://doi.org/10.3390/sports7070154'],
  carbs: ['Henselmans et al. 2022, Nutrients', '49 судалгааны тойм. Хоол идсэн үед нэг булчинд 10 хүртэл сетийн дасгалд нүүрс ус нэмэх нь ихэвчлэн гүйцэтгэлийг өөрчлөөгүй. Үүнээс урт дасгалд тусалж болно.', 'https://doi.org/10.3390/nu14040856'],
  surplus: ['Iraki et al. 2019, Sports', 'Тойм. Массын үед жинг долоо хоногт 0.25–0.5%-иар нэмэх, уураг 1.6–2.2 г/кг.', 'https://doi.org/10.3390/sports7070154'],
  bigsurplus: ['Helms et al. 2023, Sports Med Open', '17 хүн. Жин хурдан нэмэх нь булчингаас илүү өөх нэмдэг.', 'https://doi.org/10.1186/s40798-023-00651-y'],
  deficit: ['Murphy & Koehler 2022, Scand J Med Sci Sports', 'Мета-анализ. Өдөрт 500 ккал орчим дутвал булчин нэмэгдэхээ больдог, хүч нэмэгдсээр байдаг.', 'https://doi.org/10.1111/sms.14075'],
  cut: ['Garthe et al. 2011, IJSNEM', '24 тамирчин. Долоо хоногт 0.7% хасахад булчин нэмэгдсэн, 1.4% хасахад нэмэгдээгүй.', 'https://doi.org/10.1123/ijsnem.21.2.97'],
  sleep: ['Nedeltcheva et al. 2010, Ann Intern Med', '10 хүн. 8.5 биш 5.5 цаг унтахад хассан жингийн өөхний хувь 55%-иар буурч, булчингийн алдагдал 60%-иар өссөн.', 'https://doi.org/10.7326/0003-4819-153-7-201010050-00006'],
  sleepperf: ['Craven et al. 2022, Sports Med', '69 судалгаа. 6 цаг ба түүнээс бага унтахад гүйцэтгэл дунджаар 7.6% муудсан.', 'https://doi.org/10.1007/s40279-022-01706-y'],
  steps: ['Paluch et al. 2022, Lancet Public Health', '15 судалгаа. Алхам олон байх тусам нас баралтын эрсдэл буурдаг.', 'https://doi.org/10.1016/S2468-2667(21)00302-9'],
  spot: ['Ramirez-Campillo et al. 2022, Human Movement', '13 судалгаа, 1158 хүн. Нэг хэсгийг дасгалжуулах нь тэр хэсгийн өөхийг тусгайлан хайлуулаагүй.', 'https://doi.org/10.5114/hm.2022.110373'],
  spot2: ['Brobakken et al. 2023, Physiol Rep', '16 хүний RCT. Хэвлийн удаан хугацааны дасгал их биеийн өөхийг илүү бууруулсан гэсэн эсрэг дүн. Давтагдаагүй.', 'https://doi.org/10.14814/phy2.15853'],
  girth: ['Gentil et al. 2020, J Clin Transl Res', '67 залуу эрэгтэй, 10–12 долоо хоног. Гараа атируулж хэмжсэн тойрог ч, ultrasound ч булчингийн өсөлтийг илрүүлсэн, хэмжээ нь яг ижил биш.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7787222/'],
  tape: ['Barrios et al. 2016, BMC Med Res Methodol', '41 хүн өөрийгөө туузаар хэмжсэн. Давтан хэмжихэд 0.2–1.9 см зөрсөн (бүсэлхий, ташаа, хүзүү).', 'https://doi.org/10.1186/s12874-016-0150-2'],
  bia: ['Siedler et al. 2023, Br J Nutr', '15 жин. Өөхний хувийн өөрчлөлтийг хэмжихэд нэг хүн дээр 1.7–2.6 хувийн алдаатай.', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10404482/'],
  rfm: ['Woolcott & Bergman 2018, Sci Rep', 'Өндөр, бүсэлхийгээр өөхний хувь тооцох RFM томьёо (DXA-тай тулгасан).', 'https://doi.org/10.1038/s41598-018-29362-1'],
  reps: ['Nuzzo et al. 2024, Sports Med', '269 судалгаа, 7289 хүн. Хувь тус бүрд хэдэн давталт хийж чаддагийг тогтоосон. 1RM-ийн тооцоо үүн дээр суурилсан.', 'https://doi.org/10.1007/s40279-023-01937-7'],
  norms: ['OpenPowerlifting, 2026-12-26', 'Допингийн шалгалттай, тоноглолгүй тэмцээнд орсон 18–39 насны хүмүүсийн дээд амжилт. Rank-ийн харьцуулалт.', 'https://www.openpowerlifting.org'],
  energy: ['Hall 2007, Br J Nutr', 'Жин өөрчлөгдөхөд өөх, булчин ямар харьцаатай явахыг тооцдог Forbes-ийн загвар.', 'https://doi.org/10.1017/S0007114507691946'],
  bmr: ['Mifflin et al. 1990, Am J Clin Nutr', 'Амрах үеийн илчлэг зарцуулалтын томьёо. Дата хангалтгүй үеийн эхний таамагт ашиглав.', 'https://doi.org/10.1093/ajcn/51.2.241'],
  concurrent: ['Schumann et al. 2022, Sports Med', '43 судалгаа. Кардиог хүчний дасгалтай хослуулах нь булчин, дээд хүчний өсөлтийг бууруулаагүй. Тэсрэх хүч бага зэрэг буурсан.', 'https://doi.org/10.1007/s40279-021-01587-7'],
  acsm: ['ACSM-ийн томьёо', 'Алхах, гүйх, шатаар өгсөхөд зарцуулах хүчилтөрөгчийг хурд, налуугаас тооцдог. Нэг хүн дээр 10–20% зөрж болно.', 'https://rdrr.io/cran/whippr/man/acsm_vo2.html'],
  compensation: ['Careau et al. 2021, Curr Biol', '1754 хүн. Нэмэлт хөдөлгөөний илчлэгийн 72% орчим нь л өдрийн нийт зарцуулалтад нэмэгддэг, үлдсэнийг бие нөхөж хэмнэдэг.', 'https://doi.org/10.1016/j.cub.2021.08.016'],
  creatine: ['Burke et al. 2023, Nutrients', '10 судалгаа. Креатин дасгалтай хамт булчинд маш бага нэмэлт ашигтай.', 'https://doi.org/10.3390/nu15092116'],
};

// ---------- dates ----------
export const isoDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayNum = s => Math.round(Date.parse(s + 'T00:00:00Z') / 864e5);
const isoDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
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

// Expenditure, followed day by day (a Kalman filter). It keeps four unknowns and corrects them with every weigh-in, each by how sure it is:
// tissue weight, daily expenditure, today's salt-and-water error (fades by a quarter a day), and the kg of water and gut content that 500 kcal more food brings.
// Known and put in directly: food and cardio of each day, and 22 kcal a day for each kg gained. A day without food counts as a usual day, with more doubt.
// shortcut: the noise sizes are set for a home scale and checked on made-up people only; fit them to real logs once there are some.
const NOISE = { scale: 0.45, salt: 0.35, fade: 0.75, drift: 20, food: 60, noFood: 250 };
export function energy(list, prior, priorSe, rho) { // list: one { kg?, kcal?, burn } for every day, oldest first
  const N = NOISE, ate = list.filter(d => d.kcal !== undefined).map(d => d.kcal), usual = mean(ate), before = mean(ate.slice(0, 7));
  let x = null, P, food = before, H;
  for (let n = 0; n < list.length; n++) {
    const d = list[n]; H = [1, 0, 1, (food - before) / 500];
    if (!x) { if (d.kg === undefined) continue; x = [d.kg, prior, 0, 0.5]; P = [[1.5, 0, 0, 0], [0, priorSe ** 2, 0, 0], [0, 0, N.salt ** 2 / (1 - N.fade ** 2), 0], [0, 0, 0, 0.16]]; }
    if (d.kg !== undefined) {
      const PH = P.map(r => dot(r, H)), miss = d.kg - dot(H, x); let S = dot(H, PH) + N.scale ** 2;
      const z = Math.abs(miss) / Math.sqrt(S); if (z > 3) S *= (z / 3) ** 2; // a weigh-in that far off (clothes, a slip) counts for less
      const K = PH.map(v => v / S); x = x.map((v, i) => v + K[i] * miss); P = P.map((r, i) => r.map((v, j) => v - K[i] * PH[j]));
    }
    if (n === list.length - 1) break; // the last day is today: its food is not over
    const eat = d.kcal ?? usual, gain = (eat - d.burn - x[1]) / rho, F = [[1, -1 / rho, 0, 0], [0, 1 - 22 / rho, 0, 0], [0, 0, N.fade, 0], [0, 0, 0, 1]];
    x = [x[0] + gain, x[1] + 22 * gain, N.fade * x[2], x[3]];
    const FP = F.map(r => P[0].map((_, j) => r.reduce((t, v, k) => t + v * P[k][j], 0))); P = FP.map(r => F.map(f => dot(r, f)));
    P[0][0] += ((d.kcal === undefined ? N.noFood : N.food) / rho) ** 2; P[1][1] += N.drift ** 2; P[2][2] += N.salt ** 2;
    food += 0.25 * (eat - food);
  }
  return { kg: x[0] + x[3] * H[3], tdee: x[1], se: Math.sqrt(P[1][1]), water: x[3] * H[3] };
}
const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);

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
export const BAR = 20;
// everything the working muscles move, from the number the lifter wrote down
export function totalLoad(kg, ex, { bodyKg = 0, smithBar = 0 } = {}) {
  return (ex.load === 'side' ? 2 * kg + (ex.smith ? smithBar || 0 : BAR) : kg) + (ex.bw || 0) * bodyKg;
}
export function writtenLoad(total, ex, { bodyKg = 0, smithBar = 0 } = {}) {
  const t = total - (ex.bw || 0) * bodyKg;
  return ex.load === 'side' ? (t - (ex.smith ? smithBar || 0 : BAR)) / 2 : t;
}
// [reps to failure, 1RM / load] from the meta-regression of Nuzzo et al. 2024 (90, 80 and 70 % of 1RM)
const REPS = {
  press: [[1, 1], [4, 1 / 0.9], [9, 1 / 0.8], [14, 1 / 0.7]],
  legpress: [[1, 1], [9, 1 / 0.9], [13, 1 / 0.8], [19, 1 / 0.7]],
  other: [[1, 1], [5, 1 / 0.9], [15, 1 / 0.7]],
};
export function repFactor(reps, table = 'other') {
  const t = REPS[table]; let i = 1;
  while (i < t.length - 1 && reps > t[i][0]) i++;
  const [a, fa] = t[i - 1], [b, fb] = t[i];
  return fa + (reps - a) / (b - a) * (fb - fa);
}
export const MAX_REPS = 15; // beyond this people differ too much for a 1RM estimate
// 1RM in the lifter's own way of writing the weight. Reps in reserve count as reps that could have been done.
export function e1rm(set, ex, ctx) {
  return writtenLoad(totalLoad(set.kg, ex, ctx) * repFactor(set.reps + (set.rir || 0), ex.reps), ex, ctx);
}
// Curve through the published efficiency tiers (4, 10, 18.5, 29 sets = 1..4 x 2.05 %); square-root best fit
export const growth = sets => Math.max(0, 1.764 * Math.sqrt(sets) - 1.48);
export const HARD_RIR = 4;
export const REST = 180; // seconds between sets, the user's choice; growth shows no difference past 90 s (SOURCES.rest), heavy sets keep their reps better

// Net kcal of a cardio session, resting cost taken off, by the ACSM equations (VO2 in ml/kg/min, 5 kcal a litre of oxygen).
// Stairs: 20 cm steps, climbing only, because a stair machine has no way down.
export function cardioKcal({ type, min, speed, incline = 0 }, kg) {
  const m = speed * 1000 / 60, g = incline / 100;
  const vo2 = type === 'stairs' ? 0.2 * speed + 1.8 * 0.2 * speed : speed < 7.5 ? 0.1 * m + 1.8 * m * g : 0.2 * m + 0.9 * m * g;
  return vo2 * kg / 1000 * 5 * min;
}
const KEEP = 0.72; // the share of extra activity that really adds to the day's total (Careau 2021)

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

export function strengthHistory(sets, exId, exercises, ctx) {
  const best = {};
  for (const s of sets) if (s.ex === exId && s.reps + s.rir <= MAX_REPS) {
    const v = e1rm(s, exercises[exId], ctx);
    if (v > 0) best[s.date] = Math.max(best[s.date] || 0, v);
  }
  return Object.keys(best).sort().map(d => [dayNum(d), best[d]]);
}

// How many reps to leave in set n of `of`. Muscle grows a little more close to failure, strength does not care, fatigue does (Robinson 2024, Refalo 2024, Hermann 2025). The split between lifts is our own reading of them.
// An own exercise counts as free when it is written as a total weight and works more than one muscle.
export function effort(ex, n = 0, of = 2) {
  const last = n >= of - 1;
  if (ex.free ?? (!ex.reps && ex.load === 'total' && ex.indirect?.length > 0)) return last ? { rir: 1, text: '1 RIR' } : { rir: 1, text: '1–2 RIR' };
  return last ? { rir: 0, text: 'failure' } : { rir: 1, text: '0–1 RIR' };
}
// Double progression: add reps until the top of the range, then add weight.
export function nextTarget(sets, exId, ex, today, baseline, of = 2) {
  // everything here is counted in reps at the planned RIR: 7 to failure is worth 6 with one left
  const { rir } = effort(ex, 0, of), plan = s => ({ ...s, reps: Math.max(1, s.reps + (s.rir || 0) - rir) });
  const all = sets.filter(s => s.ex === exId && s.date < today), past = all.map(plan), [lo, hi] = ex.range;
  // two or more reps short of the range is a test, not a growth set: same strength, written as a lighter set one rep into the range
  const fit = t => {
    if (t.reps + rir >= lo - 1 || ex.bw) return t;
    const step = t.kg >= 40 ? 2.5 : 1.25, kg = writtenLoad(totalLoad(t.kg, ex) * repFactor(t.reps + rir, ex.reps) / repFactor(lo + 1 + rir, ex.reps), ex);
    return { ...t, kg: Math.max(step, Math.floor(kg / step + 1e-9) * step), reps: lo + 1, eased: true };
  };
  if (!past.length) return baseline ? fit({ date: null, last: [], ...plan({ kg: baseline.kg, reps: baseline.reps }), rir }) : null;
  // Beat the best of the last three sessions within three weeks, not the last one: after a tired day, or a lift done late in a long session, the last one is too low a bar.
  const ctx = { bodyKg: 70 }, worth = s => totalLoad(s.kg, ex, ctx) * repFactor(s.reps + rir, ex.reps); // the body weight only ranks the lifter's own sets
  const newest = past.reduce((a, s) => s.date > a ? s.date : a, ''), dates = [...new Set(past.map(s => s.date))].sort().slice(-3).filter(d => d >= addDays(newest, -21));
  const top = past.filter(s => dates.includes(s.date)).reduce((a, s) => worth(s) >= worth(a) ? s : a), date = top.date, last = all.filter(s => s.date === date);
  if (top.reps >= hi) { // heavier: as many reps as the same strength gives there
    const step = top.kg >= 40 ? 2.5 : 1.25, kg = top.kg + Math.max(step, Math.round(top.kg * 0.025 / step) * step);
    let reps = lo; while (reps < hi && worth({ kg, reps: reps + 1 }) <= worth(top)) reps++;
    return { date, last, kg, reps, rir };
  }
  const f = fit({ date, last, kg: top.kg, reps: top.reps, rir });
  return f.eased ? f : { ...f, reps: top.reps + 1 };
}

// Lifts to act on: at least six sessions over four weeks at the present number of sets, surely next to no gain and no new best in two weeks.
// Counting only sessions at the present number of sets gives every change a fair trial before the next one.
export function stalled({ sets, exercises, profile }, ctx, today) {
  const planned = {}; for (const i of Object.values((profile.plan || DEFAULT_PLAN).sessions).flat()) planned[i.ex] = Math.min(planned[i.ex] ?? 99, i.sets);
  return Object.keys(planned).filter(id => {
    if (!exercises[id]) return false;
    const count = {}; for (const s of sets) if (s.ex === id && s.date >= addDays(today, -83) && s.date <= today) count[s.date] = (count[s.date] || 0) + 1;
    const full = sets.filter(s => count[s.date] >= planned[id]), h = strengthHistory(full, id, exercises, ctx), t = trend(h);
    if (!t || t.n < 6 || t.span < 27 || dayNum(today) - h.at(-1)[0] > 14) return false;
    const best = h.reduce((b, x) => x[1] > b[1] ? x : b);
    return (t.slope + t.se / 1.73) * 7 < 0.0025 * best[1] && dayNum(today) - best[0] >= 14; // even the hopeful end of the estimate is under 0.25% a week
  });
}
// One more set for at most two stalled lifts, while the muscle is still under ten sets a week and the lift under four a session
function moreSets(plan, ids, exercises) {
  const week = {}; for (const k of Object.values(plan.days)) for (const i of plan.sessions[k] || []) for (const m of exercises[i.ex]?.direct || []) week[m] = (week[m] || 0) + i.sets;
  const all = p => Object.values(p.sessions).flat(), pick = ids.filter(id => exercises[id].direct.every(m => week[m] < 10) && all(plan).every(i => i.ex !== id || i.sets < 4)).slice(0, 2);
  if (!pick.length) return null;
  const next = structuredClone(plan); for (const i of all(next)) if (pick.includes(i.ex)) i.sets++;
  return { ids: pick, plan: next };
}

// ---------- the analysis ----------
// Food split: protein and fat by body weight, everything left goes to carbs. Grams per pound, the way lifters say it.
export const MACRO = { p: 0.8, f: 0.3 }, LB = 2.20462;
export function macros(kg, kcal, { p, f } = MACRO) {
  const protein = p * LB * kg, oil = f * LB * kg;
  return { protein, oil, carbs: Math.max(0, (kcal - 4 * protein - 9 * oil) / 4) };
}
// An example plate for the next meal out of what is left today: boiled rice 28 g carbs and 2.7 g protein, cooked chicken breast 31 g protein per 100 g (USDA)
export function plate(left, hour) {
  const share = 1 / (hour < 11 ? 4 : hour < 15 ? 3 : hour < 19 ? 2 : 1), ten = x => Math.round(x / 10) * 10;
  const rice = Math.min(500, ten(Math.max(0, left.carbs) * share / 0.28)), chicken = Math.min(250, ten(Math.max(0, left.protein * share - rice * 0.027) / 0.31)); // no more than one sitting holds
  return { rice, chicken };
}

// The rest of today in plain foods: carbs from rice (and pasta when there is a lot), then eggs for fat, chicken for the protein still missing. USDA values, cooked.
const FOOD = { rice: [2.7, 28, 0.3], pasta: [6, 31, 1], chicken: [31, 0, 3.6], egg: [13, 1, 10] }; // protein, carbs, fat per 100 g
export function meals(left) {
  const ten = x => Math.max(0, Math.round(x / 10) * 10), c = Math.max(0, left.carbs), g = { rice: ten((c > 140 ? c / 2 : c) / 0.28), pasta: c > 140 ? ten(c / 2 / 0.31) : 0, egg: 0, chicken: 0 };
  const sum = k => Object.entries(g).reduce((t, [f, x]) => t + x * FOOD[f][k] / 100, 0);
  g.egg = 50 * Math.max(0, Math.min(6, Math.floor((left.oil - sum(2)) / 6.5), Math.floor((left.protein - sum(0)) / 6.5)));
  g.chicken = ten((left.protein - sum(0)) / 0.31);
  return { ...g, protein: sum(0), carbs: sum(1), oil: sum(2), kcal: 4 * (sum(0) + sum(1)) + 9 * sum(2) };
}

export const PACE = { gain: [0.25, 0.35, 0.5], hold: [-0.15, 0, 0.15], cut: [-1, -0.7, -0.4] }; // % of body weight per week

export function analyse({ days, sets, profile, exercises, goals = {}, cardio = [], partial = {} }, today) {
  const from = addDays(today, -27), yesterday = addDays(today, -1);
  const out = { today, findings: [], enough: {} };
  const add = (area, level, title, detail, action, src = [], change) => out.findings.push({ area, level, title, detail, action, src, change });

  const allKg = series(days, 'kg', '0000', today);
  if (!allKg.length || !profile) return { ...out, empty: true };
  const kgPts = series(days, 'kg', from, today), kgTrend = trend(kgPts);
  const weightOk = !!kgTrend && kgTrend.n >= 8 && kgTrend.span >= 13;
  const t0 = dayNum(today);
  let kg = weightOk ? kgTrend.at(t0) : mean(allKg.slice(-5).map(p => p[1]));
  out.enough.weight = weightOk;

  // body fat: scale if present, else waist formula, else a population guess
  const bia = series(days, 'fat', addDays(today, -13), today).map(p => p[1]);
  const waists = series(days, 'waist', addDays(today, -56), today);
  const waist = waists.at(-1)?.[1];
  out.fatFrom = bia.length ? 'scale' : waist ? 'waist' : 'guess';
  const fatPct = clamp(bia.length ? mean(bia) : waist ? rfm(profile.sex, profile.height, waist) : profile.sex === 'f' ? 28 : 20, 4, 60);
  const rho = density(kg * fatPct / 100);

  // expenditure: formula first, corrected by what weight did at the logged intake
  const p = { ...profile, kg };
  const steps = series(days, 'steps', from, yesterday).map(x => x[1]);
  const trainDays = new Set(sets.filter(s => s.date >= from && s.date <= today).map(s => s.date)).size / 4;
  const runs = cardio.filter(c => c.date >= from && c.date <= today), burnt = d => runs.filter(c => c.date > addDays(today, -d)).reduce((t, c) => t + cardioKcal(c, kg), 0) / d;
  const burnNow = burnt(14); // kcal a day
  out.cardio = { week: runs.filter(c => c.date > addDays(today, -7)).reduce((t, c) => t + c.min, 0), burn: burnNow, times: runs.filter(c => c.date > addDays(today, -7)).length };
  const prior = bmr(p) * 1.3 + (steps.length ? mean(steps) : 6000) * 0.0005 * kg + trainDays * 250 / 7;
  const priorSe = 300;
  const eaten = series(days, 'kcal', from, yesterday);
  // below half: almost certainly a half-logged day; also a low day last imported before its evening, whose dinner is not in yet
  const usual = eaten.length ? [...eaten].map(x => x[1]).sort((x, y) => x - y)[eaten.length >> 1] : 0;
  const full = eaten.filter(x => x[1] >= prior * 0.5 && !(partial[isoDay(x[0])] && x[1] < usual * 0.8));
  out.skippedDays = eaten.length - full.length;
  const intakeOk = full.length >= 10;
  out.enough.intake = intakeOk; out.have = { kg: kgPts.length, food: full.length };
  const kcal = full.length ? mean(full.map(x => x[1])) : null;
  let tdee = prior, tdeeSe = priorSe;
  if (weightOk && intakeOk) {
    const ok = d => { const v = days[d]?.kcal; return Number.isFinite(v) && v >= prior * 0.5 && !(partial[d] && v < usual * 0.8) ? v : undefined; }, first = Object.keys(days).filter(d => d >= addDays(today, -84) && Number.isFinite(days[d].kg)).sort()[0];
    const list = Array.from({ length: t0 - dayNum(first) + 1 }, (_, i) => { const d = addDays(first, i); return { kg: Number.isFinite(days[d]?.kg) ? days[d].kg : undefined, kcal: ok(d), burn: 0 }; });
    const walk = series(days, 'steps', first, yesterday), usualWalk = walk.length ? mean(walk.map(x => x[1])) : 0, step = KEEP * 0.0005 * kg; // more or fewer steps than usual are a known change too
    for (const [n, v] of walk) list[n - dayNum(first)].burn += step * (v - usualWalk);
    for (const c of cardio) { const d = list[dayNum(c.date) - dayNum(first)]; if (d) d.burn += KEEP * cardioKcal(c, kg); }
    const e = energy(list, prior, priorSe, rho), lately = walk.filter(x => x[0] >= t0 - 14).map(x => x[1]); tdee = e.tdee + (lately.length >= 4 ? step * (mean(lately) - usualWalk) : 0); tdeeSe = e.se; kg = e.kg; out.water = Math.abs(e.water) >= 0.2 ? e.water : 0;
  }
  tdee += KEEP * burnNow;
  const fatKg = kg * fatPct / 100;
  Object.assign(out, { kg, fatPct, fatKg, leanKg: kg - fatKg, waist });
  Object.assign(out, { tdee, tdeeSe, kcal, measured: weightOk && intakeOk });

  const ctx = out.ctx = { bodyKg: kg, smithBar: profile.smithBar || 0 };

  // targets
  const [lo, mid, hi] = PACE[profile.mode];
  let targetKcal = tdee + mid / 100 * kg / 7 * rho;
  if (profile.mode === 'cut') targetKcal = Math.max(targetKcal, tdee - 500, bmr(p));
  out.targetKcal = targetKcal;
  out.macro = macros(kg, targetKcal, profile.macro);
  out.proteinTarget = [out.macro.protein, Math.max(2.2 * kg, out.macro.protein)];

  // pace and projection
  // with food logged the energy balance gives the pace of tissue, about three times closer than a line through the scale, which water bends
  if (out.measured) { out.pace = (kcal - tdee) * 7 / rho / kg * 100; out.paceSe = tdeeSe * 7 / rho / kg * 100; }
  else if (weightOk) { out.pace = kgTrend.slope * 7 / kg * 100; out.paceSe = kgTrend.se * 7 / kg * 100; }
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
      r > 2.4 ? 'Үүнээс ихийг идэх нь булчинд нэмэр болохгүй.' : g >= out.macro.protein * 0.95 ? 'Хэвээр нь.' : `Өдөрт ${Math.round(out.macro.protein - g)} г нэмж ${Math.round(out.macro.protein)} г-д хүргэ.`, ['protein']);
  }

  // the lifter's own split: fat above its share is carbs not eaten
  const intake = key => series(days, key, addDays(today, -14), yesterday).map(x => x[1]), oils = intake('oil'), carbs = intake('carbs');
  if (oils.length >= 4 && carbs.length >= 4) {
    const o = out.oil = mean(oils), c = out.carbs = mean(carbs), T = out.macro, facts = `Дунджаар ${Math.round(c)} г нүүрс ус, ${Math.round(o)} г өөх тос. Зорилт ${Math.round(T.carbs)} ба ${Math.round(T.oil)} г.`;
    if (o < 0.5 * kg) add('macro', 'warn', 'Өөх тос хэт бага', facts, `Өдөрт ${Math.round(T.oil - o)} г нэм: өндөг, самар, загас.`, ['macro']);
    else if (o > T.oil * 1.3 && c < T.carbs * 0.95) add('macro', 'warn', 'Өөх тос нүүрс усны оронд орж байна', facts, `Өөх тосноос ${Math.round(o - T.oil)} г хасаад нүүрс ус ${Math.round((o - T.oil) * 9 / 4)} г нэм. Илчлэг хэвээр үлдэнэ.`, ['macro', 'carbs']);
    else add('macro', 'good', 'Нүүрс ус, өөх тосны хуваарь зөв', facts, 'Хэвээр нь.', ['macro']);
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
    const low = Object.keys(MUSCLES).filter(m => !['traps', 'forearms', 'adductors'].includes(m) && out.weekly[m] < 4);
    const high = trained.filter(m => out.weekly[m] > 20);
    const names = a => a.map(m => MUSCLES[m]).join(', ');
    if (t0 - dayNum(first) < 7) { /* the first week is not over: every muscle not reached yet would look neglected */ }
    else if (low.length) add('volume', low.length > 5 ? 'bad' : 'warn', 'Зарим булчинд сет дутуу', `Долоо хоногт 4 сет хүрэхгүй: ${names(low)}.`, 'Нэг нэг хүнд сет нэмж 4 давуул. Бага volume гэхдээ үүнээс доош ороход өсөлт бараг илрэхгүй.', ['volume', 'single']);
    else add('volume', 'good', 'Бүх булчинд сет хүрэлцэж байна', 'Булчин бүр долоо хоногт 4-өөс дээш хүнд сет авч байна.', 'Бага volume, өндөр intensity-ийн үр ашигтай хүрээ нь 5–10 сет.', ['volume', 'single']);
    if (high.length) add('volume', 'warn', 'Зарим булчинд сет хэт олон', `20-оос дээш: ${names(high)}.`, 'Сет хасаад тус бүрийг failure-т ойртуулж болно. Энэ хүрээнд нэмэлт сетийн ашиг бага.', ['volume']);

    const rir = mean(recent.map(s => s.rir)); out.rir = rir;
    add('effort', rir <= 2 ? 'good' : rir <= 3 ? 'warn' : 'bad', rir <= 2 ? 'Intensity сайн' : 'Сетээ эрт зогсоож байна', `Дунджаар ${fmt(rir, 1)} давталт үлдээж байна (RIR).`,
      rir <= 2 ? (rir < 0.5 ? 'Том дасгал дээр 1 RIR үлдээвэл ядаргаа багасна, өсөлт бараг хэвээр.' : 'Хэвээр нь.') : 'Цөөн сеттэй тул сет бүрээ 0–2 RIR хүртэл хий.', ['effort', 'rir']);

    // strength per exercise: slope over the last twelve weeks
    out.strength = {};
    for (const id of new Set(recent.map(s => s.ex))) {
      const h = strengthHistory(sets, id, exercises, ctx).filter(x => x[0] >= t0 - 83), t = trend(h);
      if (t && t.n >= 4 && t.span >= 14) {
        const now = t.at(h.at(-1)[0]);
        out.strength[id] = { n: t.n, now, slope: t.slope * 7, slopeSe: t.se / 1.73 * 7, perWeek: t.slope * 7 / now * 100, se: t.se / 1.73 * 7 / now * 100 };
      }
    }
    out.stalled = stalled({ sets, exercises, profile }, ctx, today);
    const ids = Object.keys(out.strength);
    if (ids.length) {
      const stuck = ids.filter(i => out.strength[i].perWeek < Math.max(0.1, out.strength[i].se)) /* gain must exceed its own noise */, up = ids.length - stuck.length;
      const base = out.findings.filter(f => ['energy', 'protein', 'sleep', 'effort'].includes(f.area) && f.level !== 'good');
      const stuckMuscles = [...new Set(stuck.flatMap(i => exercises[i].direct))];
      const many = stuckMuscles.some(m => out.weekly[m] > 18);
      const more = !base.length && !many ? moreSets(profile.plan || DEFAULT_PLAN, out.stalled, exercises) : null;
      add('progress', !stuck.length ? 'good' : up >= stuck.length ? 'warn' : 'bad',
        stuck.length ? 'Зарим дасгалд хүч нэмэгдсэн нь харагдахгүй байна' : 'Бүх дасгалд хүч нэмэгдэж байна',
        stuck.length ? `Сүүлийн 12 долоо хоногт тодорхой өсөөгүй: ${stuck.map(i => exercises[i].name).join(', ')}.` : `${ids.length} дасгалын тооцоолсон 1RM өсөж байна.`,
        !stuck.length ? 'Хөтөлбөрөө битгий соль.'
          : base.length ? `Эхлээд үүнийг зас: ${base.map(f => f.title.toLowerCase()).join(', ')}. Тэгээд 2 долоо хоног хараад дасгалаа өөрчил.`
          : many ? 'Сет олон атал зогссон тул нэг долоо хоног сетээ хоёр дахин цөөл.' : more ? `Хоол, нойр, intensity дажгүй. ${more.ids.map(i => exercises[i].name).join(', ')}: 1 сет нэмээд 6 удаа хийж үз.` : out.stalled.length ? 'Сет хангалттай байна. Зогссон дасгалаа ижил булчингийн өөр дасгалаар соль.' : 'Дахиад хэдэн удаа хий. Одоогоор өөрчлөх хангалттай баримт алга.', ['volume'], more && { label: '1 сет нэмэх', plan: more.plan });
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

  out.size = sizes(days, today);
  const grown = Object.entries(out.size).filter(([, x]) => x.change !== null);
  if (grown.length) {
    const up = grown.filter(([k, x]) => x.change >= GIRTH[k][1]), down = grown.filter(([k, x]) => x.change <= -GIRTH[k][1]), names = l => l.map(([k]) => GIRTH[k][0]).join(', '), w = sinceFirst(series(days, 'waist', addDays(today, -180), today)), fatter = w !== null && w >= 1.5;
    add('size', down.length && !up.length && profile.mode !== 'cut' ? 'warn' : up.length ? fatter ? 'warn' : 'good' : 'info',
      up.length ? `${names(up)} томорсон${fatter ? ', бүсэлхий ч бас' : ''}` : down.length ? `${names(down)} багассан` : 'Тойргийн өөрчлөлт хэмжилтийн алдаанаас бага',
      `${grown.map(([k, x]) => `${GIRTH[k][0]} ${fmt(x.change, 1, true)} см (${x.span} хоногт)`).join(', ')}.${w === null ? '' : ` Бүсэлхий ${fmt(w, 1, true)} см.`}`,
      up.length ? fatter ? 'Нэмсэн жингийн нэг хэсэг өөх байна. Илчлэгийн зорилтоосоо бүү хэтэр.' : w === null ? 'Бүсэлхийгээ бас хэмж: тэр нь нэмэгдээгүй бол томорсон хэсэг нь голдуу булчин.' : 'Бүсэлхий бараг нэмэгдээгүй тул голдуу булчин. Хэвээр нь үргэлжлүүл.' : down.length ? profile.mode === 'cut' ? 'Өөх буурахад тойрог ч багасна. Хүч чинь буураагүй бол булчин хэвээрээ.' : 'Дараагийн удаа яг ижил газар, ижил цагт дахин хэмж. Дахиад бага гарвал илчлэг, уургаа шалга.' : 'Сарын дараа яг ижил газар дахин хэмж. Тэр хүртэл хүчний өсөлтөө хар.', ['girth', 'tape']);
  }

  out.lifts = lifts({ sets, exercises, profile, goals }, out, today);
  out.rank = rank({ days, sets, profile, exercises }, out, today);

  if (steps.length >= 7) {
    out.steps = mean(steps);
    if (out.steps < 5000) add('steps', 'warn', 'Алхалт бага', `Өдөрт дунджаар ${Math.round(out.steps)} алхам.`, 'Өдөрт 2000 алхам нэм. Булчинд шууд нөлөөгүй ч эрүүл мэнд, илчлэгийн зарцуулалтад нэмэр.', ['steps']);
  }
  // sessions planned and done over two weeks, once two weeks are there
  const began = sets.length ? sets.reduce((a, s) => s.date < a ? s.date : a, today) : today;
  if (t0 - dayNum(began) >= 13) {
    const need = Object.keys((profile.plan || DEFAULT_PLAN).days).length * 2, did = new Set(sets.filter(s => s.date > addDays(today, -14) && s.date <= today).map(s => s.date)).size;
    out.attend = { need, did };
    if (need) add('attend', did >= need * 0.9 ? 'good' : did >= need * 0.7 ? 'warn' : 'bad', did >= need * 0.9 ? 'Дасгалаа алгасаагүй' : 'Дасгал алгасаж байна', `Сүүлийн 14 хоногт ${need} дасгалаас ${did} хийсэн.`,
      did >= need * 0.9 ? 'Хэвээр нь.' : 'Алгассан өдрийг амралтын өдрөө нөх. Тогтмол амждаггүй бол хөтөлбөрөө цөөн өдөртэй болго: нийт сет ижил бол өдрийн тоо бараг хамаагүй.', ['freq']);
  }
  if (out.cardio.week) {
    const hungry = out.findings.some(f => f.area === 'energy' && f.level !== 'good') && out.pace < lo && profile.mode !== 'cut';
    add('cardio', hungry ? 'warn' : 'good', hungry ? 'Кардиогийн илчлэгийг нөхөж идээгүй байна' : 'Кардио булчинд саад болохгүй', `Сүүлийн 7 хоногт ${Math.round(out.cardio.week)} минут. Өдөрт дунджаар ${Math.round(out.cardio.burn)} ккал.`,
      hungry ? `Кардиогоо үлдээгээд өдрийн зорилтоо гүйцээж ид: ${Math.round(targetKcal / 10) * 10} ккал. Кардио үүнд аль хэдийн орсон.` : 'Хүчний дасгалын дараа хий. Өдрийн илчлэгийн зорилтод аль хэдийн орсон, нэмж идэх хэрэггүй.', ['concurrent', 'acsm', 'compensation']);
  }
  confidence(out, { protein: prot.length, food: Math.min(oils.length, carbs.length), sleep: slp.length, steps: steps.length, waist: wt, first: recent.length ? t0 - dayNum(recent.reduce((a, s) => s.date < a ? s.date : a, today)) + 1 : 0 });
  const order = { bad: 0, warn: 1, info: 2, good: 3 };
  out.findings.sort((a, b) => order[a.level] - order[b.level]);
  return out;
}

// Tape around the muscles, once a month. The second value is the smallest change in cm that counts: our own cautious choice, as nobody measured the error of taping one's own arm, chest or thigh.
export const GIRTH = { arm: ['Гар', 0.7], chest: ['Цээж', 1.5], thigh: ['Гуя', 1] };
const sinceFirst = p => p.length > 1 && p.at(-1)[0] - p[0][0] >= 21 ? p.at(-1)[1] - p[0][1] : null;
const sizes = (days, today) => Object.fromEntries(Object.keys(GIRTH).map(k => [k, series(days, k, addDays(today, -180), today)]).filter(([, p]) => p.length).map(([k, p]) => [k, { now: p.at(-1)[1], change: sinceFirst(p), span: p.at(-1)[0] - p[0][0], n: p.length }]));

// How far each finding can be trusted, from the amount of the lifter's own data behind it. 0 = early sign, 1 = fair, 2 = firm. `basis` says on what, `next` what makes it firmer.
// The steps are our own choice. For calories they follow the filter's error, which on simulated people was about 190 kcal after 2 weeks, 140 after 4 and 90 after 8.
function confidence(a, n) {
  const count = (have, mid, high, what) => ({ level: have >= high ? 2 : have >= mid ? 1 : 0, basis: `${what} ${have} өдөр бүртгэсэн`, next: have >= high ? '' : `${have >= mid ? high : mid} өдөр болоход батжина` });
  const food = () => !a.measured ? { level: 0, basis: 'Зарцуулалт нь томьёоны таамаг', next: '10 өдөр хоолоо бүтэн бүртгэхэд батжина' }
    : { level: a.tdeeSe <= 110 ? 2 : a.tdeeSe <= 160 ? 1 : 0, basis: `Зарцуулалтын алдаа ±${Math.round(a.tdeeSe / 10) * 10} ккал`, next: a.tdeeSe <= 110 ? '' : 'Жин, хоолоо өдөр бүр бүртгэхэд багасна' };
  const seen = Object.values(a.strength || {}).map(s => s.n).sort((x, y) => x - y), mid = seen[seen.length >> 1] || 0;
  const rules = {
    energy: f => { const s = food(); return f.level === 'warn' && s.level ? { level: 1, basis: `${s.basis}, хурд чинь зорилтот хүрээнд байж ч магадгүй`, next: 'Тоог биш, чиглэлийг нь дага' } : s; }, // a gap smaller than its own error is never firm
    cardio: () => { const f = food(); return { ...f, level: Math.min(f.level, 1), basis: 'Кардиогийн илчлэг томьёоноос', next: '' }; }, // the formula is 10-20% off for one person however long they log
    protein: () => count(n.protein, 7, 10, 'Сүүлийн 2 долоо хоногт'), macro: () => count(n.food, 7, 10, 'Сүүлийн 2 долоо хоногт'), sleep: () => count(n.sleep, 7, 10, 'Сүүлийн 2 долоо хоногт'), steps: () => count(n.steps, 10, 20, 'Сүүлийн 4 долоо хоногт'),
    volume: () => ({ ...count(n.first, 14, 21, ''), basis: `Дасгалаа ${n.first} өдөр бүртгэсэн` }),
    effort: () => ({ level: n.first >= 14 ? 1 : 0, basis: 'RIR-ийг өөрөө баримжаалдаг', next: '' }),
    progress: () => ({ level: mid >= 10 ? 2 : mid >= 6 ? 1 : 0, basis: `Дасгал бүрийг ${mid} орчим удаа хийсэн`, next: mid >= 10 ? '' : `${mid >= 6 ? 10 : 6} удаа болоход батжина` }),
    body: () => ({ level: Math.abs(a.comp.lean) > a.comp.error ? 1 : 0, basis: 'Жингийн өөхний хэмжилт усаар хэлбэлздэг', next: '' }),
    waist: () => { const k = n.waist?.n || 0; return { level: k >= 6 && n.waist.span >= 35 ? 2 : k >= 4 && n.waist.span >= 21 ? 1 : 0, basis: `Бүсэлхийг 8 долоо хоногт ${k} удаа хэмжсэн`, next: k >= 6 && n.waist.span >= 35 ? '' : 'Долоо хоног бүр хэмжихэд батжина' }; },
    size: () => { const k = Math.max(...Object.values(a.size).filter(x => x.change !== null).map(x => x.n)); return { level: k >= 3 ? 1 : 0, basis: `Туузаар ${k} удаа хэмжсэн, нэг удаагийн алдаа нь см орчим`, next: k >= 3 ? '' : '3 дахь хэмжилтээр батжина' }; },
    attend: () => ({ level: 2, basis: 'Бүртгэсэн дасгалыг тоолсон', next: '' }),
  };
  for (const f of a.findings) if (f.src.length && rules[f.area]) f.sure = rules[f.area](f);
}

// ---------- is it working ----------
const FIRST = ['attend', 'energy', 'protein', 'effort', 'progress', 'volume', 'sleep', 'macro', 'cardio', 'waist', 'steps']; // what costs muscle most comes first: our own order, from the studies above
export function verdict(a) {
  if (a.empty) return { state: 'early', weight: null, strength: null, block: null };
  const energy = a.findings.find(f => f.area === 'energy'), s = Object.values(a.strength || {}), up = s.filter(x => x.perWeek >= Math.max(0.1, x.se)).length;
  const weight = !energy ? null : energy.level === 'good', strength = s.length < 3 ? null : up >= s.length / 2;
  const block = a.findings.filter(f => (f.level === 'bad' || f.level === 'warn') && FIRST.includes(f.area)).sort((x, y) => (y.level === 'bad') - (x.level === 'bad') || FIRST.indexOf(x.area) - FIRST.indexOf(y.area))[0] || null;
  return { weight, strength, up, of: s.length, block, state: weight === null && strength === null ? 'early' : weight === false || strength === false ? 'stuck' : weight && strength ? 'works' : 'part' };
}

// The last seven full days against the plan, and one decision
export function weekReview(state, today) {
  const { days, sets, profile, exercises, cardio = [] } = state, to = addDays(today, -1), from = addDays(today, -7), a = analyse(state, today); if (a.empty) return null;
  const inside = d => d >= from && d <= to, mine = sets.filter(s => inside(s.date) && exercises[s.ex]), plan = profile.plan || DEFAULT_PLAN;
  const vals = key => series(days, key, from, to).map(x => x[1]), avg = key => { const v = vals(key); return v.length >= 3 ? mean(v) : null; };
  let tried = 0, hit = 0; // the targets the app gave, and how many were reached
  for (const k of new Set(mine.map(s => `${s.date} ${s.ex}`))) {
    const [d, id] = k.split(' '), t = nextTarget(sets, id, exercises[id], d, profile.baseline?.[id]); if (!t) continue;
    tried++; if (mine.some(s => s.date === d && s.ex === id && (s.kg > t.kg && s.reps >= exercises[id].range[0] || s.kg === t.kg && s.reps + s.rir >= t.reps + t.rir))) hit++;
  }
  const out = { from, to, trained: new Set(mine.map(s => s.date)).size, planned: Object.keys(plan.days).length, sets: mine.length, plannedSets: Object.values(plan.days).reduce((n, k) => n + (plan.sessions[k] || []).reduce((m, i) => m + i.sets, 0), 0),
    tried, hit, pace: a.pace === undefined ? null : a.pace * a.kg / 100, kcal: avg('kcal'), targetKcal: a.targetKcal, protein: vals('protein').filter(p => p >= a.macro.protein * 0.9).length, proteinDays: vals('protein').length, sleep: avg('sleep'),
    cardio: cardio.filter(c => inside(c.date)).reduce((t, c) => t + c.min, 0), verdict: verdict(a) };
  return out;
}

// The app's own forecasts against what happened: stand two weeks back, forecast the weight from the food eaten since, compare.
export function proof(state, today) {
  const out = [];
  for (let k = 0; k < 8; k++) {
    const end = addDays(today, -7 * k), start = addDays(end, -14), then = analyse(state, start); if (then.empty || !then.enough.weight) continue;
    const eaten = series(state.days, 'kcal', start, addDays(end, -1)).map(x => x[1]), now = analyse(state, end); if (eaten.length < 9 || !now.enough.weight) continue;
    const guess = project({ kg: then.kg, fatKg: then.fatKg, kcal: mean(eaten), tdee: then.tdee, days: 14 }).path.at(-1);
    out.push({ date: end, from: then.kg, guess, real: now.kg, own: then.measured });
  }
  return { list: out.reverse(), error: out.length ? mean(out.map(x => Math.abs(x.guess - x.real))) : null, still: out.length ? mean(out.map(x => Math.abs(x.from - x.real))) : null };
}

// The way to a heavy single, written as working sets: the weights still to pass at a middle rep count, and when at the measured pace
export function road(l, goal, ex, ctx, slope) {
  if (!(goal > l.now)) return [];
  const reps = Math.round((ex.range[0] + ex.range[1]) / 2), rows = []; let kg = Math.floor(writtenLoad(totalLoad(l.now, ex, ctx) / repFactor(reps, ex.reps), ex, ctx) / 2.5) * 2.5;
  while (rows.length < 40) { kg += 2.5; const one = e1rm({ kg, reps, rir: 0 }, ex, ctx); if (one <= l.now) continue; rows.push({ kg, reps, one, weeks: slope > 0 ? (Math.min(one, goal) - l.now) / slope : null }); if (one >= goal) break; }
  const n = 5; return rows.length <= n ? rows : Array.from({ length: n }, (_, i) => rows[Math.round((i + 1) * rows.length / n) - 1]);
}

// ---------- goals and the 100 kg club ----------
export function defaultGoal(now, ex) {
  if (ex.club) return [40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 300, 350, 400].find(g => g > now) ?? Math.ceil(now / 50 + 1) * 50;
  const step = now >= 40 ? 5 : 2.5;
  return Math.ceil(now * 1.1 / step) * step;
}
// Weeks to a goal, from the measured slope. null = no gain measured yet, so no date is given.
export function eta(goal, s) {
  if (!s || s.slope <= s.slopeSe) return null;
  const gap = goal - s.now; if (gap <= 0) return { weeks: 0, soonest: 0, latest: 0 };
  const slow = s.slope - 1.28 * s.slopeSe;
  return { weeks: gap / s.slope, soonest: gap / (s.slope + 1.28 * s.slopeSe), latest: slow > 0 ? gap / slow : null, far: gap / s.slope > 26 }; // far: gains slow down, a straight line stops being fair
}

function lifts({ sets, exercises, profile, goals }, a, today) {
  const out = {}, base = profile.baseline || {};
  for (const id of new Set([...sets.map(s => s.ex), ...Object.keys(base)])) {
    const ex = exercises[id]; if (!ex) continue;
    const h = strengthHistory(sets, id, exercises, a.ctx), recent = h.filter(x => x[0] >= dayNum(today) - 41).map(x => x[1]);
    const start = base[id] ? e1rm({ rir: 0, ...base[id] }, ex, a.ctx) : h[0]?.[1];
    const lifted = sets.filter(s => s.ex === id && s.reps >= 1 && s.date >= addDays(today, -41) && s.date <= today).map(s => s.kg);
    const now = Math.max(a.strength?.[id]?.now ?? (recent.length ? Math.max(...recent) : h.at(-1)?.[1] ?? start), ...lifted); // the trend may lag behind a weight just lifted
    if (!(now > 0)) continue;
    const s = a.strength?.[id] && { ...a.strength[id], now };
    const done = Math.max(0, ...sets.filter(s => s.ex === id && s.reps >= 1).map(s => s.kg), base[id]?.kg || 0); // heaviest really lifted
    const goal = goals[id] || defaultGoal(Math.max(now, done), ex);
    out[id] = { now, start, goal, custom: !!goals[id], done, best: Math.max(...h.map(x => x[1]), start),
      status: done >= goal ? 'done' : now >= goal ? 'ready' : 'open', progress: clamp(now / goal, 0, 1), eta: eta(goal, s),
      club: ex.club ? { status: done >= 100 ? 'done' : now >= 100 ? 'ready' : 'open', left: Math.max(0, 100 - now), eta: eta(100, s) } : null };
  }
  return out;
}

// ---------- rank ----------
export const LEVELS = ['Чоно', 'Бар', 'Чөтгөр', 'Луу', 'Бурхан'];
const PCT = [0, 1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];
// best lift / bodyweight^(2/3) at each percentile. OpenPowerlifting 2026-12-26: raw, drug-tested, age 18-39 or unknown, best per lifter
const NORMS = {
  m: { bench: [0, 3.04, 4.28, 4.84, 5.46, 5.89, 6.25, 6.58, 6.9, 7.25, 7.66, 8.26, 8.78, 9.85], squat: [0, 4.61, 6.43, 7.27, 8.18, 8.8, 9.3, 9.77, 10.24, 10.73, 11.32, 12.14, 12.83, 14.16], deadlift: [0, 5.87, 7.84, 8.69, 9.64, 10.26, 10.77, 11.25, 11.72, 12.23, 12.83, 13.67, 14.4, 15.87] },
  f: { bench: [0, 1.8, 2.26, 2.53, 2.88, 3.14, 3.39, 3.62, 3.86, 4.13, 4.48, 4.99, 5.46, 6.5], squat: [0, 2.94, 4.04, 4.62, 5.32, 5.81, 6.24, 6.65, 7.05, 7.49, 8.01, 8.76, 9.41, 10.62], deadlift: [0, 4.18, 5.23, 5.81, 6.52, 7.04, 7.49, 7.91, 8.34, 8.81, 9.37, 10.16, 10.83, 12.1] },
};
const interp = (x, xs, ys) => {
  if (x >= xs.at(-1)) return ys.at(-1);
  const i = Math.max(1, xs.findIndex(v => v > x));
  return ys[i - 1] + (x - xs[i - 1]) / (xs[i] - xs[i - 1]) * (ys[i] - ys[i - 1]);
};
export const percentile = (lift, kg, bodyKg, sex) => interp(Math.max(0, kg) / bodyKg ** (2 / 3), NORMS[sex][lift], PCT);
// where each level starts. Our own cut points, not from a study.
const CUTS = { strength: [0, 10, 35, 70, 95], muscle: [0, 5, 15, 30, 50], steady: [0, 40, 60, 80, 95] };
const level = (value, cuts) => { // 0..5: whole part = level, rest = way to the next one
  const i = cuts.findLastIndex(c => value >= c), next = cuts[i + 1] ?? 100;
  return i + (next > cuts[i] ? clamp((value - cuts[i]) / (next - cuts[i]), 0, 0.999) : 0.999);
};
const named = score => ({ score, index: Math.floor(score), name: LEVELS[Math.floor(score)], next: LEVELS[Math.floor(score) + 1] ?? null, progress: score % 1 });

function rank({ days, sets, profile, exercises }, a, today) {
  const out = { lifts: {}, muscles: {} }, scores = [];
  for (const id of ['bench', 'squat', 'deadlift']) {
    const l = a.lifts[id]; if (!l) continue;
    const pct = percentile(id, l.now, a.kg, profile.sex), s = level(pct, CUTS.strength), i = Math.floor(s);
    out.lifts[id] = { ...named(s), pct, kgToNext: i < 4 ? Math.max(0, interp(CUTS.strength[i + 1], PCT, NORMS[profile.sex][id]) * a.kg ** (2 / 3) - l.now) : null };
    scores.push(s);
  }
  if (scores.length) out.strength = named(mean(scores));
  // each muscle: how many percent its own lifts have gained since the start. Goals cannot be used: they move up with the lift.
  // A lift with a starting weight but no logged set has not shown anything yet: it counts only when the muscle has nothing else.
  const logged = new Set(sets.map(s => s.ex));
  for (const m of Object.keys(MUSCLES)) {
    const own = Object.keys(a.lifts).filter(id => exercises[id].direct.includes(m)), did = own.filter(id => logged.has(id)), p = (did.length ? did : own).map(id => a.lifts[id].start > 0 ? (a.lifts[id].now / a.lifts[id].start - 1) * 100 : 0);
    if (p.length) out.muscles[m] = { ...named(level(Math.max(0, mean(p)), CUTS.muscle)), pct: mean(p), toNext: CUTS.muscle.find(c => c > Math.max(0, mean(p))) - Math.max(0, mean(p)) || null };
  }
  const mus = Object.values(out.muscles); if (mus.length) out.muscle = { ...named(mean(mus.map(m => m.score))), pct: mean(mus.map(m => m.pct)) };
  // steadiness over eight weeks: planned sessions done, and days with food logged
  const first = [...sets.map(s => s.date), ...Object.keys(days)].sort()[0] || today, span = clamp(dayNum(today) - dayNum(first) + 1, 1, 56), since = addDays(today, 1 - span);
  const planned = Object.keys(profile.plan?.days || {}).length || 3;
  const trained = new Set(sets.filter(s => s.date >= since && s.date <= today).map(s => s.date)).size / Math.max(1, planned * span / 7);
  const fed = Object.keys(days).filter(d => d >= since && d <= today && days[d].kcal > 0).length / span;
  if (span >= 7) { const pct = clamp(trained, 0, 1) * 60 + clamp(fed, 0, 1) * 40; out.steady = { ...named(level(pct, CUTS.steady)), pct }; }
  const parts = [[out.strength, 0.5], [out.muscle, 0.25], [out.steady, 0.25]].filter(x => x[0]);
  if (parts.length) out.total = named(parts.reduce((s, [r, w]) => s + r.score * w, 0) / parts.reduce((s, [, w]) => s + w, 0));
  return out;
}

// ---------- today ----------
export const SESSIONS = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower', full: 'Full body' };
const two = ids => ids.split(' ').map(ex => ({ ex, sets: 2 }));
export const DEFAULT_PLAN = {
  days: { 1: 'push', 2: 'pull', 3: 'legs', 5: 'upper', 6: 'lower' }, // weekday, 0 = Sunday
  sessions: {
    push: two('bench smithincline fly dbpress cablelateral pushdown ohext'),
    pull: two('pulldown widerow cablerow curl hammer supination'),
    legs: two('squat sldl legpress legext legcurl adduction smithcalf crunch'),
    upper: two('bench smithincline fly dbpress cablelateral ohext pulldown widerow cablerow curl supination'),
    lower: two('squat sldl legpress legext legcurl adduction smithcalf crunch'),
  },
};
const week = (...l) => Object.fromEntries(l), D = DEFAULT_PLAN.sessions;
export const PLANS = { // by training days a week; the same lifts, so changing days later keeps every history
  3: { days: week([1, 'full'], [3, 'full'], [5, 'full']), sessions: { full: two('squat bench pulldown sldl dbpress cablerow cablelateral smithcalf crunch') } },
  4: { days: week([1, 'upper'], [2, 'lower'], [4, 'upper'], [5, 'lower']), sessions: { upper: D.upper, lower: D.lower } },
  5: DEFAULT_PLAN,
  6: { days: week([1, 'push'], [2, 'pull'], [3, 'legs'], [4, 'push'], [5, 'pull'], [6, 'legs']), sessions: { push: D.push, pull: D.pull, legs: D.legs } },
};
const weekday = date => (dayNum(date) + 4) % 7;

// Plates for one side of a 20 kg bar; null when the written weight is not a bar or the plates cannot make it
const BARBELL = ['bench', 'incline', 'ohp', 'squat', 'deadlift', 'rdl', 'row'];
export function plates(kg, id) {
  if (!BARBELL.includes(id) || !(kg > BAR)) return null;
  let left = (kg - BAR) / 2; const out = [];
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (left >= p - 1e-9) { out.push(p); left -= p; }
  return left < 1e-9 ? out : null;
}

// ---------- plan review ----------
// Judges the written plan itself, so it works before anything is logged. A change carries the whole new plan, ready to save.
const STAND_IN = { ohp: ['dbpress'], deadlift: ['sldl', 'rdl'], bench: ['dbbench', 'chestmachine', 'incline'], squat: ['hack', 'legpress'] };
const SMALL = ['traps', 'forearms', 'adductors'];
export function reviewPlan(plan, exercises) {
  const days = Object.entries(plan.days).map(([d, k]) => ({ d: (+d + 6) % 7, k, list: (plan.sessions[k] || []).filter(i => exercises[i.ex]) })).filter(x => x.list.length).sort((a, b) => a.d - b.d);
  const items = [], out = { items, weekly: Object.fromEntries(Object.keys(MUSCLES).map(m => [m, 0])), days: [] };
  if (!days.length) return out;
  const add = (level, title, detail, action, src, change) => items.push({ area: 'plan', level, title, detail, action, src, change });
  const edit = fn => { const p = structuredClone(plan); fn(p.sessions); return p; }, names = l => l.map(m => MUSCLES[m]).join(', ');
  const hits = {}; // muscle -> days with at least two sets for it
  for (const x of days) {
    x.sets = x.list.reduce((n, i) => n + i.sets, 0); x.load = {};
    for (const i of x.list) for (const [l, w] of [[exercises[i.ex].direct, 1], [exercises[i.ex].indirect, 0.5]]) for (const m of l) x.load[m] = (x.load[m] || 0) + i.sets * w;
    for (const m in x.load) { out.weekly[m] += x.load[m]; if (x.load[m] >= 2) (hits[m] ||= []).push(x.d); }
    out.days.push({ session: x.k, sets: x.sets, minutes: Math.round((x.sets * (0.75 + REST / 60) + 8) / 5) * 5 }); // 45 s of work and the rest per set, 8 min to warm up
  }
  const main = Object.keys(MUSCLES).filter(m => !SMALL.includes(m)), v = out.weekly;
  const low = main.filter(m => v[m] < 4), edge = main.filter(m => v[m] >= 4 && v[m] < 5), high = main.filter(m => v[m] > 20), once = main.filter(m => v[m] >= 4 && (hits[m]?.length || 0) < 2);
  const sound = !low.length && !high.length && !once.length;
  out.keep = sound;
  if (sound) add('good', 'Split-ээ солих шаардлагагүй', `Гол булчин бүр долоо хоногт 2 удаа, ${fmt(Math.min(...main.map(m => v[m])))}–${fmt(Math.max(...main.map(m => v[m])))} сет авч байна. Нийт сет ижил бол split-ийн төрөл өсөлтийг өөрчилдөггүй.`, 'Split биш, доорх жижиг зүйлсийг зас.', ['split', 'volume', 'freq']);
  if (low.length) add('bad', 'Зарим булчинд сет дутуу', `Долоо хоногт 4 сет хүрэхгүй: ${names(low)}.`, 'Тэр булчинд нэг дасгал нэм.', ['volume']);
  if (high.length) add('warn', 'Зарим булчинд сет хэт олон', `20-оос дээш: ${names(high)}.`, 'Сет хасаад үлдсэнийг нь failure-т ойр хий.', ['volume']);
  if (once.length) add('warn', 'Долоо хоногт нэг л удаа', `${names(once)}. Сетийг нь хоёр өдөрт хуваавал нэг өдрийн сүүлийн ядарсан сет багасна.`, 'Нэг дасгалыг нь өөр өдөр лүү зөө.', ['freq', 'session']);

  const muscles = i => [...exercises[i.ex].direct, ...exercises[i.ex].indirect];
  const late = {}; // a 100 kg lift done after sets that already tired its muscles
  for (const x of days) x.list.forEach((i, n) => {
    if (!exercises[i.ex].club) return;
    const tired = x.list.slice(0, n).filter(o => !exercises[o.ex].club && exercises[o.ex].direct.some(m => muscles(i).includes(m))).reduce((t, o) => t + o.sets, 0);
    if (tired >= 4) (late[i.ex] ||= []).push({ x, n, tired });
  });
  for (const [id, l] of Object.entries(late)) add('bad', `${exercises[id].name} хэт сүүлд байна`, `${l.map(({ x, n, tired }) => `${SESSIONS[x.k]} өдөр ${n + 1}-р дасгал. Түүнээс өмнө ижил булчин ${tired} сет хийчихсэн`).join('. ')}. Эхэнд хийсэн хөдөлгөөний хүч илүү өсдөг, булчингийн өсөлтөд дараалал нөлөөлдөггүй.`,
    `100 кг хүрэх гэж байгаа бол ${exercises[id].name}-ээ эхэнд нь хий. Эхний өдрүүдэд бусад дасгалын чинь жин бага зэрэг буурна, хэвийн.`, ['order'],
    { label: 'Эхэнд нь тавих', plan: edit(S => { for (const { x } of l) { const t = S[x.k], [it] = t.splice(t.findIndex(i => i.ex === id), 1); t.unshift(it); } }) });

  for (const [id, others] of Object.entries(STAND_IN)) { // the 100 kg lifts only grow if they are trained
    if (!exercises[id]?.club || days.some(x => x.list.some(i => i.ex === id))) continue;
    const spot = days.filter(x => x.list.some(i => others.includes(i.ex))).at(-1), old = spot?.list.find(i => others.includes(i.ex)).ex;
    add('warn', `${exercises[id].name} хөтөлбөрт алга`, '100 кг-ийн клубт байгаа ч хийдэггүй дасгал. Хүч тухайн хөдөлгөөндөө л хамгийн сайн өсдөг.',
      spot ? `${SESSIONS[spot.k]} өдрийн ${exercises[old].name}-ийг ${exercises[id].name}-ээр соль. ${days.some(x => x !== spot && x.k !== spot.k && x.list.some(i => i.ex === old)) ? 'Нөгөө өдөр нь хуучнаараа үлдэнэ. ' : ''}Техникээ сурах хүртэл хөнгөн эхэлж, 1–2 RIR үлдээ.` : 'Хөтөлбөртөө 2 сет нэм.', ['session'],
      spot && { label: `${exercises[id].name} болгох`, plan: edit(S => { const l = S[spot.k], n = l.findIndex(i => i.ex === old), [it] = l.splice(n, 1); l.splice(exercises[l[0]?.ex]?.club ? 1 : 0, 0, { ...it, ex: id }); }) });
  }
  if (edge.length) {
    const grow = []; for (const m of edge) for (const k of new Set(days.map(x => x.k))) { const i = plan.sessions[k].find(i => exercises[i.ex]?.direct.includes(m)); if (i && !grow.some(g => g.i === i)) grow.push({ k, i }); }
    add('info', `${names(edge)}: доод хязгаар дээр`, 'Долоо хоногт 4 сет бол өсөлт дөнгөж илэрдэг хэмжээ. 5–10 нь хамгийн үр ашигтай.', 'Дасгал бүрд нь 1 сет нэм.', ['volume'],
      { label: '1 сет нэмэх', plan: edit(S => { for (const { k, i } of grow) S[k].find(x => x.ex === i.ex).sets++; }) });
  }
  const long = days.filter(x => x.sets > 18).sort((a, b) => b.sets - a.sets)[0];
  if (long) {
    const compound = i => exercises[i.ex].indirect.length > 0, pull = i => exercises[i.ex].direct.some(m => ['back', 'rdelt', 'traps', 'biceps', 'forearms', 'hams'].includes(m));
    const weave = l => { const a = l.filter(i => !pull(i)), b = l.filter(pull), r = []; while (a.length || b.length) r.push(...a.splice(0, 1), ...b.splice(0, 1)); return r; };
    const now = [...plan.sessions[long.k]].sort((p, q) => !!exercises[q.ex]?.club - !!exercises[p.ex]?.club), sorted = [...weave(now.filter(i => exercises[i.ex] && compound(i))), ...weave(now.filter(i => exercises[i.ex] && !compound(i)))];
    if (sorted.some((x, n) => x !== long.list[n])) add('warn', `${SESSIONS[long.k]} урт: ${long.sets} сет, ${out.days.find(d => d.session === long.k).minutes} минут орчим`, 'Сүүлд хийсэн дасгалын хүч хамгийн бага өснө. Түлхэх дасгалууд дараалбал triceps, мөр түрүүлж ядарна.',
      'Том дасгалуудаа эхэнд, түлхэх, татахыг ээлжлүүл. Нэг хэсэг ажиллахад нөгөө нь амарна.', ['order'], { label: 'Дарааллыг засах', plan: edit(S => { S[long.k] = structuredClone(sorted); }) });
  }
  for (let n = 0; n < days.length; n++) { // same muscle, hard, two days in a row
    const x = days[n], y = days[(n + 1) % days.length]; if (days.length < 2 || (y.d - x.d + 7) % 7 !== 1) continue;
    const both = main.filter(m => (x.load[m] || 0) >= 4 && (y.load[m] || 0) >= 4);
    if (both.length) add('warn', 'Дараалсан хоёр өдөр нэг булчин', `${SESSIONS[x.k]}, ${SESSIONS[y.k]}: ${names(both)}.`, 'Хооронд нь дор хаяж нэг өдөр завсарла, эсвэл өдрүүдийг соль.', ['freq']);
  }
  const over = days.flatMap(x => main.filter(m => x.load[m] > 11).map(m => `${SESSIONS[x.k]}: ${MUSCLES[m]}`));
  if (over.length) add('warn', 'Нэг өдөрт хэт их сет', `11-ээс дээш: ${over.join(', ')}.`, 'Илүүг нь өөр өдөр лүү зөө.', ['session']);
  return out;
}

export function todayPlan({ sets, profile, exercises }, today) {
  const plan = profile?.plan || DEFAULT_PLAN, session = plan.days[weekday(today)] || null, mine = sets.filter(s => s.date === today);
  const items = (session ? plan.sessions[session] || [] : []).filter(i => exercises[i.ex]).map(i => ({
    ...i, name: exercises[i.ex].name, done: mine.filter(s => s.ex === i.ex).length, target: nextTarget(sets, i.ex, exercises[i.ex], today, profile?.baseline?.[i.ex], i.sets) }));
  let next = null;
  for (let n = 1; n <= 7 && !next; n++) { const s = plan.days[weekday(addDays(today, n))]; if (s) next = { date: addDays(today, n), session: s }; }
  return { session, items, current: items.find(i => i.done < i.sets) || null, setsDone: items.reduce((n, i) => n + Math.min(i.done, i.sets), 0), setsTotal: items.reduce((n, i) => n + i.sets, 0), next };
}

// The few numbers a lock screen can hold.
export function widget(state, today) {
  const a = analyse(state, today), t = todayPlan(state, today), d = state.days[today] || {};
  const c = t.current?.target;
  return {
    date: today, session: t.session && SESSIONS[t.session], next: t.next && { date: t.next.date, session: SESSIONS[t.next.session] },
    setsDone: t.setsDone, setsTotal: t.setsTotal, lift: t.current && { name: t.current.name, kg: c?.kg ?? null, reps: c?.reps ?? null },
    kcalLeft: a.empty ? null : Math.round((a.targetKcal - (d.kcal || 0)) / 10) * 10, proteinLeft: a.empty ? null : Math.max(0, Math.round(a.macro.protein - (d.protein || 0))), carbsLeft: a.empty ? null : Math.max(0, Math.round(a.macro.carbs - (d.carbs || 0))),
    kg: a.empty ? null : Math.round(a.kg * 10) / 10, rank: a.rank?.total ? { name: a.rank.total.name, progress: Math.round(a.rank.total.progress * 100) / 100 } : null,
    alert: a.empty ? null : a.findings.find(f => f.level === 'bad' || f.level === 'warn')?.title ?? null,
  };
}

// Which planned session these sets were: the one sharing the most exercises, at least two. A tie (Upper holds all of Push) goes to what was planned that day. null if none.
export function sessionOf(plan, sets) {
  const ids = new Set(sets.map(x => x.ex)), planned = sets.length && plan.days[weekday(sets[0].date)], [best] = Object.entries(plan.sessions).map(([k, l]) => [k, l.filter(i => ids.has(i.ex)).length]).sort((x, y) => y[1] - x[1] || (y[0] === planned) - (x[0] === planned));
  return best?.[1] >= 2 ? best[0] : null;
}
// The day's three goals, each 0 to 1: training (80% of the session's sets; a planned rest day counts), protein (90% of the target), weighed. The lines are our own.
export function dayGoals({ days, sets, profile }, date, protein) {
  const plan = profile.plan || DEFAULT_PLAN, mine = sets.filter(x => x.date === date), planned = plan.days[weekday(date)], k = mine.length && sessionOf(plan, mine) || planned, need = (plan.sessions[k] || []).reduce((n, i) => n + i.sets, 0) * 0.8;
  const d = days[date] || {}, part = x => Math.min(1, x), out = { train: need ? part(mine.length / need) : 1, protein: protein ? part((d.protein || 0) / (protein * 0.9)) : 0, weight: Number.isFinite(d.kg) ? 1 : 0, rest: !planned && !mine.length };
  return { ...out, all: out.train === 1 && out.protein === 1 && out.weight === 1 };
}

// ---------- notifications: only what still can be acted on, and nothing on a good day ----------
export const NOTICE_HOURS = [8, 14, 17, 20];
export function nextNotice(now, tz) { // ms of the next look, at the user's own clock
  const local = now + tz * 60000, day = Math.floor(local / 864e5) * 864e5;
  return [...NOTICE_HOURS, NOTICE_HOURS[0] + 24].map(h => day + h * 36e5).find(t => t > local) - tz * 60000;
}
export function notices(state, today, hour, tz) {
  const { days, sets, profile, exercises } = state, out = [], d = days[today] || {};
  const ago = dates => { const last = dates.filter(x => x <= today).sort().at(-1); return last ? dayNum(today) - dayNum(last) : null; };
  const has = key => Object.keys(days).filter(x => Number.isFinite(days[x][key]));
  if (hour === 8) {
    const gap = ago(has('kg'));
    if (gap === 4 || gap === 8) out.push({ tag: 'weight', title: 'Өнөө өглөө жингээ үз', body: `${gap} хоног жин ороогүй. Илчлэгийн зорилт чинь үүнээс бодогддог.` });
    const v = weekday(today) === 1 && verdict(analyse(state, today));
    if (v && v.state === 'stuck' && v.block) out.push({ tag: 'week', title: v.block.title, body: v.block.action });
  }
  // training: at the first look an hour or more after this lifter usually starts
  const plan = todayPlan(state, today), idle = ago(sets.map(x => x.date));
  if (plan.items.length && idle !== 0 && (idle === null || idle <= 10)) {
    const first = {}; for (const x of sets) { const at = new Date(x.t + tz * 60000).toISOString(); if (at.slice(0, 10) === x.date) first[x.date] = Math.min(first[x.date] ?? 24, +at.slice(11, 13) + at.slice(14, 16) / 60); }
    const last = Object.keys(first).sort().slice(-8).map(k => first[k]).sort((x, y) => x - y), usual = last.length >= 3 ? last[Math.floor(last.length / 2)] : 16;
    if (hour === NOTICE_HOURS.find(h => h > 8 && h >= usual + 1)) { const i = plan.items[0], t = i.target; out.push({ tag: 'train', title: `Өнөөдөр ${SESSIONS[plan.session]}`, body: `Эхнийх нь ${i.name}${t ? `, ${Math.round(t.kg * 100) / 100} кг × ${t.reps}` : ''}.` }); }
  }
  const a = hour === 20 ? analyse(state, today) : { empty: true }; // the costly part, only when it is needed
  if (!a.empty) {
    const gap = ago(has('kcal')), kcal = profile.mode === 'cut' ? 0 : a.targetKcal - (d.kcal || 0), protein = a.macro.protein - (d.protein || 0);
    if (gap > 0 && gap <= 2) out.push({ tag: 'food', title: 'Өнөөдрийн хоол ороогүй байна', body: 'Cronometer-ээ нээж бүртгээд хаа.' });
    else if (gap === 0 && (kcal >= 300 || Number.isFinite(d.protein) && protein >= 25)) {
      const p = plate({ carbs: profile.mode === 'cut' ? 0 : a.macro.carbs - (d.carbs || 0), protein }, hour), eat = [p.rice >= 30 && `${p.rice} г будаа`, p.chicken >= 30 && `${p.chicken} г тахианы цээж`].filter(Boolean);
      out.push({ tag: 'food', title: [kcal >= 300 && `${Math.round(kcal / 10) * 10} ккал`, Number.isFinite(d.protein) && protein >= 25 && `${Math.round(protein)} г уураг`].filter(Boolean).join(', ') + ' дутуу', body: eat.length ? `Унтахаасаа өмнө жишээ нь ${eat.join(', ')}.` : 'Унтахаасаа өмнө нөх.' });
    }
  }
  return out;
}

export function fmt(x, digits = 0, sign = false) {
  const s = Math.abs(x).toFixed(digits);
  return (Number(s) === 0 ? '' : x < 0 ? '−' : sign ? '+' : '') + s;
}

// ---------- import ----------
export const LIMITS = { kg: [25, 300], fat: [3, 70], waist: [40, 200], arm: [15, 70], chest: [50, 200], thigh: [25, 110], kcal: [0, 12000], protein: [0, 600], carbs: [0, 1500], oil: [0, 500], steps: [0, 100000], sleep: [0.5, 20] };
const SECTION = { weight: 'kg', fat: 'fat', waist: 'waist', kcal: 'kcal', protein: 'protein', carbs: 'carbs', oil: 'oil', steps: 'steps', sleep: 'sleep' };
export const SUMMED = new Set(['kcal', 'protein', 'carbs', 'oil', 'steps']);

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
// Columns from shortcut/build.py: the n-th line of each belongs to the n-th sample. Rewritten as the sections below.
const TYPE = [[/carb/i, 'CARBS'], [/total.*fat|fat.*total|dietary fat/i, 'OIL'], [/diet|consumed/i, 'KCAL'], [/protein/i, 'PROTEIN'], [/step/i, 'STEPS'], [/fat/i, 'FAT'], [/waist/i, 'WAIST'], [/weight|body mass$/i, 'WEIGHT']];
function columns(text) {
  const col = {}; let cur;
  for (const l of text.replace(/\r/g, '').trim().split('\n')) l.startsWith('@@') ? cur = col[l.trim()] = [] : cur?.push(l.trim());
  const type = (col['@@type'] || []).filter(Boolean), start = (col['@@start'] || []).filter(Boolean), value = (col['@@value'] || []).filter(Boolean), unit = col['@@unit'] || [];
  if (!type.length) throw new Error('Health-ээс дата ирсэнгүй. iPhone-ийн Settings, Health, Data Access & Devices, Shortcuts дээр бүгдийг асаагаад утсаа түгжээгүй үед дахин ажиллуул.');
  if (type.length !== start.length || type.length !== value.length || type.length !== unit.length) throw new Error(`Health-ийн дата дутуу ирлээ: ${type.length} төрөл, ${start.length} огноо, ${value.length} утга, ${unit.length} нэгж.`);
  const out = {};
  type.forEach((t, i) => { const k = TYPE.find(([re]) => re.test(t))?.[1]; if (k) (out[k] ||= [k]).push(start[i], `${value[i].replace(/[^\d.,\s-]/g, '')} ${unit[i]}`); });
  return Object.values(out).flat().join('\n');
}

export function parseHealth(text) {
  if (text.trimStart().startsWith('@@type')) text = columns(text);
  const parts = {}; let cur = null;
  for (const line of text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('‹'))) { // ‹…› = template line left unfilled
    const name = line.toLowerCase().replace(/:$/, ''), key = Object.hasOwn(SECTION, name) && SECTION[name];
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
      if (/\dm$|\sm$/.test(values[i])) v *= 100;
      if (/\sg$/.test(values[i]) && key === 'kg') v /= 1000;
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
  const d = at(/^(date|day)$/i), k = at(/^energy \(kcal\)/i), p = at(/^protein \(g\)/i), c = at(/^carbs \(g\)/i), o = at(/^fat \(g\)/i);
  if (d < 0 || k < 0 || p < 0) throw new Error('Cronometer-ийн Daily Nutrition CSV биш байна.');
  const sum = {};
  for (const r of rows) if (/^\d{4}-\d\d-\d\d$/.test(r[d])) { const s = sum[r[d]] ||= [0, 0, 0, 0]; [k, p, c, o].forEach((x, i) => { s[i] += Number(r[x]) || 0; }); }
  const days = {}; let count = 0;
  for (const [date, [kc, pr, cb, fa]] of Object.entries(sum)) if (kc > 0) count += put(days, date, 'kcal', kc) + put(days, date, 'protein', pr) + (c < 0 ? 0 : put(days, date, 'carbs', cb)) + (o < 0 ? 0 : put(days, date, 'oil', fa));
  return { days, count };
}
