// FF2FF lock screen widget for Scriptable (iOS 16+). Run it once in the app to enter the server address and the widget token.
const APP = 'https://thekhangai.github.io/project-Garou/', KEY = 'garou-widget';
const SETUP = null; // the app puts { url, token } here when it copies the script
if (SETUP) Keychain.set(KEY, JSON.stringify(SETUP));
const fm = FileManager.local(), CACHE = fm.joinPath(fm.documentsDirectory(), 'garou-widget.json');

async function ask() {
  const a = new Alert();
  a.title = 'FF2FF'; a.message = 'Аппын Тохиргооноос серверийн хаяг болон widget-ийн token-оо хуулж тавина уу.';
  a.addTextField('https://garou….workers.dev'); a.addSecureTextField('Widget token');
  a.addAction('Хадгалах'); a.addCancelAction('Болих');
  if (await a.presentAlert() === -1) return false;
  const url = a.textFieldValue(0).trim().replace(/\/+$/, ''), token = a.textFieldValue(1).trim();
  if (!/^https:\/\/[^\/\s]+$/.test(url) || !/^[\w-]{43}$/.test(token)) { await say('Хаяг эсвэл token буруу байна. Дахин оролдоно уу.'); return ask(); }
  Keychain.set(KEY, JSON.stringify({ url, token }));
  return true;
}
async function say(text) { const a = new Alert(); a.title = 'FF2FF'; a.message = text; a.addAction('За'); await a.presentAlert(); }

// -> { data, at, error }. A failed request falls back to the last good answer.
async function load() {
  let last = {};
  try { last = JSON.parse(fm.readString(CACHE)); } catch (e) { /* first run */ }
  if (!Keychain.contains(KEY)) return { ...last, denied: true, error: 'Scriptable апп дотор нэг удаа ажиллуул' };
  const { url, token } = JSON.parse(Keychain.get(KEY)), r = new Request(url + '/v1/widget');
  r.headers = { Authorization: `Bearer ${token}` }; r.timeoutInterval = 10;
  try {
    const data = await r.loadJSON(), status = r.response.statusCode;
    if (status === 200 && data.date) { const fresh = { data, at: Date.now() }; fm.writeString(CACHE, JSON.stringify(fresh)); return fresh; }
    return { ...last, denied: status === 401 || status === 403, error: data.error || `Серверийн алдаа (${status})` };
  } catch (e) { return { ...last, error: 'Интернэтгүй байна' }; }
}

const p2 = n => String(n).padStart(2, '0'), num = x => String(Math.round(x * 100) / 100);
const isoDay = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

// The words, first line first: what to do now, how far along, what is left to eat.
function words({ data: d, at, error }) {
  if (!d) return { first: error, second: '', third: '', big: '–', small: 'FF2FF', stale: '' };
  const t = new Date(at), old = Date.now() - at > 45 * 60000, clock = `${p2(t.getHours())}:${p2(t.getMinutes())}`;
  const stale = !old ? '' : isoDay(t) === isoDay(new Date()) ? clock : `${t.getMonth() + 1}/${t.getDate()} ${clock}`;
  const over = d.kcalLeft < 0 ? `${-d.kcalLeft} ккал илүү` : '';
  const third = d.kcalLeft === null ? 'Жингээ оруул' : over
    ? `${over}, ${d.proteinLeft > 0 ? `уураг ${d.proteinLeft} г дутуу` : 'уураг хүрсэн'}`
    : `${d.kcalLeft} ккал${d.carbsLeft > 0 ? `, нүүрс ${d.carbsLeft}` : ''}${d.proteinLeft > 0 ? `, уураг ${d.proteinLeft}` : ''}`;
  const sets = `${d.setsDone}/${d.setsTotal}`;
  if (d.lift) {
    const load = d.lift.kg === null ? '' : `${num(d.lift.kg)} кг × ${d.lift.reps}`; // numbers first: a long name may be cut, they may not
    return { first: load ? `${load}  ${d.lift.name}` : d.lift.name, second: `${d.session} · ${sets} сет`, third, big: sets, small: load ? `${num(d.lift.kg)}×${d.lift.reps}` : d.session, stale };
  }
  const day = d.next && ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'][new Date(d.next.date + 'T12:00:00').getDay()];
  const tomorrow = d.next && (Date.parse(d.next.date) - Date.parse(d.date)) / 864e5 === 1;
  const next = d.next ? `${tomorrow ? 'Маргааш' : day}: ${d.next.session}` : '';
  return d.session && d.setsTotal
    ? { first: `${d.session} дууслаа`, second: next, third, big: '✓', small: d.session, stale }
    : { first: 'Өнөөдөр амарна', second: next, third, big: 'Амар', small: d.next ? d.next.session : '', stale };
}

function build(family, res) {
  const w = new ListWidget(), t = words(res);
  w.url = APP; w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  const line = (text, font, color) => {
    if (!text) return;
    const x = w.addText(text); x.font = font; x.lineLimit = 1; x.minimumScaleFactor = 0.75; if (color) x.textColor = new Color(color);
    return x;
  };
  const second = [t.second, t.stale].filter(Boolean).join(' · ');
  if (family === 'accessoryInline') line([t.first, t.stale].filter(Boolean).join(' · '), Font.body());
  else if (family === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true; w.setPadding(4, 4, 4, 4);
    for (const x of [line(t.big, Font.boldRoundedSystemFont(17)), line(t.small, Font.systemFont(11)), line(t.stale, Font.systemFont(9))]) if (x) { x.centerAlignText(); x.minimumScaleFactor = 0.5; }
  } else if (family === 'accessoryRectangular') {
    line(t.first, Font.boldSystemFont(16)); line(second, Font.systemFont(13)); line(t.third, Font.systemFont(13));
  } else {
    w.backgroundColor = new Color('#000000');
    line(t.second, Font.mediumSystemFont(12), '#8e939c'); w.addSpacer(6);
    const x = line(t.first, Font.boldRoundedSystemFont(20), '#d9dde3'); x.lineLimit = 3;
    w.addSpacer(); line(t.third, Font.mediumSystemFont(12), '#d9dde3');
    line([res.data && res.data.rank && res.data.rank.name, t.stale].filter(Boolean).join(' · '), Font.mediumSystemFont(11), '#c8323c');
  }
  return w;
}

if (config.runsInWidget) Script.setWidget(build(config.widgetFamily, await load()));
else if (Keychain.contains(KEY) || await ask()) {
  let res = await load();
  if (res.denied) { await say(res.error); Keychain.remove(KEY); if (await ask()) res = await load(); }
  if (res.error) await say(res.error);
  await build('small', res).presentSmall();
  await build('accessoryRectangular', res).presentAccessoryRectangular();
}
Script.complete();
