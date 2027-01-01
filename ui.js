import { SERVER, signIn, signUp } from './passkey.js';
import { rise } from './rise.js';
import * as E from './engine.js';
import * as S from './store.js';
import * as C from './coach.js';
const { fmt, isoDate, addDays, dayNum, MUSCLES, SOURCES, SESSIONS, REST } = E;

// ---------- small tools ----------
const $ = q => document.querySelector(q);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n2 = x => String(Math.round(x * 100) / 100);                 // a weight as it was typed: 82.5, 11.25
const kg1 = x => fmt(x, x < 50 ? 1 : 0).replace(/\.0$/, '');       // an estimate: no false precision
const tens = x => Math.round(x / 10) * 10;
const WD = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
const weekday = d => (dayNum(d) + 4) % 7;
const longDate = d => `${+d.slice(5, 7)}-р сарын ${+d.slice(8)}`;
const when = d => d === today ? 'Өнөөдөр' : d === addDays(today, 1) ? 'Маргааш' : d === addDays(today, -1) ? 'Өчигдөр' : `${WD[weekday(d)]}, ${longDate(d)}`;
const unit = ex => ex.bw ? 'кг нэмэлт' : ex.load === 'side' ? 'кг, нэг талдаа' : ex.load === 'hand' ? 'кг, нэг гартаа' : 'кг';
const pad = n => String(n).padStart(2, '0');

// Kept for this visit only: rest timer, chosen exercise, moved session.
let ui = JSON.parse(sessionStorage.getItem('garou-ui') || '{}');
const keep = o => { Object.assign(ui, o); sessionStorage.setItem('garou-ui', JSON.stringify(ui)); };

let tab = 'today', seg = 'log', month = 0, picked = null, shade = 'rank', stack = [], chat = [], busy = false, keys = null, find = '';
const scrolls = {}, drafts = {};  // drafts: what is typed but not saved, by form, so no redraw can lose it
let s, a, plan, today, seen;

function read() {
  const now = isoDate(), st = S.getState();
  if (st === seen && now === today) return;
  seen = s = st; today = now;
  a = s.profile ? E.analyse(s, today) : { empty: true, findings: [] };
}
// Notifications: this phone's subscription, and the public half of the server's key (the private half is the Worker secret VAPID)
let phonePush = null;
const PUSH_KEY = Uint8Array.from(atob('BOHp2zmFGeHfc3UYt2GvwfJY8EF8SJtjLAPH3E36ECUNdTXhfd8nP_U_uhLkAD2DqUMChm_s1Nk8wSYj-zjv1RI'.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const planOf = () => s.profile.plan || E.DEFAULT_PLAN;

// ---------- drawing: patch the page in place, so focus, scroll and open sections survive ----------
function morph(old, html) { const t = document.createElement('template'); t.innerHTML = html; kids(old, t.content); }
function kids(a, b) {
  let o = a.firstChild;
  for (const n of [...b.childNodes]) {
    const key = n.dataset?.key;
    if (key) { let m = o; while (m && m.dataset?.key !== key) m = m.nextSibling; while (m && o !== m) { const x = o; o = o.nextSibling; x.remove(); } }
    if (o && o.nodeName === n.nodeName && o.dataset?.key === key) { patch(o, n); o = o.nextSibling; }
    else { a.insertBefore(n, o); }
  }
  while (o) { const x = o; o = o.nextSibling; x.remove(); }
}
function patch(o, n) {
  if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
  const own = o.nodeName === 'DETAILS' ? 'open' : '';
  for (const { name, value } of [...n.attributes]) if (name !== own && o.getAttribute(name) !== value) o.setAttribute(name, value);
  for (const { name } of [...o.attributes]) if (name !== own && !n.hasAttribute(name)) o.removeAttribute(name);
  kids(o, n);
  if (o.nodeName === 'INPUT' && o.type !== 'file') { if (o.type === 'radio') o.checked = n.checked; else if (o.value !== n.value) o.value = n.value; }
  if (o.nodeName === 'TEXTAREA' || o.nodeName === 'SELECT') { if (o.value !== n.value) o.value = n.value; }
}

// ---------- pieces ----------
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  today: '<circle cx="12" cy="12" r="7.500"/><path d="m8.500 12.300 2.500 2.500 4.500-5"/>',
  body: '<path d="M4 18.500 9 12l4 3 7-9"/><path d="M15.500 6H20v4.500"/>',
  power: '<path d="M6.500 6.500v11M3.500 9v6M17.500 6.500v11M20.500 9v6M6.500 12h11"/>',
  coach: '<path d="M4.500 5.500h15v10.500H11L6.500 19.500V16h-2z"/>',
  book: '<path d="M5 6.500h14V19.500H5zM5 10.500h14M9 4.500v4M15 4.500v4"/>',
  gear: '<path d="M4 7.500h9M17 7.500h3M4 16.500h3M11 16.500h9"/><circle cx="15" cy="7.500" r="2"/><circle cx="9" cy="16.500" r="2"/>',
  close: '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>', back: '<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>', go: '<path d="m9.500 6 6 6-6 6"/>',
  up: '<path d="m6 14.500 6-6 6 6"/>', plus: '<path d="M12 5.500v13M5.500 12h13"/>', minus: '<path d="M5.500 12h13"/>', send: '<path d="M12 19V5.500M6 11l6-6 6 6"/>',
};
const btn = (act, text, o = {}) => `<button type="button" class="${o.cls || 'btn'}" data-a="${act}" ${o.v !== undefined ? `data-v="${esc(o.v)}"` : ''} ${o.label ? `aria-label="${esc(o.label)}"` : ''} ${o.more || ''}>${text}</button>`;
const bar = (f, label, mark) => `<svg class="bar" role="img" aria-label="${esc(label)}"><rect class="track" width="100%" height="100%" rx="3"/><rect class="fill" width="${fmt(Math.min(1, Math.max(0, f)) * 100, 1)}%" height="100%" rx="3"/>${mark ? `<rect class="mark" x="${fmt(Math.min(99, mark * 100), 1)}%" width="2" height="100%"/>` : ''}</svg>`;
const val = (form, name, saved) => drafts[form]?.[name] ?? (saved ?? '');
const field = (form, name, label, saved, extra = 'inputmode="decimal"') => `<label class="field"><span>${label}</span><input name="${name}" value="${esc(val(form, name, saved))}" autocomplete="off" ${extra}></label>`;
const select = (form, name, label, saved, options) => `<label class="field"><span>${label}</span><select name="${name}">${options.map(([v, t]) => `<option value="${esc(v)}" ${String(val(form, name, saved)) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const choice = (form, name, label, saved, options) => `<fieldset class="choice"><legend>${label}</legend><div>${options.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(val(form, name, saved)) === String(v) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
const form = (key, body, id = '') => `<form data-key="${esc(key)}" data-form="${esc(key)}" ${id ? `id="${id}"` : ''} novalidate>${body}</form>`;
const steps = (name, step, label) => `<span class="steps">${btn('step', icon(I.minus), { cls: 'round', label: `${label} хасах`, more: `data-n="${name}" data-d="-1" data-s="${step}"` })}${btn('step', icon(I.plus), { cls: 'round', label: `${label} нэмэх`, more: `data-n="${name}" data-d="1" data-s="${step}"` })}</span>`;
const row = (act, v, title, sub, end = '', key = '') => `<button type="button" class="row" data-a="${act}" data-v="${esc(v)}" ${key ? `data-key="${esc(key)}"` : ''}><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span><em>${end}</em>${icon(I.go)}</button>`;

const ART = { howl: [906, 560], alpha: [623, 467], calm: [640, 489] };
function wolf(k, { art = 'howl', blood = false, label = '', cls = '' } = {}) {
  const [w, h] = ART[art], lit = Math.max(0.001, Math.min(1, k)) * h, y = h - lit, img = c => `<image class="${c}" href="art/${art}.webp" width="${w}" height="${h}"/>`;
  return `<svg class="wolf ${cls} ${blood ? 'blood' : ''}" viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${img('dim')}<svg y="${y.toFixed(1)}" width="${w}" height="${lit.toFixed(1)}" viewBox="0 ${y.toFixed(1)} ${w} ${lit.toFixed(1)}">${img('lit')}</svg>${k > 0.01 && k < 0.995 ? `<path class="level" d="M0 ${y.toFixed(1)}H${w}"/>` : ''}<rect class="stain" width="${w}" height="${h}"/></svg>`;
}

const WORD = { good: 'Сайн', warn: 'Анхаар', bad: 'Зас', info: 'Мэдээлэл' };
const MARK = { good: '<path d="m7 12.500 3.500 3.500L17 8.500"/>', warn: '<path d="M12 7v6.500M12 16.800v.2"/>', bad: '<path d="m8 8 8 8M16 8l-8 8"/>', info: '<path d="M12 11v6M12 7.500v.2"/>' };
const SURE = ['Баттай биш', 'Дунд зэрэг', 'Итгэлтэй'];
const sure = s => s ? `<p class="sure s${s.level}"><svg viewBox="0 0 16 12" aria-hidden="true"><rect x="0" y="8" width="4" height="4" rx="1"/><rect x="6" y="4" width="4" height="8" rx="1"/><rect x="12" y="0" width="4" height="12" rx="1"/></svg><span><b>${SURE[s.level]}.</b> ${esc(s.basis)}.${s.next ? ` ${esc(s.next)}.` : ''}</span></p>` : '';
const finding = (f, extra = '') => `<article class="finding ${f.level}"><i role="img" aria-label="${WORD[f.level]}">${icon(MARK[f.level])}</i><div><h3>${esc(f.title)}</h3><p class="do">${esc(f.action)}</p>${sure(f.sure || f.area === 'plan' && { level: 2, basis: 'Хөтөлбөрөөс шууд тоолсон, дата хүлээх хэрэггүй', next: '' })}${extra}<details class="why"><summary>Яагаад?</summary><p>${esc(f.detail)}</p>${f.src.length ? `<p class="cite">${f.src.map(i => `<a href="${esc(SOURCES[i][2])}" target="_blank" rel="noopener">${esc(SOURCES[i][0].split(',')[0])}</a>`).join('')}</p>` : ''}</details></div></article>`;

// Line chart, x = day number. One lightness per role instead of hues: every chart here has one subject.
const charts = {};
const pts = (key, n) => Object.keys(s.days).filter(d => d > addDays(today, -n) && d <= today && Number.isFinite(s.days[d][key])).sort().map(d => [dayNum(d), s.days[d][key]]);
const smooth = p => { let m; return p.map(([x, y], i) => [x, m = i ? m + 0.2 * (y - m) : y]); };
const isoOf = x => new Date(x * 864e5).toISOString().slice(0, 10);
// A smooth line that never rises above or falls below the days it joins (monotone cubic)
function curve(p) {
  const f = v => v.toFixed(1), n = p.length; if (n < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${f(q[0])} ${f(q[1])}`).join('');
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return `M${f(p[0][0])} ${f(p[0][1])}` + p.slice(1).map((q, i) => { const h = (q[0] - p[i][0]) / 3; return `C${f(p[i][0] + h)} ${f(p[i][1] + m[i] * h)} ${f(q[0] - h)} ${f(q[1] - m[i + 1] * h)} ${f(q[0])} ${f(q[1])}`; }).join('');
}
// A chart without words, for a card or a list row
function spark(p, { bars, met, w = 140, h = 44 } = {}) {
  if (p.filter(q => q[1] !== null).length < 2) return '';
  const v = p.filter(q => q[1] !== null), lo = bars ? 0 : Math.min(...v.map(q => q[1])), hi = Math.max(...v.map(q => q[1])), x0 = p[0][0], span = p.at(-1)[0] - x0 || 1, Y = y => h - 4 - (y - lo) / (hi - lo || 1) * (h - 8);
  if (bars) { const step = w / (span + 1), b = Math.min(12, step * 0.62); return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true">${p.map(q => { const x = (q[0] - x0 + 0.5) * step - b / 2, y = q[1] === null ? h - 3 : Math.min(h - 3, Y(q[1])); return `<rect class="${q[1] !== null && met(q[1]) ? 'met' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${b.toFixed(1)}" height="${(h - y).toFixed(1)}" rx="${Math.min(3, b / 2).toFixed(1)}"/>`; }).join('')}</svg>`; }
  const X = x => 3 + (x - x0) / span * (w - 10), l = curve(v.map(q => [X(q[0]), Y(q[1])]));
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="under" d="${l}L${X(v.at(-1)[0]).toFixed(1)} ${h}L${X(v[0][0]).toFixed(1)} ${h}Z"/><path d="${l}"/><circle cx="${X(v.at(-1)[0]).toFixed(1)}" cy="${Y(v.at(-1)[1]).toFixed(1)}" r="3.500"/></svg>`;
}
const lastDays = (key, n = 7) => Array.from({ length: n }, (_, i) => { const d = addDays(today, i - n); return [dayNum(d), s.days[d]?.[key] ?? null]; });

// The number on top answers first; sliding a finger over the plot replaces it. Daily amounts are bars from zero, measurements are lines.
function chart(id, series, { ref, band, digits = 1, u = '', c = '', head, tall } = {}) {
  series = series.filter(l => l.pts.length);
  const xs = series.flatMap(l => l.pts.map(p => p[0])), bars = series[0]?.kind === 'bars';
  if (new Set(xs).size < 2) return '<p class="dim">График хоёр өдрийн датанаас эхэлж гарна.</p>';
  const ys = [...series.flatMap(l => l.pts.map(p => p[1])), ...(ref ? [ref[1]] : []), ...(band || []).flatMap(b => [b[1], b[2]]), ...(bars ? [0] : [])];
  const W = 350, H = tall ? 262 : 208, L = 2, T = 14, B = 26, x0 = Math.min(...xs) - (bars ? 0.6 : 0), x1 = Math.max(...xs) + (bars ? 0.6 : 0), lo = Math.min(...ys), hi = Math.max(...ys), R = hi >= 1000 ? 42 : 34;
  const st = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(v => (hi - lo) / v <= 3.4) || 10000;
  const gap = Math.max((hi - lo) * 0.08, st * 0.2), y0 = bars ? 0 : lo - gap, y1 = hi + gap;
  const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => T + (y1 - y) / (y1 - y0) * (H - T - B), floor = Y(y0);
  const path = p => curve(p.map(q => [X(q[0]), Y(q[1])]));
  const short = x => isoOf(x).slice(5).replace('-', '/'), main = series.find(l => !l.kind) || series[0], t = dayNum(today);
  let g = `<defs><linearGradient id="fade-${id}" x1="0" y1="0" x2="0" y2="1"><stop class="s0" offset="0"/><stop class="s1" offset="1"/></linearGradient></defs>`;
  for (let y = Math.ceil(y0 / st - 1e-9) * st; y <= y1; y += st) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${W - R + 8}" y="${Y(y) + 4}">${fmt(y, st < 1 ? 1 : 0)}</text>`;
  const first = Math.ceil(x0), n = Math.min(3, Math.floor(x1) - first); for (let i = 0; i <= n; i++) { const x = Math.round(first + (Math.floor(x1) - first) * i / n); g += `<text x="${X(x).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${x === t ? 'өнөөдөр' : short(x)}</text>`; }
  if (band) g += `<path class="band" d="${path(band.map(b => [b[0], b[1]]))}${path(band.map(b => [b[0], b[2]]).reverse()).replace('M', 'L')}Z"/>`;
  if (t < x1 - 7) g += `<line class="now" x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${floor}"/>`;
  for (const l of series) {
    if (l.kind === 'dots') g += l.pts.map(p => `<circle class="dot" cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2"/>`).join('');
    else if (l.kind === 'bars') { const w = Math.min(16, (X(1) - X(0)) * 0.68); g += l.pts.map(p => `<rect class="bar1 ${!l.met || l.met(p[1]) ? 'met' : ''}" x="${(X(p[0]) - w / 2).toFixed(1)}" y="${Y(p[1]).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(0, floor - Y(p[1])).toFixed(1)}" rx="${Math.min(3, w / 3).toFixed(1)}"/>`).join(''); }
    else g += `${l.kind ? '' : `<path class="area" fill="url(#fade-${id})" d="${path(l.pts)}L${X(l.pts.at(-1)[0]).toFixed(1)} ${floor}L${X(l.pts[0][0]).toFixed(1)} ${floor}Z"/>`}<path class="line ${l.kind || ''}" d="${path(l.pts)}"/>${l.kind ? '' : `<circle class="halo" cx="${X(l.pts.at(-1)[0])}" cy="${Y(l.pts.at(-1)[1])}" r="10"/><circle class="end" cx="${X(l.pts.at(-1)[0])}" cy="${Y(l.pts.at(-1)[1])}" r="4.500"/>`}`;
  }
  if (ref) g += `<line class="ref" x1="${L}" x2="${W - R}" y1="${Y(ref[1])}" y2="${Y(ref[1])}"/>${bars ? '' : `<text class="reft" x="${L + 2}" y="${Y(ref[1]) - 6 < T ? Y(ref[1]) + 15 : Y(ref[1]) - 6}">${ref[0]} ${fmt(ref[1], digits === 0 ? 0 : 1).replace(/\.0$/, '')}</text>`}`;
  const all = main.pts, rest = head || (bars ? [fmt(E.mean(all.map(p => p[1])), digits), `${u} дунджаар${ref ? `, ${ref[0].toLowerCase()} ${fmt(ref[1], digits).replace(/\.0$/, '')}` : ''}`] : [fmt(all.at(-1)[1], digits), `${u}, ${when(isoOf(all.at(-1)[0])).toLowerCase()}`]);
  charts[id] = { series, X, W, digits, u, rest };
  const rows = [...new Set(xs)].sort((p, q) => q - p).slice(0, 40), at = (l, x) => l.pts.find(p => p[0] === x);
  return `<figure class="chart ${c}"><figcaption><output class="num">${rest[0]}</output><small>${rest[1]}</small></figcaption>
  <svg data-chart="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${series.map(l => l.name).join(', ')}. Утгыг доорх хүснэгтээс уншина.">${g}<line class="cross" y1="${T}" y2="${floor}"/></svg>
  ${series.length > 1 ? `<div class="key">${series.map(l => `<span><i class="${l.kind || 'solid'}"></i>${l.name}</span>`).join('')}</div>` : ''}
  <details><summary>Бүх тоо</summary><table><tr><th>Огноо</th>${series.map(l => `<th>${l.name}</th>`).join('')}</tr>${rows.map(x => `<tr><td>${short(x)}</td>${series.map(l => `<td>${at(l, x) ? fmt(at(l, x)[1], digits) : ''}</td>`).join('')}</tr>`).join('')}</table></details></figure>`;
}
function probe(e) {
  const svg = e.target.closest?.('svg[data-chart]'); if (!svg) return;
  const c = charts[svg.dataset.chart], box = svg.getBoundingClientRect(), px = (e.clientX - box.left) / box.width * c.W;
  const x = [...new Set(c.series.flatMap(l => l.pts.map(p => p[0])))].reduce((p, q) => Math.abs(c.X(q) - px) < Math.abs(c.X(p) - px) ? q : p);
  const cross = svg.querySelector('.cross'); cross.setAttribute('x1', c.X(x)); cross.setAttribute('x2', c.X(x)); cross.classList.add('on');
  const got = c.series.map(l => [l.name, l.pts.find(q => q[0] === x)]).filter(p => p[1]), [big, small] = svg.previousElementSibling.children;
  big.textContent = fmt(got[0][1][1], c.digits); small.textContent = `${c.u}, ${longDate(isoOf(x))}${got.length > 1 ? `, ${got.slice(1).map(p => `${p[0].toLowerCase()} ${fmt(p[1][1], c.digits)}`).join(', ')}` : ''}`;
}
function unprobe() { for (const x of document.querySelectorAll('.cross.on')) { x.classList.remove('on'); const svg = x.closest('svg'), [big, small] = svg.previousElementSibling.children; [big.textContent, small.textContent] = charts[svg.dataset.chart].rest; } }

// ---------- words about numbers ----------
const MODE = [['gain', 'Булчин нэмэх'], ['hold', 'Жин барих'], ['cut', 'Өөх хасах']];
const span = (w, u) => u === 'w' ? Math.max(1, Math.round(w)) : Math.max(1, Math.round(w / 4.35));
function etaText(e) {
  if (!e) return 'Өсөлт хараахан хэмжигдээгүй тул хугацаа хэлэх эрт байна.';
  if (e.far) return 'Хагас жилээс цаана, тийм холыг таамаглавал худлаа болно.';
  const u = (e.latest ?? e.soonest) < 16 ? 'w' : 'm', from = span(e.soonest, u), to = e.latest !== null && span(e.latest, u), name = u === 'w' ? 'долоо хоног' : 'сар';
  return to === false ? `${from} ${name}${u === 'w' ? 'оос' : 'аас'} эрт хүрэхгүй.` : `${from === to ? `Ойролцоогоор ${from}` : `${from}–${to}`} ${name}${u === 'w' ? 'ийн' : 'ын'} дараа хүрнэ.`;
}
const soon = () => a.plan.reach && s.profile.mode !== 'hold' && Math.abs(s.profile.goalKg - a.kg) >= 0.3 ? `Өдөрт ${tens(a.targetKcal)} ккал идвэл ${addDays(today, a.plan.reach).slice(0, 4)} оны ${+addDays(today, a.plan.reach).slice(5, 7)}-р сард хүрнэ.` : goalLine();
function goalLine() {
  const g = s.profile.goalKg;
  if (s.profile.mode === 'hold') return `Жингээ ${n2(g)} кг орчимд барьж байна.`;
  if (Math.abs(g - a.kg) < 0.3) return `Зорилтот ${n2(g)} кг-даа хүрчихсэн.`;
  const at = n => `${addDays(today, n).slice(0, 4)} оны ${+addDays(today, n).slice(5, 7)}-р сард`;
  const habit = a.habit && a.enough.intake ? a.habit.reach ? `Одоогийн хоолоороо ${n2(g)} кг-д ${at(a.habit.reach)} хүрнэ.` : s.profile.mode === 'gain' ? `Одоогийн хоолоороо ${n2(g)} кг-д нэг жилд хүрэхгүй: жин нэмэх тусам зарцуулалт өсдөг тул хоолоо дагуулж нэмнэ.` : `Одоогийн хоолоороо ${n2(g)} кг-д нэг жилийн дотор хүрэхгүй.` : '';
  return `${habit} ${a.plan.reach ? `Өдөрт ${tens(a.targetKcal)} ккал барьвал ${n2(g)} кг-д ${at(a.plan.reach)} хүрэх тооцоотой.` : ''}`.trim();
}
const setText = x => `${n2(x.kg)} × ${x.reps}`;
const chips = list => `<span class="chips">${list.map(x => btn('open', `${setText(x)}${x.rir ? `<small>RIR ${n2(x.rir)}</small>` : ''}`, { cls: 'chip', v: `set|${x.id}`, label: `${n2(x.kg)} кг, ${x.reps} давталт, засах` })).join('')}</span>`;
const bestBefore = (id, d) => Math.max(0, ...E.strengthHistory(s.sets.filter(x => x.date < d), id, s.exercises, a.ctx).map(p => p[1]), s.profile.baseline?.[id] ? E.e1rm({ rir: 0, ...s.profile.baseline[id] }, s.exercises[id], a.ctx) : 0);
function recordsToday() { // exercises whose estimated 1RM today beats everything before
  if (a.empty) return [];
  return [...new Set(s.sets.filter(x => x.date === today).map(x => x.ex))].filter(id => { const b = s.exercises[id] && bestBefore(id, today); return b > 0 && Math.max(0, ...s.sets.filter(x => x.date === today && x.ex === id && x.reps + x.rir <= E.MAX_REPS).map(x => E.e1rm(x, s.exercises[id], a.ctx))) > b + 0.05; });
}

const ring = (f, c, inside = '') => `<svg class="ring ${c}" viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="44"/>${f > 0.005 ? `<circle class="fill" cx="50" cy="50" r="44" pathLength="100" stroke-dasharray="${fmt(Math.min(1, f) * 100, 1)} 100" transform="rotate(-90 50 50)"/>` : ''}${inside}</svg>`;
const TICK = '<path class="tick" d="m34 51 11 11 22-23"/>';
const goalsOf = d => E.dayGoals(s, d, a.macro?.protein);
// ---------- today ----------
function goals(t) { // three things decide the day
  const g = goalsOf(today), d = s.days[today] || {}, one = (f, c, name, v, act, to) => `<li>${btn(act, `${ring(f, c, f >= 1 ? TICK : '')}<b>${name}</b><small>${v}</small>`, { cls: 'goal-ring', v: to, more: act ? '' : 'disabled' })}</li>`;
  return `<section class="goals ${g.all ? 'all' : ''}"><h2 class="head">${g.all ? 'Бүтэн өдөр' : 'Өнөөдрийн 3 зорилт'}<small>${[g.train, g.protein, g.weight].filter(x => x === 1).length}/3</small></h2><ol>${one(g.train, 'red', 'Дасгал', g.rest ? 'Амрах өдөр' : t.setsTotal ? `${t.setsDone}/${t.setsTotal} сет` : `${t.mine.length} сет`, 'pickfirst', '')}${one(g.protein, 'amber', 'Уураг', a.empty ? 'Эхлээд жин' : `${fmt(d.protein || 0)}/${fmt(a.macro.protein)} г`, 'open', 'day')}${one(g.weight, 'blue', 'Жин', g.weight ? `${n2(d.kg)} кг` : 'Оруулаагүй', 'open', 'day')}</ol></section>`;
}
function session() {
  const moved = ui.moved?.date === today && ui.moved.session, p = planOf();
  const t = E.todayPlan(moved ? { ...s, profile: { ...s.profile, plan: { ...p, days: { ...p.days, [weekday(today)]: moved } } } } : s, today);
  const mine = s.sets.filter(x => x.date === today), extra = [...new Set([...mine.map(x => x.ex), ...(ui.pick?.date === today ? [ui.pick.ex] : [])])].filter(id => s.exercises[id] && !t.items.some(i => i.ex === id));
  const items = [...t.items, ...extra.map(ex => ({ ex, sets: 2, extra: true, name: s.exercises[ex].name, done: mine.filter(x => x.ex === ex).length, target: E.nextTarget(s.sets, ex, s.exercises[ex], today, s.profile.baseline?.[ex]) }))];
  const picked = ui.pick?.date === today && items.find(i => i.ex === ui.pick.ex);
  return { ...t, items, mine, current: picked || null, upcoming: items.find(i => i.done < i.sets && i !== picked) || null };
}

// What the next set should be: the target first, then as many reps fewer as this lifter lost between sets last time (1 if unknown).
const plannedRir = (i, n) => E.effort(s.exercises[i.ex], n, i.sets);
function guess(i, mine, n = mine.length) {
  if (!n) return i.target || {};
  const l = i.target?.last || [], drop = l.length > 1 && l[0].kg === l[1].kg ? Math.min(4, Math.max(0, l[0].reps + l[0].rir - l[1].reps - l[1].rir)) : 1, from = mine[n - 1] || guess(i, mine, n - 1);
  return from.reps ? { kg: from.kg, rir: plannedRir(i, n).rir, reps: Math.max(1, from.reps + (from.rir || 0) - drop - plannedRir(i, n).rir) } : {};
}
const plateText = (id, kg) => { const p = E.plates(E.number(kg), id); return p ? `Нэг талд: <b>${p.map(n2).join(' + ')}</b><br>` : ''; };
function restScreen(i) { // between sets nothing else matters: how long, and what comes next
  const n = s.sets.filter(x => x.date === today && x.ex === i.ex).length, g = guess(i, s.sets.filter(x => x.date === today && x.ex === i.ex)), left = REST - (Date.now() - ui.rest) / 1000;
  return `<section class="breath ${hue(s.exercises[i.ex])}"><div class="dial">${ring(left / REST, '')}<p><b class="num" id="count" role="timer">${mmss(left)}</b><small>амар</small></p></div>
  <p class="dim">Дараа нь</p><h2>${esc(i.name)}</h2><p class="coming"><b class="num">${g.reps ? setText(g) : '–'}</b><small>${n + 1}-р сет, ${plannedRir(i, n).text}</small></p></section>
  <div class="dock">${btn('restoff', 'Одоо эхлэх', { cls: 'main' })}${ui.lastSet && s.sets.some(x => x.id === ui.lastSet) ? btn('undo', 'Сүүлийн сетийг буцаах', { cls: 'link' }) : ''}</div>`;
}
function logger(i, first) {
  const ex = s.exercises[i.ex], mine = s.sets.filter(x => x.date === today && x.ex === i.ex), t = i.target, key = `log:${i.ex}`;
  const base = guess(i, mine), warm = first && !mine.length && base.kg >= 20 ? Math.round(base.kg / 2 / 2.5) * 2.5 : 0, k = val(key, 'kg', base.kg !== undefined ? n2(base.kg) : ex.bw ? '0' : ''), r = val(key, 'reps', base.reps), aimAt = plannedRir(i, mine.length), rir = val(key, 'rir', aimAt.rir);
  const before = t?.last?.[mine.length], last = before && !t.eased ? `Өмнө энэ сетэнд: <b>${setText(before)}</b>${before.rir ? `, RIR ${n2(before.rir)}` : ''} <span class="dim">(${when(t.date).toLowerCase()})</span>` : t?.last?.length ? `${t.eased ? 'Давталт цөөдсөн тул жинг хөнгөлөв. ' : ''}${when(t.date)}: ${t.last.map(setText).join(', ')}` : t ? t.eased ? `Дээд сет чинь ${n2(s.profile.baseline[i.ex].kg)} × ${s.profile.baseline[i.ex].reps}. Булчинд ${ex.range[0]}–${ex.range[1]} давталт илүү тохирох тул хөнгөлөв` : 'Анх хэлсэн дээд сетээс чинь авсан зорилт' : `${ex.range[0]}–${ex.range[1]} давталт хийж чадах жин сонго`;
  return `${form(key, `<div class="lift"><div><p class="muscle">${ex.direct.map(m => MUSCLES[m]).join(', ')}</p><h2>${esc(ex.name)}</h2></div>${btn('open', 'Явц', { cls: 'link', v: `ex|${i.ex}` })}</div>
    <p class="nth"><b>${mine.length + 1}-р сет</b> / ${Math.max(i.sets, mine.length + 1)}${mine.length ? chips(mine) : ''}</p>
    <div class="big"><label><input name="kg" value="${esc(k)}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Жин, ${unit(ex)}"></label><span aria-hidden="true">×</span><label><input name="reps" value="${esc(r)}" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="Давталт"></label>
      <div class="under"><small>${unit(ex)}</small>${steps('kg', `ex:${i.ex}`, 'Жин')}</div><div class="under"><small>давталт</small>${steps('reps', 1, 'Давталт')}</div></div>
    <p class="last">${plateText(i.ex, k)}${warm ? `Эхлээд халаалт: <b>${n2(warm)} × 8</b>, бүртгэх шаардлагагүй.<br>` : ''}${last}</p>
    <div class="rir">${choice(key, 'rir', `Зорилт ${aimAt.text}. Өшөө хэдэн давталт хийж чадах байсан бэ?`, aimAt.rir, [0, 1, 2, 3, 4].map(x => [x, x]))}</div>`, 'log').replace('<form ', `<form class="${hue(ex)}" `)}
  <div class="dock">${restPill()}<button class="main" form="log">${mine.length + 1}-р сет болсон<b>${k !== '' && r ? `${esc(k)} × ${esc(r)}` : ''}</b></button></div>`;
}
const effortText = i => { const l = Array.from({ length: i.sets }, (_, n) => plannedRir(i, n).text); return `${l.length > 1 ? `${l[0]}, сүүлийн сет ${l.at(-1)}` : l[0]}`; };
const exRow = i => `<button type="button" class="row ${i.done >= i.sets ? 'off' : ''}" data-a="pick" data-v="${esc(i.ex)}" data-key="i-${esc(i.ex)}"><i class="tag ${hue(s.exercises[i.ex])}"></i><span><b>${esc(i.name)}</b><small>${i.done ? s.sets.filter(x => x.date === today && x.ex === i.ex).map(setText).join(', ') : aim(i.target, s.exercises[i.ex]) + was(i.target)}</small><small class="effort">${effortText(i)}</small></span><em>${i.done >= i.sets ? icon('<path d="m7 12.500 3.500 3.500L17 8.500"/>') : `${i.done}/${i.sets}`}</em>${icon(I.go)}</button>`;
const was = t => t?.last?.length ? `, өмнө ${t.last[0].kg === t.kg ? '' : n2(t.last[0].kg) + ' '}× ${t.last[0].reps}` : '';
function restPill(over) {
  const mine = s.sets.filter(x => x.date === today); if (!mine.length || !ui.rest || Date.now() - ui.rest > 6e5) return '';
  return `<div class="glass rest" data-key="rest">${over ? '<span id="over">Сүүлийн сет бүртгэгдлээ</span>' : `<span id="clock" role="timer">${clock()}</span>`}${ui.lastSet && s.sets.some(x => x.id === ui.lastSet) ? btn('undo', over ? 'Буцаах' : 'Сүүлийн сетийг буцаах', { cls: 'link' }) : ''}${btn('restoff', icon(I.close), { cls: 'plain', label: 'Амралтын цаг хаах' })}</div>`;
}
const mmss = x => `${Math.floor(Math.max(0, Math.ceil(x)) / 60)}:${pad(Math.max(0, Math.ceil(x)) % 60)}`;
// The phone rings when the rest is over, also when it is locked. No signal in the gym: no ring, the clock on the screen still runs.
function ringAfter(sec) {
  if (!phonePush || S.syncStatus().state === 'off') return;
  const i = sec && session().current, mine = i && s.sets.filter(x => x.date === today && x.ex === i.ex), g = i && guess(i, mine);
  S.rest(sec, i ? `${i.name}${g.reps ? `, ${setText(g)}` : ''}`.slice(0, 120) : undefined).catch(() => {});
}
const clock = () => { const left = REST - Math.floor((Date.now() - ui.rest) / 1000); return left > 0 ? `<b>${Math.floor(left / 60)}:${pad(left % 60)}</b> амар` : `<b>+${Math.floor(-left / 60)}:${pad(-left % 60)}</b> эхэлж болно`; };

const gear = () => btn('open', icon(I.gear), { cls: 'plain gear', v: 'settings', label: 'Тохиргоо' });

// The day's food as three columns: the width is the share of the day's kcal, the height is how much of it is eaten. Filled from the ground up, like the wolf.
const MACROS = [['carbs', 'Нүүрс ус', 'amber', 4], ['protein', 'Уураг', 'red', 4], ['oil', 'Өөх тос', 'blue', 9]];
const tube = (id, w, H, h) => `<clipPath id="${id}"><rect width="${fmt(w, 1)}" height="${H}" rx="14"/></clipPath><g clip-path="url(#${id})"><rect class="track" width="${fmt(w, 1)}" height="${H}"/><rect class="fill" y="${fmt(H - h, 1)}" width="${fmt(w, 1)}" height="${fmt(h, 1)}"/></g>`;
function columns(d) {
  const W = 326, H = 128, gap = 6, min = 78, all = MACROS.reduce((t, [k, , , e]) => t + a.macro[k] * e, 0), room = W - 2 * gap - 3 * min;
  let x = 0;
  return `<svg class="cols" viewBox="0 0 ${W} ${H + 22}" aria-hidden="true">${MACROS.map(([k, name, c, e]) => {
    const w = min + room * a.macro[k] * e / all, f = Math.min(1, (d[k] || 0) / a.macro[k]), h = f * H, at = x; x += w + gap;
    return `<g class="${c}"><text class="name" x="${fmt(at + 2, 1)}" y="13">${name}</text><g transform="translate(${fmt(at, 1)} 22)">${tube(`m-${k}`, w, H, h)}<text class="n" x="11" y="${H - 28}">${Number.isFinite(d[k]) ? fmt(d[k]) : '–'}</text><text class="of" x="11" y="${H - 11}">/ ${fmt(a.macro[k])} г</text></g></g>`; }).join('')}</svg>`;
}
// Is the lifter getting closer? Weight on its way to the goal, then how many lifts are really going up.
function goalPanel() {
  if (a.empty) return '';
  const g = s.profile.goalKg, days = Object.keys(s.days).filter(d => Number.isFinite(s.days[d].kg)).sort(), from = s.days[days[0]].kg, way = Math.abs(g - from) < 0.3 ? 1 : Math.min(1, Math.max(0, (a.kg - from) / (g - from)));
  const plan = [...new Set(Object.values(planOf().sessions).flat().map(i => i.ex))].filter(i => s.exercises[i]), up = plan.filter(i => a.strength?.[i] && a.strength[i].perWeek >= Math.max(0.1, a.strength[i].se)), still = (a.stalled || []).filter(i => !up.includes(i)), rest = plan.length - up.length - still.length;
  const K = tens(a.targetKcal), left = K - (s.days[today]?.kcal || 0), pace = a.pace === undefined ? '' : `Долоо хоногт ${fmt(a.pace * a.kg / 100, 2, true)} кг. `;
  const seg = (c, n) => n ? `<rect class="${c}" x="${fmt(seg.x, 2)}" width="${fmt((seg.w = n / plan.length * 326) - 3, 2)}" height="12" rx="4"/>${(seg.x += seg.w, '')}` : ''; seg.x = 0;
  return `<section class="goal"><h2 class="head">Зорилго руу${btn('tab', 'Дэлгэрэнгүй', { cls: 'link', v: 'body' })}</h2>
  ${state()}<div class="blue"><p class="line"><b>Жин</b><span><b class="num">${fmt(a.kg, 1)}</b> / ${n2(g)} кг</span></p>${bar(way, `Зорилтот жингийн замын ${fmt(way * 100)}%`)}<p class="dim">${pace}${soon()}</p></div>
  <p class="line"><b>Хүч</b><span>${plan.length} дасгал</span></p><svg class="split" viewBox="0 0 326 12" aria-hidden="true">${seg('up', up.length)}${seg('still', still.length)}${seg('wait', rest)}</svg>
  <p class="legend3"><span class="up"><b class="num">${up.length}</b> ахиж байна</span><span class="still"><b class="num">${still.length}</b> зогссон</span><span class="wait"><b class="num">${rest}</b> хэмжиж байна</span></p>
  ${up.length + still.length ? '' : '<p class="dim">Нэг дасгалыг 2 долоо хоногт дор хаяж 4 удаа бүртгэхэд ахиц нь гарна.</p>'}
  ${row('open', 'day', 'Өнөөдрийн хоол', Number.isFinite(s.days[today]?.kcal) ? `${fmt(Math.abs(left))} ккал ${left < 0 ? 'илүү' : 'үлдсэн'}, уураг ${fmt(s.days[today].protein || 0)}/${fmt(a.macro.protein)} г` : `Зорилт ${fmt(K)} ккал, ${fmt(a.macro.protein)} г уураг`)}</section>`;
}
const STATE = { works: ['good', 'Арга чинь ажиллаж байна'], part: ['info', 'Нэг тал нь батлагдсан'], stuck: ['bad', 'Засах зүйл байна'], early: ['info', 'Дүгнэхэд эрт байна'] };
function state() { // one line: is what the lifter does now working
  const v = E.verdict(a), [mark, name] = STATE[v.state], w = v.weight === null ? 'Жин: дата хүрэлцээгүй' : v.weight ? 'Жин: зорилтот хурдаараа' : `Жин: ${a.pace < E.PACE[s.profile.mode][0] ? 'удаан' : 'хурдан'}`, p = v.strength === null ? 'хүч: хэмжиж байна' : `хүч: ${v.of} дасгалын ${v.up} нь ахиж байна`;
  return `<div class="state ${mark}"><i>${icon(MARK[mark])}</i><p><b>${name}</b><small>${w}, ${p}</small></p></div>`;
}
const CARDIO = { treadmill: 'Гүйлтийн зам', stairs: 'Шат' };
const cardioText = c => `${CARDIO[c.type]} ${n2(c.min)} мин, ${c.type === 'stairs' ? `${n2(c.speed)} алхам/мин` : `${n2(c.speed)} км/ц${c.incline ? `, ${n2(c.incline)}%` : ''}`}`;
const burnt = c => a.empty ? '' : `${tens(E.cardioKcal(c, a.kg))} ккал`;
const cardioRows = () => s.cardio.filter(c => c.date === today).map(c => row('open', `cardio|${c.id}`, cardioText(c), '', burnt(c), `c-${c.id}`)).join('') + btn('open', `${icon(I.plus)}Кардио нэмэх`, { cls: 'add', v: 'cardio' });

// Seven days against the plan, then one decision
const memo = {}; // forecasts replay the analysis many times: once per change of data is enough
const once = (name, fn) => { if (memo[name]?.s !== s || memo[name].d !== today) memo[name] = { s, d: today, v: fn(s, today) }; return memo[name].v; };
function weekPanel() {
  const w = once('week', E.weekReview); if (!w || !w.trained && !w.kcal) return '';
  const line = (n, v, of, good, days = '') => `<li class="${good === null ? '' : good ? 'ok' : 'low'}"><span>${n}</span>${days}<b>${v}</b><small>${of}</small></li>`, b = w.verdict.block, plan = review().items, better = plan.findIndex(x => x.level === 'bad');
  return `<section class="review"><h2 class="head">Сүүлийн 7 хоног</h2><ul>
  ${line('Дасгал', `${w.trained}/${w.planned}`, 'өдөр', w.trained >= w.planned, spark(Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 7); return [dayNum(d), s.sets.filter(x => x.date === d).length || null]; }), { bars: true, met: () => true, w: 84, h: 24 }))}${line('Сет', `${w.sets}/${w.plannedSets}`, '', w.sets >= w.plannedSets * 0.9)}
  ${w.tried ? line('Өмнөхөө давсан', `${w.hit}/${w.tried}`, 'дасгал', w.hit >= w.tried * 0.25) : ''}${w.pace === null ? '' : line('Жин', fmt(w.pace, 2, true), 'кг, долоо хоногт', w.verdict.weight)}
  ${w.kcal ? line('Илчлэг', tens(w.kcal), `/ ${tens(w.targetKcal)} ккал`, Math.abs(w.kcal - w.targetKcal) < 150, `<i class="amber">${spark(lastDays('kcal'), { bars: true, met: v => v >= w.targetKcal * 0.95, w: 84, h: 24 })}</i>`) : ''}${w.proteinDays ? line('Уураг хүрсэн', `${w.protein}/${w.proteinDays}`, 'өдөр', w.protein >= w.proteinDays * 0.7, `<i class="red">${spark(lastDays('protein'), { bars: true, met: v => v >= a.macro.protein * 0.9, w: 84, h: 24 })}</i>`) : ''}
  ${w.sleep ? line('Нойр', n2(Math.round(w.sleep * 10) / 10), 'цаг', w.sleep >= 7, `<i class="violet">${spark(lastDays('sleep'), { bars: true, met: v => v >= 7, w: 84, h: 24 })}</i>`) : ''}${w.cardio ? line('Кардио', fmt(w.cardio), 'минут', null) : ''}</ul>
  <h3 class="head">Дараагийн 7 хоногт</h3>${b ? change(b) : better >= 0 ? change(plan[better], better) : w.verdict.state === 'early' ? '<p>Сет бүрээ, өглөөний жингээ бүртгэ. Өөр юу ч бүү өөрчил.</p>' : '<p>Юу ч бүү өөрчил. Ажиллаж байгаа аргаа үргэлжлүүл.</p>'}</section>`;
}
function proofPanel() {
  const p = once('proof', E.proof); if (!p.list.length) return `<p class="dim">Аппын таамгийг бодит жинтэй чинь тулгахад 4 долоо хоногийн жин, хоолны дата хэрэгтэй.</p>`;
  return `<h3 class="head">Аппын таамаг хэр зөв бэ?</h3><p>2 долоо хоногийн өмнөх датагаар таамаглаад, бодит жинтэй чинь тулгав. Дундаж зөрүү <b>${fmt(p.error, 2)} кг</b>.${p.error < p.still ? '' : ' Одоогоор "жин өөрчлөгдөхгүй" гэснээс дээргүй тул таамагт нь бүү найд.'}</p>
  <table class="proof"><thead><tr><th>Өдөр</th><th>Таамаг</th><th>Бодит</th></tr></thead><tbody>${p.list.map(x => `<tr><td>${longDate(x.date)}</td><td>${fmt(x.guess, 1)}</td><td>${fmt(x.real, 1)} кг</td></tr>`).join('')}</tbody></table>`;
}
// Health data that stopped coming
function stale() {
  const at = S.healthAt(); if (!at || Date.now() - at < 40 * 36e5) return '';
  return `<section class="stale"><p><b>Health-ийн дата ${ago(at).toLowerCase()} сүүлд орсон.</b></p><a class="btn" href="shortcuts://run-shortcut?name=Garou">Одоо шинэчлэх</a></section>`;
}
const mini = (c, name, v, goal, text) => `<div class="${c}"><p><b>${name}</b><span>${v ? text : '–'}<small> / ${fmt(goal)}</small></span></p>${bar((v || 0) / goal, `${name} ${v ? text : 'оруулаагүй'}`)}</div>`;
function food() {
  if (a.empty) return '';
  const d = s.days[today] || {}, K = tens(a.targetKcal), left = K - (d.kcal || 0), over = left < 0, P = E.plate({ carbs: a.macro.carbs - (d.carbs || 0), protein: a.macro.protein - (d.protein || 0) }, new Date().getHours());
  const eat = [P.rice >= 30 && `${P.rice} г чанасан будаа`, P.chicken >= 30 && `${P.chicken} г тахианы цээж`].filter(Boolean), old = S.healthAt() && !Object.keys(s.days).some(x => x > addDays(today, -8) && Number.isFinite(s.days[x].carbs));
  return `<section class="food"><h2 class="head">Өнөөдрийн хоол${btn('open', 'Оруулах', { cls: 'link', v: 'day' })}</h2>
  <p class="left"><b class="num">${fmt(Math.abs(left))}</b><span>ккал ${over ? 'илүү' : 'үлдсэн'}<small>${fmt(d.kcal || 0)} / ${fmt(K)}</small></span></p>
  <button type="button" class="cols-btn" data-a="open" data-v="day" aria-label="${MACROS.map(([k, n]) => `${n} ${fmt(d[k] || 0)} / ${fmt(a.macro[k])} г`).join(', ')}">${columns(d)}</button>
  ${old ? `<p class="say">Хоолны дата Health-ээс ирэхгүй байна. Хуучин Shortcut-ыг шинээр сольсноор ирнэ.</p>${btn('open', 'Shortcut-аа шинэчлэх', { v: 'phone' })}` : eat.length && !over ? `<p class="say">Дараагийн хоолондоо жишээ нь: <b>${eat.join(', ')}</b>.</p>` : `<p class="say">${over && left < -200 ? 'Өнөөдөр зорилтоосоо давсан. Маргааш хэвийн хэмжээндээ буц, нөхөж хасах хэрэггүй.' : 'Өнөөдрийн хоолны зорилт биелсэн.'}</p>`}
  <div class="minis">${mini('green', 'Алхам', d.steps, 5000, fmt(d.steps))}${mini('violet', 'Нойр, цаг', d.sleep, 7, n2(d.sleep))}</div></section>`;
}
// Monday to Sunday: what is planned and what is done
function week() {
  const mon = addDays(today, -((weekday(today) + 6) % 7)), p = planOf();
  return `<ol class="week" aria-label="Энэ долоо хоног">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(mon, i), k = p.days[weekday(d)], did = s.sets.some(x => x.date === d); return `<li class="${did ? 'did' : ''} ${k ? '' : 'off'}" ${d === today ? 'aria-current="date"' : ''}><small>${WD[weekday(d)].slice(0, 2)}</small><i>${did ? icon('<path d="m7 12.500 3.500 3.500L17 8.500"/>') : ''}</i><span>${k ? SESSIONS[k] : 'Амар'}</span></li>`; }).join('')}</ol>`;
}
const tile = (c, v, name) => `<p class="tile ${c}"><b class="num">${v}</b><small>${name}</small></p>`;
const aim = (t, ex) => t ? `${n2(t.kg)} ${unit(ex).replace('кг', `кг × ${t.reps}`)}` : 'Жингээ сонгоно';
const SLEEP = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5];
function checkin() {
  const d = s.days[today] || {}; if (Number.isFinite(d.kg) && Number.isFinite(d.sleep)) return '';
  const last = pts('kg', 400).filter(p => p[0] < dayNum(today)).at(-1)?.[1];
  const kgPart = Number.isFinite(d.kg) ? '' : form('kg', `<div class="weigh"><label class="field"><span>Жин, кг</span><input name="kg" value="${esc(val('kg', 'kg', last ? n2(last) : ''))}" inputmode="decimal" autocomplete="off"></label>${steps('kg', 0.1, 'Жин')}<button class="btn">Хадгалах</button></div>`);
  const sleepPart = Number.isFinite(d.sleep) ? '' : `<fieldset class="sleep"><legend>Хэдэн цаг унтсан бэ?</legend><div>${SLEEP.map(h => btn('sleep', h === 5 ? '≤5' : h === 9.5 ? '9+' : h, { cls: 'chip', v: h, label: `${h} цаг` })).join('')}</div></fieldset>`;
  return `<section><h2 class="head">Өглөөний хэмжилт${btn('open', 'Бүх хэмжилт', { cls: 'link', v: 'day' })}</h2>${kgPart}${sleepPart}</section>`;
}
const missing = f => f.area === 'data' || f.area === 'volume' && !s.sets.some(x => x.date > addDays(today, -28)); // no fault of the lifter: shown as progress, not as a warning
function worst() {
  const plan = review().items.find(x => x.level === 'bad'); if (plan) return `<section><h2 class="head">Эхлээд үүнийг зас</h2>${change(plan, review().items.findIndex(x => x.title === plan.title))}</section>`; // one thing at a time, and the one a tap can fix comes first
  const f = a.findings.filter(x => !missing(x)).sort((x, y) => (y.level === 'bad') - (x.level === 'bad')).find(x => x.level === 'bad' || x.level === 'warn');
  return f ? `<section><h2 class="head">Эхлээд үүнийг зас</h2>${change(f)}</section>` : '';
}
function learning() { // how far the data is from numbers that are really the lifter's own
  if (a.empty || a.enough.weight && a.enough.intake) return '';
  const { kg, food } = a.have, link = S.syncStatus().state !== 'off' && !S.healthAt();
  const line = (c, name, n, need, ok, sub) => `<div class="need ${c}"><p><b>${name}</b><span>${ok ? 'Болсон' : `${Math.min(n, need)}/${need} өдөр`}</span></p>${bar(ok ? 1 : Math.min(n, need) / need, `${name} ${n}/${need} өдөр`)}<small>${sub}</small></div>`;
  return `<section><h2 class="head">Чамайг таньж байна</h2><p class="dim">Энэ хоёр дүүртэл илчлэг, хугацааны тоо томьёоны таамаг байна.</p>
  ${line('blue', 'Жин', kg, 8, a.enough.weight, kg >= 8 && !a.enough.weight ? 'Хоёр долоо хоног дүүртэл үргэлжлүүл.' : 'Өглөө 00 орсны дараа, юм идэхээс өмнө.')}${line('amber', 'Хоол', food, 10, a.enough.intake, 'Cronometer дээр бүтэн бичсэн өдрүүд.')}
  ${link ? btn('open', 'Apple Health холбох', { v: 'phone' }) : ''}</section>`;
}

const review = () => E.reviewPlan(planOf(), s.exercises);
const change = (f, n) => finding(f, f.change ? btn('fixplan', f.change.label, { v: String(n ?? f.area) }) : '');
function planPanel() {
  const r = review(); if (!r.items.length) return '';
  const order = { bad: 0, warn: 1, info: 2, good: 3 }, items = r.items.map((f, n) => [f, n]).sort((x, y) => order[x[0].level] - order[y[0].level]), todo = items.filter(([f]) => f.level !== 'good');
  return `<section><h2 class="head">Хөтөлбөрийн шинжилгээ</h2>${items.filter(([f]) => f.level === 'good').map(([f, n]) => change(f, n)).join('')}${todo.map(([f, n]) => change(f, n)).join('')}
  <details class="more"><summary>Булчин бүрийн төлөвлөсөн сет</summary><ul class="muscles">${Object.keys(MUSCLES).map(m => `<li><i class="sw t3 ${GROUP[m] || ''}"></i>${MUSCLES[m]}<b>${fmt(r.weekly[m], 1).replace('.0', '')} сет</b></li>`).join('')}</ul><p class="dim">Долоо хоногт. Туслах булчинд хагас сет тооцсон. ${r.days.map(d => `${SESSIONS[d.session]} ${d.minutes} мин`).join(', ')} орчим.</p></details></section>`;
}

const card = (k, c, name, v, unit, pic) => `<button type="button" class="card ${c}" data-a="open" data-v="trend|${k}"><b>${name}</b>${pic || '<span class="none">График 2 дахь өдрөөс</span>'}<span class="v"><b class="num">${v}</b> ${unit}</span></button>`;
function cards(comp) {
  const avg = (k, n) => { const v = lastDays(k).filter(p => p[1] !== null).map(p => p[1]); return v.length ? fmt(E.mean(v), n) : '–'; }, w = pts('waist', 120), day = (k, met) => spark(lastDays(k, 14), { bars: true, met });
  const all = [['kcal', 'Илчлэг', 'amber', avg('kcal'), `/ ${fmt(tens(a.targetKcal))}`, () => day('kcal', v => v >= a.targetKcal * 0.95)], ['macro', 'Уураг', 'red', avg('protein'), `/ ${fmt(a.macro.protein)} г`, () => day('protein', v => v >= a.macro.protein * 0.9)],
    ['sleep', 'Нойр', 'violet', avg('sleep', 1), 'цаг', () => day('sleep', v => v >= 7)], ['fat', 'Өөхгүй жин', 'green', a.fatFrom === 'guess' ? '–' : fmt(a.leanKg, 1), 'кг', () => spark(smooth(comp.map(c => [c[0], c[1] * (1 - c[2] / 100)])))],
    ['steps', 'Алхам', 'blue', avg('steps'), '', () => day('steps', v => v >= 5000)], ['waist', 'Бүсэлхий', 'amber', w.length ? fmt(w.at(-1)[1], 1) : '–', 'см', () => spark(w)]];
  const have = all.filter(c => c[3] !== '–'), none = all.filter(c => c[3] === '–').map(c => c[1]), tape = Object.keys(E.GIRTH).some(g => a.size[g]);
  return `${have.length || tape ? '<div class="cards">' : ''}${have.map(([k, n, c, v, u, pic]) => card(k, c, n, v, u, pic())).join('')}${tape ? `<button type="button" class="card wide green" data-a="open" data-v="trend|size"><b>Булчингийн тойрог</b><span class="trio">${Object.entries(E.GIRTH).map(([g, [n]]) => { const x = a.size[g]; return `<span><b class="num">${x ? fmt(x.now, 1) : '–'}</b><small>${n}${x && x.change !== null ? ` ${fmt(x.change, 1, true)}` : ', см'}</small></span>`; }).join('')}</span></button>` : ''}${have.length || tape ? '</div>' : ''}
  ${none.length || !tape ? `<section class="list">${none.length ? row('open', 'day', 'Дата ороогүй байгаа', none.join(', ')) : ''}${tape ? '' : row('open', 'size', 'Булчингийн тойрог', 'Сард нэг хэмжвэл булчин нэмж буйг шалгана')}</section>` : ''}`;
}
const compOf = () => Object.keys(s.days).filter(d => d > addDays(today, -120) && d <= today && s.days[d].kg && s.days[d].fat).sort().map(d => [dayNum(d), s.days[d].kg, s.days[d].fat]);
const TREND = { kcal: 'Илчлэг', macro: 'Уураг, нүүрс ус', fat: 'Өөх, өөхгүй жин', waist: 'Бүсэлхий', size: 'Булчингийн тойрог', sleep: 'Нойр', steps: 'Алхам' };
const tapeDue = () => { const last = Object.keys(E.GIRTH).flatMap(k => pts(k, 400).map(p => p[0])); return !last.length || dayNum(today) - Math.max(...last) >= 28; };
const past = (key, n) => pts(key, n).filter(p => p[0] < dayNum(today)); // today is not over yet
const trends = {
  kcal: () => `<div class="trio"><p><b class="num">${tens(a.targetKcal)}</b><small>идэх зорилт</small></p><p><b class="num">${a.kcal ? tens(a.kcal) : '–'}</b><small>идсэн дундаж</small></p><p><b class="num">${tens(a.tdee)}</b><small>зарцуулалт ±${tens(a.tdeeSe)}</small></p></div>
    ${past('kcal', 30).length < 2 ? '' : chart('kcal', [{ name: 'Идсэн', kind: 'bars', met: v => v >= a.targetKcal * 0.95, pts: past('kcal', 30) }], { ref: ['Зорилт', a.targetKcal], digits: 0, u: ' ккал', c: 'amber' })}<p class="dim">${a.measured ? 'Зарцуулалтыг чиний жин, хоолноос тооцов.' : 'Дата хүрэлцэхгүй тул зарцуулалт одоогоор томьёоны таамаг.'}${a.skippedDays ? ` Дутуу бүртгэсэн ${a.skippedDays} өдрийг тооцоогүй.` : ''}${a.water ? ` Хоолоо ${a.water > 0 ? 'нэмсэн' : 'хассан'}аас болсон ${fmt(Math.abs(a.water), 1)} кг орчим усыг жингийн өөрчлөлтөөс хассан.` : ''}</p>${proofPanel()}`,
  macro: () => `${food()}<h3 class="head">14 хоногийн дундаж</h3><div class="macro-rows">${MACROS.map(([k, n, c]) => `<div class="${c}"><p><b>${n}</b><span>${a[k] ? `<b class="num">${fmt(a[k])}</b> ` : ''}/ ${fmt(a.macro[k])} г</span></p>${bar((a[k] || 0) / a.macro[k], `${n}, дундаж ${fmt(a[k] || 0)} г`)}</div>`).join('')}</div>
    <p class="dim">Уураг ${n2(MAC().p)} г/lb, өөх тос ${n2(MAC().f)} г/lb, үлдсэн нь нүүрс ус.</p>${btn('open', 'Хуваарь өөрчлөх', { cls: 'link', v: 'goal' })}${past('carbs', 30).length > 1 ? chart('carbs', [{ name: 'Нүүрс ус', kind: 'bars', met: v => v >= a.macro.carbs * 0.9, pts: past('carbs', 30) }], { ref: ['Зорилт', a.macro.carbs], digits: 0, u: ' г', c: 'amber' }) : ''}${past('protein', 30).length > 1 ? chart('prot', [{ name: 'Уураг', kind: 'bars', met: v => v >= a.macro.protein * 0.9, pts: past('protein', 30) }], { ref: ['Зорилт', a.macro.protein], digits: 0, u: ' г', c: 'red' }) : ''}`,
  steps: () => past('steps', 30).length > 1 ? chart('steps', [{ name: 'Алхам', kind: 'bars', met: v => v >= 5000, pts: past('steps', 30) }], { digits: 0, c: 'blue' }) : '<p class="dim">Алхам Apple Health-ээс өөрөө орно.</p>',
  fat: comp => `${a.fatFrom === 'guess' ? '' : `<div class="duo"><p><b class="num">${fmt(a.leanKg, 1)}</b><small>кг өөхгүй жин</small></p><p><b class="num">${fmt(a.fatKg, 1)}</b><small>кг өөх, ${fmt(a.fatPct)}%</small></p></div>`}
    ${comp.length > 1 ? chart('lean', [{ name: 'Өөхгүй жин', pts: smooth(comp.map(c => [c[0], c[1] * (1 - c[2] / 100)])) }], { u: ' кг', c: 'green' }) + chart('fat', [{ name: 'Өөх', pts: smooth(comp.map(c => [c[0], c[1] * c[2] / 100])) }], { u: ' кг', c: 'amber' }) : ''}
    <p class="dim">${{ scale: `Гэрийн жин өөхийг нарийн хэмжиж чаддаггүй: ±${fmt(a.kg * 0.021, 1)} кг-аас бага өөрчлөлтийг бүү тоо.`, waist: 'Бүсэлхий, өндрөөс чинь тооцсон ойролцоо тоо.', guess: 'Жингийн апп дээрх өөхний хувь, эсвэл бүсэлхийгээ нэг оруулбал энд гарна.' }[a.fatFrom]}</p>`,
  waist: () => { const w = pts('waist', 180); return w.length ? `${w.length > 1 ? chart('waist', [{ name: 'Бүсэлхий', pts: w }], { u: ' см', c: 'amber', head: [fmt(a.waist ?? w.at(-1)[1], 1), `см${a.waistChange != null ? `, 4 долоо хоногт ${fmt(a.waistChange, 1, true)}` : ''}`] }) : `<p class="fact"><b class="num">${fmt(w[0][1], 1)}</b> см</p>`}` : '<p class="dim">Долоо хоногт нэг өглөө хүйсний түвшинд хэмж. Хэвлийн өөх буурч байгааг хамгийн хялбар ингэж мэднэ.</p>'; },
  size: () => { const l = Object.entries(E.GIRTH).map(([k, [n]]) => [k, n, pts(k, 365)]).filter(x => x[2].length); return `${l.map(([k, n, p]) => { const c = a.size[k]?.change ?? null; return p.length > 1 ? chart(k, [{ name: n, pts: p }], { u: ' см', c: 'green', head: [fmt(p.at(-1)[1], 1), `см ${n.toLowerCase()}${c === null ? '' : `, ${a.size[k].span} хоногт ${fmt(c, 1, true)}`}`] }) : `<p class="fact"><b class="num">${fmt(p[0][1], 1)}</b> см ${n.toLowerCase()}</p>`; }).join('')}<p class="dim">${l.length ? `Үүнээс бага өөрчлөлтийг бүү тоо: ${Object.values(E.GIRTH).map(([n, e]) => `${n.toLowerCase()} ${n2(e)}`).join(', ')} см.` : 'Сард нэг хэмжвэл булчин чинь үнэхээр томорч байгааг хүчнээс гадна тойргоор мэднэ.'}</p>`; },
  sleep: () => { const p = pts('sleep', 30); return p.length > 1 ? chart('sleep', [{ name: 'Нойр', kind: 'bars', met: v => v >= 7, pts: p }], { ref: ['Зорилт', 7], u: ' цаг', c: 'violet' }) : '<p class="dim">Хоёр шөнийн нойроо оруулбал график гарна.</p>'; },
};
const MAC = () => s.profile.macro || E.MACRO;

const planRows = (k, date) => (planOf().sessions[k] || []).filter(i => s.exercises[i.ex]).map(i => { const ex = s.exercises[i.ex]; return `<button type="button" class="row" data-a="open" data-v="ex|${esc(i.ex)}"><i class="tag ${hue(ex)}"></i><span><b>${esc(ex.name)}</b><small>${aim(E.nextTarget(s.sets, i.ex, ex, date, s.profile.baseline?.[i.ex]), ex)}</small></span><em>${i.sets} сет</em></button>`; }).join('');

// ---------- calendar: what was done, what is coming, and which days were whole ----------
const MONTHS = n => { const d = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 10); };
const nameOf = l => SESSIONS[E.sessionOf(planOf(), l)] || 'Дасгал';
function calendar(by) {
  const from = MONTHS(month), to = addDays(MONTHS(month + 1), -1), days = Array.from({ length: dayNum(to) - dayNum(from) + 1 }, (_, i) => addDays(from, i)), began = Object.keys(by).sort()[0] || today, p = planOf(), sel = picked || today;
  const cell = d => { const l = by[d], k = p.days[weekday(d)], full = d <= today && goalsOf(d).all, word = l ? nameOf(l) : k && d >= began ? SESSIONS[k] : '', kind = full ? 'whole' : l ? 'did' : k && d >= today ? 'plan' : '';
    return btn('calday', `<i>${+d.slice(8)}</i><small>${word.split(' ')[0]}</small>`, { cls: `cell ${kind}`, v: d, label: `${longDate(d)}, ${word || 'амралт'}${l ? ', хийсэн' : k && d < today && d >= began ? ', хийгээгүй' : ''}${full ? ', 3 зорилт биелсэн' : ''}`, more: `aria-pressed="${d === sel}" ${d === today ? 'aria-current="date"' : ''}` }); };
  const did = days.filter(d => by[d]);
  return `<section class="first"><div class="month">${btn('month', icon(I.back), { cls: 'plain', v: -1, label: 'Өмнөх сар' })}<h2>${from.slice(0, 4)} оны ${+from.slice(5, 7)}-р сар</h2>${btn('month', icon(I.go), { cls: 'plain', v: 1, label: 'Дараагийн сар', more: month > 0 ? 'disabled' : '' })}</div>
  <div class="cal">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span aria-hidden="true">${WD[i].slice(0, 2)}</span>`).join('')}${'<span></span>'.repeat((weekday(from) + 6) % 7)}${days.map(cell).join('')}</div>
  <p class="key cal-key"><span><i class="did"></i>Хийсэн</span><span><i class="whole"></i>3 зорилт биелсэн</span><span><i class="plan"></i>Төлөвлөсөн</span></p>
  ${month > 0 ? '' : `<p class="say"><b>${did.length}</b> дасгал, <b>${did.reduce((n, d) => n + by[d].length, 0)}</b> сет, <b>${days.filter(d => d <= today && goalsOf(d).all).length}</b> бүтэн өдөр.</p>`}</section>${dayPanel(sel, by[sel])}`;
}
function dayPanel(d, l) {
  const k = planOf().days[weekday(d)], m = s.days[d] || {}, facts = [['kg', 'кг', 1], ['kcal', 'ккал', 0], ['protein', 'г уураг', 0], ['sleep', 'цаг нойр', 1]].filter(([f]) => Number.isFinite(m[f])).map(([f, u, n]) => `${fmt(m[f], n)} ${u}`), run = s.cardio.filter(c => c.date === d);
  const step = ex => { if (a.empty || !s.exercises[ex]) return ''; const h = E.strengthHistory(s.sets, ex, s.exercises, a.ctx), i = h.findIndex(p => p[0] === dayNum(d)); if (i < 1) return ''; const x = h[i][1] - h[i - 1][1]; return `<small class="${x > 0.05 ? 'up' : ''}">${Math.abs(x) <= 0.05 ? 'өмнөхтэй адил' : `1RM ${fmt(x, 1, true)} кг`}</small>`; };
  const body = l ? [...new Set(l.map(x => x.ex))].map(ex => `<div class="done-ex"><p><span>${esc(s.exercises[ex]?.name || 'Устгасан дасгал')}</span>${step(ex)}</p>${chips(l.filter(x => x.ex === ex))}</div>`).join('') : k && d >= today ? planRows(k, d) : `<p class="dim">${k ? `${SESSIONS[k]} төлөвлөсөн, бүртгэл алга.` : 'Амрах өдөр.'}</p>`;
  return `<section class="list" data-key="day-${d}"><h2 class="head">${when(d)}<small>${l ? `${nameOf(l)}, ${l.length} сет` : k ? SESSIONS[k] : 'Амралт'}</small></h2>${facts.length ? `<p class="dim">${facts.join(', ')}</p>` : ''}${body}${run.map(c => row('open', `cardio|${c.id}`, cardioText(c), '', burnt(c))).join('')}
  ${d > today ? '' : `${btn('open', `${icon(I.plus)}Энэ өдөрт сет нэмэх`, { cls: 'add', v: `pick|past:${d}` })}${btn('open', `${icon(I.plus)}Жин, хоол, нойр`, { cls: 'add', v: `day|${d}` })}`}</section>`;
}

const views = {
  today() {
    const early = new Date().getHours() < 12, morning = early ? checkin() : '', later = early ? '' : checkin();
    const t = session(), rec = recordsToday(), all = t.setsTotal > 0 && t.setsDone >= t.setsTotal, date = `${WD[weekday(today)]}, ${longDate(today)}`;
    const swap = `<details class="swap"><summary>${t.session ? 'Өөр session хийх' : 'Өнөөдөр дасгал хийх'}</summary><div class="chips">${Object.entries(SESSIONS).filter(([k]) => (planOf().sessions[k] || []).length && k !== t.session && planOf().sessions[k]?.length).map(([k, n]) => btn('move', n, { cls: 'chip', v: k })).join('')}</div></details>`;
    if (!t.session && !t.items.length) {
      const mon = addDays(today, -((weekday(today) + 6) % 7)), need = Object.keys(planOf().days).length, done = new Set(s.sets.filter(x => x.date >= mon && x.date <= today).map(x => x.date)).size;
      const missed = [0, 1, 2, 3, 4, 5].map(i => addDays(mon, i)).filter(d => d < today && planOf().days[weekday(d)] && !s.sets.some(x => x.date === d)), late = s.sets.some(x => x.date < mon) && missed.length && done < Object.keys(planOf().days).filter(k => (+k + 6) % 7 < (weekday(today) + 6) % 7).length ? planOf().days[weekday(missed.at(-1))] : null;
      return `<header class="top"><div class="over"><h1>Амралт</h1><p>${date}</p><p class="count">Долоо хоногт ${done}/${need}</p></div>${wolf(goalsOf(today).all ? 1 : need ? Math.min(1, done / need) : 0, { art: 'calm', blood: goalsOf(today).all, label: `Долоо хоногийн ${need} дасгалаас ${done} хийсэн` })}${gear()}</header>
      ${week()}${goals(t)}${late ? `<section><h2 class="head">${SESSIONS[late]} алгассан байна</h2><p class="dim">Өнөөдөр амрах өдөр тул нөхөж болно.</p>${btn('move', `${SESSIONS[late]} өнөөдөр хийх`, { v: late })}</section>` : ''}${stale()}${morning}${goalPanel()}${weekday(today) < 2 && weekPanel() || worst()}${later}${learning()}${t.next ? `<section class="list"><h2 class="head">${when(t.next.date)} ${SESSIONS[t.next.session]}</h2>${planRows(t.next.session, t.next.date)}</section>` : ''}<section class="list">${!a.empty && tapeDue() ? row('open', 'size', 'Булчингийн тойргоо хэмж', 'Сард нэг удаа, 2 минут') : ''}${cardioRows()}</section>${swap}`;
    }
    const cur = t.current, up = t.upcoming, name = t.session ? SESSIONS[t.session] : 'Дасгал';
    if (cur) return `<header class="bar-top focus">${btn('leave', `${icon(I.back)}${name}`, { cls: 'plain back', label: 'Дасгалын жагсаалт руу буцах' })}<span>${t.setsDone}/${t.setsTotal} сет</span></header>${bar(t.setsTotal ? t.setsDone / t.setsTotal : 0, `${t.setsTotal} сетээс ${t.setsDone} хийсэн`)}${ui.rest && Date.now() - ui.rest < REST * 1000 && t.mine.length ? restScreen(cur) : logger(cur, !t.mine.length && cur === t.items[0])}`;
    return `<header class="top"><div class="over"><h1>${name}</h1><p>${date}</p><p class="count">${t.setsTotal ? `${t.setsDone}/${t.setsTotal} сет` : `${t.mine.length} сет`}</p></div>${wolf(goalsOf(today).all ? 1 : t.setsTotal ? t.setsDone / t.setsTotal : 0, { blood: rec.length > 0 || goalsOf(today).all, label: `${t.setsTotal} сетээс ${t.setsDone} хийсэн${rec.length ? ', шинэ дээд амжилттай' : ''}` })}${gear()}</header>
    ${week()}${goals(t)}${morning}${all ? `<section class="finish"><h2>${name} дууслаа</h2>${rec.length ? `<p>Шинэ дээд амжилт: ${rec.map(id => esc(s.exercises[id].name)).join(', ')}.</p>` : ''}<p class="dim">${t.next ? `Дараагийнх нь ${SESSIONS[t.next.session]}, ${when(t.next.date).toLowerCase()}.` : ''}</p></section>` : ''}
    <section class="list"><h2 class="head">Өнөөдрийн дасгал</h2>${t.items.map(exRow).join('')}
    ${btn('open', `${icon(I.plus)}Өөр дасгал нэмэх`, { cls: 'add', v: 'pick|today' })}${cardioRows()}</section>
    ${up ? `<div class="dock">${restPill()}${btn('pick', `${t.mine.length ? 'Үргэлжлүүлэх' : 'Дасгалаа эхлэх'}`, { cls: 'main', v: up.ex })}</div>` : restPill(true) && `<div class="dock">${restPill(true)}</div>`}
    ${swap}${stale()}${goalPanel()}${weekday(today) < 2 && weekPanel() || worst()}${later}${learning()}`;
  },

  body() {
    if (a.empty) return `<header class="bar-top"><h1>Бие</h1>${gear()}</header><p>Өнөөдрийн жингээ оруулбал эндээс явцаа харна.</p>${checkin()}`;
    const good = a.findings.filter(f => f.level === 'good'), shown = once('week', E.weekReview)?.verdict.block, told = a.findings.filter(f => f.level !== 'good' && !missing(f) && f.title !== shown?.title), t0 = dayNum(today), R = ui.range || 60, kg = pts('kg', R), cut = p => p.slice(0, Math.min(85, R)).filter((_, i) => i % 7 === 0).map((y, i) => [t0 + i * 7, y]), path = a.habit && a.enough.intake ? a.habit.path : a.plan.path;
    const lo = a.habitBand && a.enough.intake && cut(a.habitBand[0]), hi = lo && cut(a.habitBand[1]), band = lo && lo.map((p, i) => [p[0], p[1], hi[i][1]]);
    const comp = compOf();
    return `<header class="bar-top"><h1>Бие</h1>${gear()}</header>
    <section class="first"><p class="hero"><b class="num">${fmt(a.kg, 1)}</b> кг</p>${a.pace === undefined && a.fatFrom === 'guess' ? '' : `<div class="tiles">${tile('blue', a.pace === undefined ? '–' : fmt(a.pace * a.kg / 100, 2, true), 'кг, долоо хоногт')}${a.fatFrom === 'guess' ? '' : tile('green', a.comp ? fmt(a.comp.lean, 1, true) : fmt(a.leanKg, 1), a.comp ? `кг өөхгүй жин, ${a.comp.span} хоногт` : 'кг өөхгүй жин') + tile('amber', a.comp ? fmt(a.comp.fat, 1, true) : fmt(a.fatKg, 1), a.comp ? `кг өөх, ${a.comp.span} хоногт` : `кг өөх, ${fmt(a.fatPct)}%`)}</div>`}
    ${row('open', 'goal', `Зорилт ${n2(s.profile.goalKg)} кг`, MODE.find(m => m[0] === s.profile.mode)[1])}
    <div class="switch" role="group" aria-label="Хугацаа">${[[30, 'Сар'], [60, '2 сар'], [180, '6 сар'], [365, 'Жил']].map(([d, n]) => btn('range', n, { cls: 'seg', v: d, more: `aria-pressed="${R === d}"` })).join('')}</div>
    ${chart('kg', [{ name: 'Жинлэсэн', kind: 'dots', pts: kg }, { name: 'Тэгшилсэн', pts: smooth(kg) }, { name: a.habit && a.enough.intake ? 'Одоогийн хоолоороо' : 'Төлөвлөгөөгөөр', kind: 'dash', pts: cut(path) }], { band, ref: ['Зорилт', s.profile.goalKg], u: ' кг', c: 'blue', tall: true, head: kg.length > 1 && [fmt(smooth(kg).at(-1)[1] - kg.slice(0, 5).reduce((t, p) => t + p[1], 0) / Math.min(5, kg.length), 1, true), `кг, ${kg.at(-1)[0] - kg[0][0]} хоногт`] })}<p>${goalLine()}</p>${band ? '<p class="dim">Бүдэг зурвас нь зарцуулалтын тооцооны алдаа. Жин 80%-ийн магадлалтайгаар энэ дотор явна.</p>' : ''}</section>
    ${weekPanel()}${told.length || good.length ? `<section><h2 class="head">${told.some(f => f.level !== 'info') ? 'Үүнийг зас' : 'Дүгнэлт'}</h2>${told.map(f => change(f)).join('')}${good.length ? `<details class="swap"><summary>Сайн байгаа ${good.length} зүйл</summary>${good.map(f => finding(f)).join('')}</details>` : ''}</section>` : ''}${learning()}
    <section class="bare"><h2 class="head">Явц${btn('open', 'Оруулах', { cls: 'link', v: 'day' })}</h2>${cards(comp)}</section>`;
  },

  power() {
    if (a.empty) return `<header class="bar-top"><h1>Хүч</h1>${gear()}</header><p>Rank биеийн жинтэй харьцуулж гардаг. Эхлээд жингээ оруул.</p>${checkin()}`;
    const r = a.rank, T = r.total, ids = Object.keys(a.lifts).sort((x, y) => a.lifts[y].progress - a.lifts[x].progress);
    const part = (n, x, sub) => x ? `<div class="part"><p><b>${n}</b><span>${x.name}</span></p>${bar(x.progress, `${x.name}, дараагийн түвшний ${fmt(x.progress * 100)}%`)}<small>${sub}</small></div>` : '';
    return `<header class="bar-top"><h1>Хүч</h1>${gear()}</header>
    ${T ? `<section class="rank first">${wolf(T.next ? T.progress : 1, { art: 'alpha', cls: 'large', blood: ids.some(i => a.lifts[i].custom && a.lifts[i].status === 'done') || recordsToday().length > 0, label: `${T.next || T.name} түвшин хүртэл ${fmt(T.progress * 100)}%` })}<div><h2 class="num">${T.name}</h2><p>${T.next ? `${T.next} хүртэл ${fmt(T.progress * 100)}% явлаа` : 'Хамгийн дээд түвшин'}</p></div>${btn('replay', icon('<path d="M9 6.500v11l8.500-5.500z"/>'), { cls: 'plain replay', label: 'Цолны мөчийг үзэх' })}
      <ol class="levels">${E.LEVELS.map((n, i) => `<li ${i === T.index ? 'aria-current="step"' : ''} class="${i < T.index ? 'got' : ''}">${n}</li>`).join('')}</ol></section>
    ` : `<section class="rank first">${wolf(0, { art: 'alpha', cls: 'large' })}<h2 class="num">Rank</h2><p>Эхний дасгалаа бүртгэхэд түвшин чинь гарна.</p></section>`}
    ${clubPanel()}
    ${figPanel()}
    <section class="list"><h2 class="head">Бүх дасгал${btn('open', 'Нэмэх', { cls: 'link', v: 'pick|look' })}</h2>${ids.slice(0, 6).map(liftRow).join('') || '<p class="dim">Бүртгэсэн дасгал алга.</p>'}${ids.length > 6 ? `<details class="more"><summary>Бусад ${ids.length - 6} дасгал</summary>${ids.slice(6).map(liftRow).join('')}</details>` : ''}</section>
    ${T ? `<section><details class="more"><summary>Rank яаж бодогддог вэ?</summary>${part('Хүч', r.strength, 'Bench, squat, deadlift')}${part('Булчин', r.muscle, r.muscle ? r.muscle.pct >= 0.05 ? `Дасгалууд чинь эхэлснээсээ хойш дунджаар ${fmt(r.muscle.pct, 1)}% хүчтэй болсон` : 'Эхлэх цэг тавигдсан. Жин, давталтаа нэмэх тусам өснө.' : '')}${part('Тогтмол байдал', r.steady, r.steady ? `Сүүлийн 8 долоо хоногийн дасгал, хоолны бүртгэл ${fmt(r.steady.pct)}%` : '')}<p class="dim">Түвшний зааг нь энэ аппын өөрийнх, судалгаанаас аваагүй.</p>
    <h3 class="head">Тэмцээний хүмүүстэй харьцуулбал</h3>${Object.entries(r.lifts).map(([id, l]) => `<div class="versus"><p><b>${esc(s.exercises[id].name)}</b><span class="num">${fmt(l.pct)}<small>%</small></span></p><p class="dim">${l.next ? `${l.name}. ${l.next} болоход 1RM ${kg1(l.kgToNext)} кг дутуу.` : l.name}</p></div>`).join('')}<p class="dim">Допингийн шалгалттай тэмцээнд орсон ${s.profile.sex === 'f' ? 'эмэгтэйчүүдийн' : 'эрэгтэйчүүдийн'} хэдэн хувийг давж байгаа, биеийн жинг тооцсон. Тэд энгийн хүнээс хамаагүй хүчтэй. <a href="${SOURCES.norms[2]}" target="_blank" rel="noopener">OpenPowerlifting</a></p></details></section>` : ''}`;
  },

  coach() {
    const ready = C.hasKey() || S.syncStatus().state !== 'off', left = Object.keys(QUICK).filter(q => !chat.some(m => m.text === q)), live = busy && chat.at(-1)?.role === 'model';
    if (a.empty) return `<header class="bar-top"><h1>Зөвлөгч</h1>${gear()}</header><p>Жингээ нэг оруулбал зөвлөгч ажиллана.</p>${checkin()}`;
    return `<header class="bar-top"><h1>Зөвлөгч</h1>${gear()}</header>
    ${chat.length ? `<div class="chat" aria-live="polite">${chat.map(m => m.html ? `<div class="model">${m.html}</div>` : `<p class="${m.role}">${esc(m.text)}</p>${m.unproven?.length ? `<p class="dim">AI өөрөө бодсон, аппын тооцоонд байхгүй тоо: ${esc(m.unproven.join(', '))}.</p>` : ''}`).join('')}${busy && !live ? '<p class="model wait">Бодож байна…</p>' : ''}</div>` : `<section class="first">${QUICK['Юу намайг саатуулж байна?']()}</section>`}
    <section class="asks" ${left.length ? '' : 'hidden'}><h2 class="head">${chat.length ? 'Бас асуух' : 'Шууд хариулна'}</h2><div class="chips">${left.filter(q => chat.length || q !== 'Юу намайг саатуулж байна?').map(q => btn('ask', q, { cls: 'chip', v: q, more: busy ? 'disabled' : '' })).join('')}</div></section>
    ${ready ? '' : `<section><h2 class="head">Чөлөөтэй асуух</h2>${account('Өөрийнхөө үгээр асуухад AI хариулна. ')}</section>`}
    ${ready ? `<div class="dock">${form('ask', `<div class="glass composer"><textarea name="q" rows="1" placeholder="Асуултаа бич" aria-label="Асуулт">${esc(val('ask', 'q', ''))}</textarea><button class="round send" aria-label="Асуух" ${busy ? 'disabled' : ''}>${icon(I.send)}</button></div>`)}</div>` : ''}
    ${chat.length ? btn('newchat', 'Шинэ яриа') : row('open', 'gemini', 'AI загвар', C.hasKey() ? 'Gemini, чиний Google эрхээр' : 'Cloudflare. Gemini холбож болно').replace('class="row', 'class="row solo')}
    <section><details class="more"><summary>Тооцооны ${Object.keys(SOURCES).length} эх сурвалж</summary>${Object.values(SOURCES).map(([n, t, u]) => `<article class="source"><h3><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></h3><p>${esc(t)}</p></article>`).join('')}</details></section>`;
  },

  book() {
    const head = `<header class="bar-top"><h1>Календарь</h1>${gear()}</header><div class="switch" role="group" aria-label="Календарийн хэсэг">${[['log', 'Өдрүүд'], ['plan', 'Хөтөлбөр засах']].map(([k, n]) => btn('seg', n, { cls: 'seg', v: k, more: `aria-pressed="${seg === k}"` })).join('')}</div>`;
    if (seg === 'plan') {
      const p = planOf();
      return `${head}${planPanel().replace('<section>', '<section class="first">')}<section><h2 class="head">Долоо хоног</h2>${form('week', [1, 2, 3, 4, 5, 6, 0].map(d => `<label class="day"><span>${WD[d]}</span><select name="${d}" data-c="week">${[['', 'Амралт'], ...Object.entries(SESSIONS)].map(([k, n]) => `<option value="${k}" ${(p.days[d] || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join(''))}</section>
      <section class="list"><h2 class="head">Дасгалууд</h2>${Object.entries(SESSIONS).filter(([k]) => k !== 'full' || p.sessions.full).map(([k, n]) => { const l = p.sessions[k] || []; return row('open', `session|${k}`, n, l.map(i => esc(s.exercises[i.ex]?.name)).filter(x => x !== '').join(', ') || 'Дасгал алга', `${l.reduce((x, i) => x + i.sets, 0)} сет`); }).join('')}</section>
      <section class="list"><h2 class="head">Өөрийн дасгал${btn('open', 'Нэмэх', { cls: 'link', v: 'custom' })}</h2>${Object.entries(s.exercises).filter(([id]) => id.startsWith('c-')).map(([id, e]) => row('open', `custom|${id}`, esc(e.name), e.direct.map(m => MUSCLES[m]).join(', '))).join('') || '<p class="dim">Жагсаалтад байхгүй дасгалаа энд нэмнэ.</p>'}</section>`;
    }
    const by = {}; for (const x of s.sets) (by[x.date] ||= []).push(x);
    return `${head}${calendar(by)}`;
  },
};

// From today's strength to the goal, as working sets
function roadList(id, l) {
  const goal = l.club.status === 'open' ? 100 : l.goal, m = a.strength?.[id], r = E.road(l, goal, s.exercises[id], a.ctx, m && m.slope > m.slopeSe ? m.slope : 0); if (!r.length) return '';
  return `<h3 class="head">${n2(goal)} кг хүртэлх зам</h3><ol class="road">${r.map((x, i) => `<li class="${i === r.length - 1 ? 'end' : ''}"><b>${n2(x.kg)} × ${x.reps}</b><span>1RM ${fmt(x.one)}${x.weeks === null || x.weeks > 52 ? '' : `, ${Math.max(1, Math.round(x.weeks))} долоо хоногт`}</span></li>`).join('')}</ol><p class="dim">Сүүлийн сетийг хийж чадвал ${n2(goal)} кг-ыг нэг удаа өргөх хүчтэй болсон гэсэн үг.${m && m.slope > m.slopeSe ? ' Хугацаа одоогийн ахицаар, цаашдаа удааширна.' : ' Ахиц чинь хэмжигдмэгц хугацаа нь гарна.'}</p>`;
}
const liftRow = id => { const l = a.lifts[id]; return `<button type="button" class="row lift-row ${hue(s.exercises[id])}" data-a="open" data-v="ex|${esc(id)}" data-key="l-${esc(id)}"><span><b>${esc(s.exercises[id].name)}</b>${bar(l.progress, `Зорилтын ${fmt(l.progress * 100)}%`)}</span><em>${kg1(l.now)}<small>/ ${n2(l.goal)} кг</small></em>${icon(I.go)}</button>`; };
// Four columns that rise to the 100 kg line; the notch is the heaviest weight really lifted
const SHORT = { bench: 'Bench', squat: 'Squat', deadlift: 'Deadlift', ohp: 'OHP' };
function club(id) {
  const l = a.lifts[id], H = 150, st = l?.club.status, done = st === 'done', f = done ? 1 : l ? Math.min(1, l.now / 100) : 0;
  const word = !l ? 'Оруулах' : done ? 'Орсон' : st === 'ready' ? 'Бэлэн' : `${kg1(l.club.left)} дутуу`;
  return `<button type="button" class="tower ${st || 'none'} ${hue(s.exercises[id])}" data-a="open" data-v="ex|${id}" data-key="club-${id}" aria-label="${esc(s.exercises[id].name)}: ${l ? `1RM ${kg1(l.now)} кг, өргөсөн ${n2(l.done)} кг, ${word}` : 'жингээ оруулах'}"><svg viewBox="0 0 76 ${H}" aria-hidden="true">${tube(`t-${id}`, 76, H, f * H)}${l && l.done < 100 && l.done > 0 ? `<path class="notch" d="M0 ${fmt(H - l.done / 100 * H, 1)}H76"/>` : ''}<text x="38" y="${H - 16}" text-anchor="middle">${l ? fmt(done ? l.done : l.now) : '+'}</text></svg><b>${SHORT[id] || esc(s.exercises[id].name)}</b><small>${word}</small></button>`;
}
function clubPanel() {
  const ids = Object.keys(s.exercises).filter(i => s.exercises[i].club), next = ids.filter(i => a.lifts[i]?.club.eta && a.lifts[i].club.status !== 'done').sort((x, y) => a.lifts[x].club.left - a.lifts[y].club.left)[0], ready = ids.find(i => a.lifts[i]?.club.status === 'ready');
  return `<section><h2 class="head">100 кг-ийн клуб<small>дээд ирмэг нь 100 кг</small></h2><div class="towers">${ids.map(club).join('')}</div>
  <p class="say">${ready ? `<b>${esc(s.exercises[ready].name)}</b>: 1RM чинь хүрчихсэн. 100 кг-ыг нэг удаа өргөж үз.` : next ? `<b>${esc(s.exercises[next].name)}</b>: ${etaText(a.lifts[next].club.eta)}` : 'Өсөлт хэмжигдмэгц 100 кг хүрэх хугацаа гарна.'}</p></section>`;
}

// ---------- body drawing: right half of each side, mirrored ----------
const FIG = [
  [['', 'M0 4C7 4 10 9 9.500 16 9 23 5 29 0 29zM0 27H5.500L6.500 34H0z'], ['traps', 'M6.300 32C8 36 14 38.500 20 40.500L7 41.500z'], ['chest', 'M.8 43.500C7 41 14 41 19 43.500 21.500 48 21 54 18 58.500 13 62.500 5 62 .8 59.500z'], ['fdelt', 'M20 41.500C24.500 41.500 28 44 28.500 49.500 28 54.500 26 58 22.500 60 22.800 53 22 47 20 41.500z'], ['sdelt', 'M26.500 42.300C32.500 44 35.500 50 34.500 58.500 33 61 30.500 62.500 28.500 62.500 30.500 55 30 47.500 26.500 42.300z'],
    ['biceps', 'M27 60.500C31 62.500 34 67 34.500 74 34.500 80 33 84 30.500 86.500 27 83 24.500 77 24.300 69 24.500 65 25.500 62 27 60.500z'], ['forearms', 'M31.500 87C36 84 39 89 40 97 40.500 105 40 112 39 118L35.500 118.500C33 110 30.500 98 31.500 87z'], ['', 'M35.500 119.800 39.200 119.300C42 123 42 130 39 134.500 36 133 34.500 126 35.500 119.800z'],
    ['abs', 'M.8 62.500C5 64 8 64 10.500 64L10.800 71H.8zM.8 72.500H10.800L10.600 80H.8zM.8 81.500H10.600L10.200 90H.8zM.8 91.500H10.200C9 101 5 108 .8 111z'], ['abs', 'M12 64C15 63.500 17.500 61.500 19.300 59.500 20 68 18.500 76 17.500 82 17 89 18 94 19 98L11.800 101C12.500 88 12.500 76 12 64z'],
    ['quads', 'M11 103.500 19.500 100C23.500 110 24.500 124 22.500 138 21.500 146 20 152 18.500 156 14.500 158.500 11.500 157 10 153.500 9.500 138 7.500 120 11 103.500z'], ['adductors', 'M1.200 112.500C5 110 7.500 107.500 9.600 104.500 7 118 8 130 8.500 142 4.500 134 1.800 124 1.200 112.500z'], ['', 'M10.500 157.500C13 159.500 16 159.500 18 158 18.500 162 18 165 17 167H11C10 164 10 160 10.500 157.500z'],
    ['calves', 'M17.800 167C20.800 174 21 183 18.500 192 17.500 196 16.800 199 16.500 202L14 202C15.500 190 15 178 13.500 168.500z'], ['', 'M10.800 168.500 12.300 168.500C13.800 178 14 191 12.700 202L11.500 202C9.500 191 8.800 178 10.800 168.500zM11.300 203.500H16.800C19 207 21 210 20.500 212.500H11.500C10.500 209.500 10.800 206 11.300 203.500z']],
  [['', 'M0 4C7 4 10 9 9.500 16 9 22 7 27 5.500 28.500H0z'], ['traps', 'M.8 30H5.800C6.500 35 12 38.500 19 40.500 14 47 9 56 .8 76z'], ['rdelt', 'M20.500 41.300C28 41 33.500 45 34.500 54 30 56 25 52.500 19 45.500z'], ['back', 'M18 47C21 50 24 53 26 55 25 66 21 80 15.500 92L.8 96V79C9 62 13 52 18 47z'],
    ['triceps', 'M27.500 57C30 57.500 33 57 34.500 56 36 65 36.500 76 33.500 86L29.500 86C26 79 25.500 67 27.500 57z'], ['forearms', 'M30 87.500H34C38 91 40 100 40 118L35.800 118.500C32.500 110 29.500 98 30 87.500z'], ['', 'M35.500 119.800 39.800 119.300C42 123 42 130 39 134.500 36 133 34.500 126 35.500 119.800z'],
    ['glutes', 'M.8 97.500 15.500 94C20 99 22.500 107 21.500 115 17 121.500 7 122.500 .8 118z'], ['hams', 'M4 122C11 123.500 18 121.500 22 117.500 24 130 22.500 144 19 157 17 154 15 153 13.500 153 12 153 11 154.500 10 156.500 8.500 145 5.500 133 4 122z'], ['adductors', 'M1 120.500 2.700 121.500C4 130 6 138 7.500 147 3.500 139 1.500 130 1 120.500z'],
    ['calves', 'M13.800 155C18.500 157 21.500 167 20 178 19 185 17.500 190 16.500 195H12C9 185 8 170 10.800 160 11.500 157.500 12.500 155.500 13.800 155z'], ['', 'M12 196.500H16.500L17 206C18 209 18 211 17.500 212.500H11C10.500 210 11 208 11.500 206z']],
];
const GROUP = { chest: 'red', back: 'blue', traps: 'blue', fdelt: 'amber', sdelt: 'amber', rdelt: 'amber', biceps: 'green', triceps: 'green', forearms: 'green', quads: 'violet', hams: 'violet', glutes: 'violet', adductors: 'violet', calves: 'violet' }; // abs stay silver
const hue = ex => GROUP[ex?.direct[0]] || '';
const tone = m => !a.weekly ? -1 : [0.5, 4, 10, 20].filter(x => a.weekly[m] >= x).length - 1;
const figPanel = () => `<section><h2 class="head">Булчин</h2><div class="switch" role="group" aria-label="Зургийн өнгө">${[['rank', 'Цол'], ['sets', '7 хоногийн сет']].map(([k, n]) => btn('shade', n, { cls: 'seg', v: k, more: `aria-pressed="${shade === k}"` })).join('')}</div>${figure()}</section>`;
function figure() {
  const rank = shade === 'rank', R = a.rank?.muscles || {}, names = rank ? E.LEVELS : ['4-өөс доош', '4–10', '10–20', '20-оос дээш'];
  // by rank: the colour is the rank's own (the one it burns in when reached), stronger the nearer the next rank is. By sets: the colour of the muscle group, darker or lighter
  const look = m => !m ? 'class="skin"' : !rank ? `class="t${tone(m)} ${GROUP[m] || ''}"` : !R[m] ? 'class="t-1"' : `class="lv r${R[m].index}" fill-opacity="${fmt(0.55 + 0.45 * R[m].progress, 2)}"`;
  const side = (f, x, label) => { const half = f.map(([m, d]) => `<path d="${d}" ${look(m)}/>`).join(''); return `<g transform="translate(${x} 0)">${half}<g transform="scale(-1 1)">${half}</g></g><text x="${x}" y="226" text-anchor="middle">${label}</text>`; };
  const all = Object.keys(MUSCLES), ranked = all.filter(m => R[m]).sort((x, y) => R[y].score - R[x].score || R[y].pct - R[x].pct), none = all.filter(m => !R[m]);
  return `<svg class="figure" viewBox="0 0 200 230" role="img" aria-label="Биеийн урд, ар тал. Утгыг доорх жагсаалтаас уншина.">${side(FIG[0], 50, 'Урд')}${side(FIG[1], 150, 'Ар')}</svg>
  <p class="key">${names.map((n, i) => `<span><i class="sw ${rank ? `lv r${i}` : `t${i}`}"></i>${n}</span>`).join('')}</p>
  ${rank ? `<ul class="ranks">${ranked.map(m => { const r = R[m]; return `<li class="r${r.index}"><p><b>${MUSCLES[m]}</b><span>${r.name}</span></p>${bar(r.next ? r.progress : 1, `${MUSCLES[m]}: ${r.name}`)}<small>${fmt(r.pct, 1, true)}%${r.toNext ? `, ${r.next} хүртэл ${fmt(r.toNext, 1)}%` : ''}</small></li>`; }).join('')}</ul>
  <p class="dim">Тухайн булчингийн дасгалууд эхэлснээс хойш хэдэн хувь хүчтэй болсноор цол нь ахина: 5% Бар, 15% Чөтгөр, 30% Луу, 50% Бурхан.${none.length ? ` ${none.map(m => MUSCLES[m]).join(', ')}: шууд ажиллуулдаг дасгал бүртгээгүй.` : ''}</p>`
  : `<details class="more"><summary>Булчин бүрээр харах</summary><ul class="muscles">${all.map(m => `<li><i class="sw t${tone(m)} ${GROUP[m] || ''}"></i>${MUSCLES[m]}<b>${fmt(a.weekly?.[m] ?? 0, 1)} сет</b></li>`).join('')}</ul></details>
  <p class="dim">Сүүлийн 4 долоо хоногийн дундаж. Туслах булчинд хагас сет тооцсон. 4–10 сет хамгийн үр ашигтай. <a href="${SOURCES.volume[2]}" target="_blank" rel="noopener">Pelland et al.</a></p>`}`;
}

// ---------- sheets ----------
const title = t => `<header class="sheet-top">${btn('back', icon(stack.length > 1 ? I.back : I.close), { cls: 'plain', label: stack.length > 1 ? 'Буцах' : 'Хаах' })}<h2>${t}</h2></header>`;
const save = (t = 'Хадгалах') => `<button class="main">${t}</button>`;
const serverForm = () => form('server', `${field('server', 'url', 'Серверийн хаяг', '', 'type="url" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://garou.….workers.dev"')}${field('server', 'token', 'Token', '', 'type="password" autocapitalize="off" spellcheck="false"')}<button class="main" ${busy ? 'disabled' : ''}>Холбох</button>`);
const muscleOptions = Object.entries(MUSCLES);

// what an account is for, said once, wherever it is first needed
const account = (why = '') => `<p>${why}Apple Health-ийн дата өөрөө орох, утсаа сольсон ч юу ч алдахгүй байхад бүртгэл хэрэгтэй. Имэйл, нууц үг байхгүй, зөвхөн Face ID.</p><div class="btns">${btn('signup', busy ? 'Түр хүлээ…' : 'Face ID-аар бүртгүүлэх', { cls: 'main', more: busy ? 'disabled' : '' })}${btn('signin', 'Бүртгэлтэй, нэвтрэх', { more: busy ? 'disabled' : '' })}</div>
  <details class="more"><summary>Миний датаг хэн харах вэ?</summary><p>Жин, хоол, дасгалын дата чинь Cloudflare дээрх серверт хадгалагдана. Нэр, имэйл асуухгүй. Серверийг ажиллуулдаг хүн техникийн хувьд харах боломжтой ч хэнд ч зарахгүй, дамжуулахгүй. Зөвлөгчөөс чөлөөт асуулт асуухад тэр үеийн дата AI загвар руу очно. Тохиргооноос хүссэн үедээ бүгдийг нь устгана.</p></details>`;
const sheets = {
  trend: k => `${title(TREND[k])}<div class="full">${trends[k](compOf())}</div>${btn('open', k === 'size' ? 'Хэмжих' : 'Гараар оруулах', { cls: 'link', v: k === 'size' ? 'size' : 'day' })}`,
  ex(id) {
    const ex = s.exercises[id], l = a.lifts?.[id], days = {}; if (!ex) return title('Дасгал олдсонгүй');
    for (const x of s.sets) if (x.ex === id) (days[x.date] ||= []).push(x);
    const h = a.empty ? [] : E.strengthHistory(s.sets, id, s.exercises, a.ctx), dates = Object.keys(days).sort().reverse(), u = unit(ex);
    return `${title(esc(ex.name))}${l ? `<div class="trio"><p><b class="num">${kg1(l.now)}</b><small>1RM тооцоо</small></p><p><b class="num">${n2(l.done)}</b><small>өргөсөн дээд жин</small></p><p><b class="num">${n2(l.goal)}</b><small>зорилт</small></p></div>${bar(l.progress, `Зорилтын ${fmt(l.progress * 100)}%`, l.done < l.goal && l.done / l.goal)}
    <p>${l.status === 'done' ? 'Зорилтдоо хүрсэн. Шинийг тавь.' : l.status === 'ready' ? `1RM чинь хүрчихсэн. ${n2(l.goal)} кг-ыг нэг удаа өргөж батал.` : etaText(l.eta)}</p>
    <p><b>Сет бүрд:</b> ${effortText({ ex: id, sets: 2 })}. ${ex.free ? 'Чөлөөт жинтэй хүнд дасгал тул failure хүртэл явахгүй.' : 'Failure хүрэхэд аюул багатай дасгал.'}</p>
    ${ex.club ? roadList(id, l) : ''}${form(`goal:${id}`, `<div class="weigh">${field(`goal:${id}`, 'kg', 'Зорилт, кг', n2(l.goal))}${steps('kg', 2.5, 'Зорилт')}<button class="btn">Хадгалах</button></div>`)}${l.custom ? btn('goaloff', 'Зорилтыг апп өөрөө сонгоно', { cls: 'link', v: id }) : '<p class="dim">Апп сонгосон зорилт. Хэдийд ч өөрчилж болно.</p>'}${ex.load === 'total' ? '' : `<p class="dim">Энд бүх жин ${ex.load === 'side' ? 'нэг талынх' : 'нэг гарынх'}.</p>`}
    ${h.length > 1 ? chart(`ex-${id}`, [{ name: 'Тооцоолсон 1RM', pts: h }], { ref: ['Зорилт', l.goal], digits: 1, u: ' кг', c: hue(ex) }) : ''}` : ''}
    ${dates.length ? `<h3 class="head">Түүх</h3>${dates.slice(0, 20).map(d => `<div class="done-ex"><p>${when(d)}</p>${chips(days[d])}</div>`).join('')}` : `<details class="more" ${l ? '' : 'open'}><summary>Одоогийн дээд сетээ ${l ? 'засах' : 'оруулах'}</summary>${form(`base:${id}`, `<div class="two">${field(`base:${id}`, 'kg', `Жин, ${u}`, s.profile.baseline?.[id]?.kg)}${field(`base:${id}`, 'reps', 'Давталт', s.profile.baseline?.[id]?.reps, 'inputmode="numeric"')}</div><p class="dim">Failure хүртэл хийсэн хамгийн сайн сетээ бич. Анхны зорилт үүнээс гарна.</p>${save()}`)}</details>`}`;
  },
  set(id) {
    const [, ex0, d0] = id.split(':'), x = s.sets.find(v => v.id === id) || { ex: ex0, date: d0, kg: '', reps: '', rir: 0 }, ex = s.exercises[x.ex], k = `set:${id}`;
    return `${title(esc(ex?.name || 'Сет'))}${form(k, `<div class="two">${field(k, 'kg', `Жин, ${ex ? unit(ex) : 'кг'}`, x.kg === '' ? '' : n2(x.kg))}${field(k, 'reps', 'Давталт', x.reps, 'inputmode="numeric"')}</div>${choice(k, 'rir', 'Үлдээсэн давталт (RIR)', x.rir, [0, 1, 2, 3, 4].map(r => [r, r]))}${field(k, 'date', 'Огноо', x.date, `type="date" max="${today}"`)}${save()}`)}${x.id ? btn('delset', 'Сетийг устгах', { cls: 'danger', v: id }) : ''}`;
  },
  cardio(id = '') {
    const old = s.cardio.find(c => c.id === id), k = `cardio:${id}`, type = val(k, 'type', old?.type || s.cardio.at(-1)?.type || 'treadmill'), like = old?.type === type ? old : s.cardio.findLast(c => c.type === type) || (type === 'stairs' ? { min: 15, speed: 60 } : { min: 20, speed: 5.5, incline: 5 }), g = n => E.number(String(val(k, `${type}-${n}`, like[n] ?? 0)));
    const c = { type, min: g('min'), speed: g('speed'), incline: type === 'stairs' ? 0 : g('incline') }, kcal = !a.empty && c.min > 0 && c.speed > 0 ? tens(E.cardioKcal(c, a.kg)) : 0, f = (n, l) => field(k, `${type}-${n}`, l, n2(like[n] ?? 0));
    return `${title(old ? 'Кардио засах' : 'Кардио')}${form(k, `${choice(k, 'type', 'Юун дээр?', type, Object.entries(CARDIO))}<div class="two">${f('min', 'Хугацаа, минут')}${type === 'stairs' ? f('speed', 'Хурд, алхам/мин') : f('speed', 'Хурд, км/ц') + f('incline', 'Налуу, %')}</div>
    <p class="fact"><b class="num">${kcal || '–'}</b> ккал орчим</p><p class="dim">Тайван суухаас нэмж зарцуулсан хэсэг. Бариулаас түшвэл үүнээс бага. Өдрийн илчлэгийн зорилтод апп өөрөө оруулна, нэмж идэх хэрэггүй.</p>${save()}`)}${old ? btn('delcardio', 'Устгах', { cls: 'danger', v: id }) : ''}`;
  },
  day(date = today) {
    const k = `day:${date}`, d = s.days[date] || {}, f = (n, l, whole) => field(k, n, l, d[n], whole ? 'inputmode="numeric"' : undefined);
    return `${title('Өдрийн хэмжилт')}<label class="field"><span>Огноо</span><input type="date" value="${date}" max="${today}" data-c="day"></label>${form(k, `<div class="two">${f('kg', 'Жин, кг')}${f('sleep', 'Нойр, цаг')}${f('kcal', 'Илчлэг, ккал', 1)}${f('carbs', 'Нүүрс ус, г')}${f('protein', 'Уураг, г')}${f('oil', 'Өөх тос, г')}${f('waist', 'Бүсэлхий, см')}${f('fat', 'Биеийн өөх, %')}${f('steps', 'Алхам', 1)}</div><p class="dim">Хоосон үлдээсэн нь бүртгэгдэхгүй. Утгаа арилгаад хадгалбал тэр өдрөөс устана.</p>${save()}`)}`;
  },
  size(date = today) {
    const k = `day:${date}`, d = s.days[date] || {}, f = (n, l) => field(k, n, l, d[n]);
    return `${title('Булчингийн тойрог')}<label class="field"><span>Огноо</span><input type="date" value="${date}" max="${today}" data-c="day"></label>${form(k, `<div class="two">${f('arm', 'Гар, см')}${f('chest', 'Цээж, см')}${f('thigh', 'Гуя, см')}${f('waist', 'Бүсэлхий, см')}</div>${save()}`)}
    <ul class="how"><li><b>Гар:</b> атируулж чангалаад хамгийн бүдүүн газраар.</li><li><b>Цээж:</b> хөхний товчны түвшинд, энгийн амьсгалаа гаргаад.</li><li><b>Гуя:</b> босоо, хөлөө сул тавиад ташаа, өвдөгний голд.</li><li><b>Бүсэлхий:</b> хүйсний түвшинд, гэдсээ татахгүй.</li></ul><p class="dim">Сард нэг өглөө, дасгалаас өмнө, үргэлж нэг талын гар, гуяа. Туузыг арьсанд хүргээд бүү чангал.</p>`;
  },
  goal() {
    const p = s.profile;
    return `${title('Зорилт, хоолны хуваарь')}${form('goal', `${choice('goal', 'mode', 'Одоо юунд анхаарч байна?', p.mode, MODE)}${field('goal', 'goalKg', 'Хүрэх жин, кг', n2(p.goalKg))}<div class="two">${field('goal', 'p', 'Уураг, г/lb', n2(MAC().p))}${field('goal', 'f', 'Өөх тос, г/lb', n2(MAC().f))}</div><p class="dim">Биеийн жингийн нэг lb тутамд. Үлдсэн илчлэг бүгд нүүрс ус болно${a.empty ? '' : `: одоо ${fmt(a.macro.carbs)} г`}.</p>${save()}`)}`;
  },
  pick(use) {
    const q = find.trim().toLowerCase(), skip = use.startsWith('plan:') ? new Set((planOf().sessions[use.slice(5)] || []).map(i => i.ex)) : new Set();
    const groups = muscleOptions.map(([m, n]) => [n, Object.entries(s.exercises).filter(([id, e]) => e.direct[0] === m && !skip.has(id) && (!q || `${e.name} ${n}`.toLowerCase().includes(q)))]).filter(g => g[1].length);
    return `${title('Дасгал сонгох')}<label class="field"><span>Хайх</span><input type="search" data-c="find" value="${esc(find)}" autocomplete="off" placeholder="bench, нуруу…"></label>
    ${groups.map(([n, l]) => `<section class="list" data-key="g-${n}"><h3 class="head">${n}</h3>${l.map(([id, e]) => row('choose', `${use}|${id}`, esc(e.name), '', '', id)).join('')}</section>`).join('') || '<p>Ийм дасгал алга.</p>'}${btn('open', `${icon(I.plus)}Өөрийн дасгал үүсгэх`, { cls: 'add', v: 'custom' })}`;
  },
  session(k) {
    const l = planOf().sessions[k] || [];
    return `${title(SESSIONS[k])}${l.map((i, n) => `<div class="plan-row" data-key="p-${esc(i.ex)}"><b>${esc(s.exercises[i.ex]?.name || 'Устгасан дасгал')}</b><div><span class="sets">${i.sets} сет</span>${btn('plan', icon(I.minus), { cls: 'round', v: `${k}|${n}|less`, label: 'Сет хасах', more: i.sets < 2 ? 'disabled' : '' })}${btn('plan', icon(I.plus), { cls: 'round', v: `${k}|${n}|more`, label: 'Сет нэмэх' })}<i></i>${btn('plan', icon(I.up), { cls: 'round', v: `${k}|${n}|up`, label: 'Дээш зөөх', more: n ? '' : 'disabled' })}${btn('plan', icon(I.close), { cls: 'round', v: `${k}|${n}|del`, label: 'Хасах' })}</div></div>`).join('') || '<p>Дасгал алга. Доороос нэм.</p>'}${btn('open', `${icon(I.plus)}Дасгал нэмэх`, { cls: 'add', v: `pick|plan:${k}` })}`;
  },
  custom(id = '') {
    const e = s.exercises[id] || { name: '', direct: ['chest'], indirect: [], load: 'total', range: [6, 10] }, k = `custom:${id}`;
    return `${title(id ? 'Дасгал засах' : 'Өөрийн дасгал')}${form(k, `${field(k, 'name', 'Нэр', e.name, 'maxlength="60"')}${select(k, 'direct', 'Гол булчин', e.direct[0], muscleOptions)}${select(k, 'indirect', 'Туслах булчин', e.indirect[0] || '', [['', 'Байхгүй'], ...muscleOptions])}${choice(k, 'load', 'Жингээ яаж бичих вэ?', e.load, [['total', 'Нийт'], ['side', 'Нэг талд'], ['hand', 'Нэг гарт']])}<div class="two">${field(k, 'lo', 'Давталт, доод', e.range[0], 'inputmode="numeric"')}${field(k, 'hi', 'Давталт, дээд', e.range[1], 'inputmode="numeric"')}</div>${save()}`)}${id ? btn('delcustom', 'Дасгалыг устгах', { cls: 'danger', v: id }) : ''}`;
  },
  phone() {
    if (S.syncStatus().state === 'off') return `${title('Apple Health холбох')}${account()}`;
    const at = S.healthAt(), url = keys?.ingest, got = S.health(), run = (t, c = 'btn') => `<a class="${c}" href="shortcuts://run-shortcut?name=Garou">${t}</a>`;
    if (url) loadShortcut();
    const KIND = [['kg', 'Жин', 'OKOK'], ['kcal', 'Илчлэг', 'Cronometer'], ['protein', 'Уураг', 'Cronometer'], ['carbs', 'Нүүрс ус', 'Cronometer'], ['oil', 'Өөх тос', 'Cronometer'], ['steps', 'Алхам', 'iPhone'], ['fat', 'Биеийн өөх', 'OKOK']];
    const missing = [...new Set(KIND.filter(([k]) => !(got[k] > addDays(today, -4))).map(x => x[2]))].filter(x => x !== 'iPhone');
    const list = at ? `<ul class="kinds">${KIND.map(([k, n]) => `<li class="${got[k] > addDays(today, -4) ? 'ok' : 'low'}"><span>${n}</span><b>${got[k] ? when(got[k]) : 'ирээгүй'}</b></li>`).join('')}</ul>${missing.length && !url ? `<p class="dim">Дутуу нь ${missing.join(', ')} аппаас ирнэ: тэр аппын тохиргоонд Apple Health руу бичихийг асаа. Асаалттай бол Shortcut-аа шинэчил.</p>` : ''}` : '';
    // the file's own trigger (Cronometer closed) misses a phone locked inside Cronometer and food written to Health late; apps opened all day long make up for both
    const auto = `<h3>Өөрөө ордог болгох</h3><p>Өдөрт олон нээдэг аппаа сонго. Тэднийг нээх бүрт дата орно.</p><ol class="howto"><li>Доорх товчийг дараад <b>App</b>-ийг сонго.</li><li><b>Choose</b> дээр Cronometer, OKOK, бас Instagram, Messenger шиг байнга нээдэг 2–3 апп.</li><li><b>Is Opened</b>, <b>Run Immediately</b>-г сонгоод <b>Notify When Run</b>-ийг унтраа.</li><li><b>Next</b> дараад <b>Garou</b>-г сонго.</li></ol><a class="btn" href="shortcuts://create-automation">Automation нэмэх</a>`;
    return `${title('Apple Health холбох')}${url ? `<ol class="setup"><li><h3>Суулгах</h3>${at ? '<p>Shortcuts апп дахь хуучин <b>Garou</b>-г эхлээд устга.</p>' : ''}<p>Доорх товч дараад <b>Save to Files</b>. Дараа нь <b>Files</b> апп дотроос <b>Garou</b>-г нээ.</p><p>Гарч ирэх цонхонд код дээр <b>Paste</b> дарж, <b>Automation</b>-ийг асаагаад <b>Add Shortcut</b> дар.</p>${btn('shortcut', 'Shortcut суулгах', { cls: 'main' })}${btn('copy', 'Кодоо дахин хуулах', { cls: 'link', v: 'ingest' })}</li>
    <li><h3>Нэг удаа ажиллуулах</h3><p>iPhone асуух бүрт <b>Allow</b>, төгсгөлд нь <b>Always Allow</b>. <b>No Samples Found</b> гарвал <b>OK</b>.</p>${run('Ажиллуулах')}</li></ol>
    ${auto}${list}`
    : `${at ? `<p class="linked"><b>Холбогдсон.</b> Сүүлд ${ago(at).toLowerCase()} дата орсон.</p>${list}${run('Одоо шинэчлэх', 'main')}<details class="more"><summary>Өөрөө орохгүй байвал</summary>${auto}</details>${btn('link', busy ? 'Бэлдэж байна…' : 'Shortcut-аа шинээр суулгах', { v: 'ingest', more: busy ? 'disabled' : '' })}<p class="dim">Шинийг суулгаж дуустал хуучин Shortcut чинь ажилласаар байна.</p>` : `<p>Гурван алхам, нэг л удаа. Cronometer, OKOK дээрээ Apple Health-ийг асаасан байх ёстой.</p>${btn('link', busy ? 'Бэлдэж байна…' : 'Эхлэх', { cls: 'main', v: 'ingest', more: busy ? 'disabled' : '' })}`}`}
    <p class="dim">Дата ирэхгүй бол iPhone-ийн Settings, Health, Data Access &amp; Devices, Shortcuts дээр бүгдийг асаа.</p>`;
  },
  gemini() {
    return `${title('AI загвар')}${C.hasKey() ? `<p class="linked"><b>Gemini холбогдсон.</b> Өдрийн эрх нь дуусвал Cloudflare өөрөө орлоно.</p>${btn('keyoff', 'Салгах')}` : `<p>Одоо Cloudflare дээрх Gemma ажиллаж байна. Хүсвэл Google-ийн Gemini-г үнэгүй эрхээр нь холбож, хариултыг нь харьцуулж болно.</p>
    <ol class="setup"><li><h3>Gmail-ээрээ орж key авах</h3><p>Нээгдэх хуудсанд Google эрхээрээ нэвтрээд <b>Create API key</b>, дараа нь <b>Copy</b> дар.</p><a class="main" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google нээх</a></li>
    <li><h3>Буцаж ирээд холбох</h3><p>Key-г өөрөө уншиж, шалгаад хадгална.</p>${btn('pastekey', busy ? 'Шалгаж байна…' : 'Хуулсан key-г холбох', { more: busy ? 'disabled' : '' })}</li></ol>
    <p class="dim">Google зөвхөн Gmail-ээр нэвтрүүлээд key-г өөрөө өгдөг зам гаргаагүй тул энэ нэг удаагийн хуулалт үлдэж байна. Key энэ утсанд л хадгалагдана. Үнэгүй эрхээр илгээсэн жин, хоол, дасгалын тоог Google бүтээгдэхүүнээ сайжруулахад ашигладаг.</p>`}`;
  },
  widget() {
    return `${title('Lock screen widget')}${keys?.widget ? `<ol class="setup"><li><h3>Scriptable-д тавих</h3><p>App Store-оос <b>Scriptable</b> суулгасан байх ёстой. Код хуулагдаж, хоосон script нээгдэнэ. Тэнд <b>Paste</b> хийгээд нэрийг нь FF2FF болго.</p><a class="main" href="scriptable:///add" data-a="copy" data-v="widget">Код хуулаад нээх</a></li>
    <li><h3>Lock screen дээр гаргах</h3><p>Lock screen дээр удаан дараад <b>Customize</b>, <b>Lock Screen</b>, <b>Add Widgets</b>, <b>Scriptable</b>. Нэмсэн widget дээрээ дараад Script-д нь FF2FF-г сонго.</p></li></ol>` : `<p>Өнөөдрийн дасгал, үлдсэн илчлэг, уураг утсаа онгойлгохгүйгээр харагдана.</p>${btn('link', busy ? 'Бэлдэж байна…' : 'Эхлэх', { cls: 'main', v: 'widget', more: busy ? 'disabled' : '' })}<p class="dim">Өмнө нэмсэн widget байвал кодыг нь дахин тавих хэрэгтэй болно.</p>`}`;
  },
  settings() {
    const p = s.profile, st = S.syncStatus(), on = st.state !== 'off', word = { off: 'Холбоогүй', idle: st.at ? `${ago(st.at)} синк хийсэн` : 'Холбогдсон', syncing: 'Синк хийж байна', offline: 'Интернэтгүй', error: 'Алдаатай' }[st.state];
    const part = (key, name, state, body) => `<details class="set-part" data-key="${key}"><summary><b>${name}</b><small>${state}</small></summary><div>${body}</div></details>`;
    return `${title('Тохиргоо')}
    ${part('me', 'Миний мэдээлэл', `${p.age} нас, ${n2(p.height)} см`, form('profile', `${choice('profile', 'sex', 'Хүйс', p.sex, [['m', 'Эрэгтэй'], ['f', 'Эмэгтэй']])}<div class="two">${field('profile', 'born', 'Төрсөн он', p.born, 'inputmode="numeric"')}${field('profile', 'height', 'Өндөр, см', n2(p.height))}</div>${save()}`))}
    ${row('open', 'goal', 'Биеийн зорилт', `${MODE.find(m => m[0] === p.mode)[1]}, ${n2(p.goalKg)} кг`)}
    ${part('smith', 'Smith bar-ийн жин', p.smithBar ? `${n2(p.smithBar)} кг` : '0 кг, bar тооцохгүй', form('smith', `<p>Smith дээр та нэг талын жингээ бичдэг. Bar-ийн жинг мэдэхгүй бол 1RM бодсоноос бага гарна. Машин бүрийнх өөр, голдуу 7–20 кг: наалт дээр нь бичсэн байдаг, эсвэл ажилтнаас асуу.</p>${field('smith', 'smithBar', 'Bar, кг', p.smithBar ? n2(p.smithBar) : '')}${save()}`))}
    ${part('server', 'Бүртгэл', on ? word : 'Бүртгүүлээгүй', on ? `<p>${st.message ? esc(st.message) : 'Дата чинь серверт хадгалагдаж байна.'}</p>${ui.face ? '<p class="dim">Өөр утсанд Face ID-аар нэвтэрнэ.</p>' : `<p>Face ID нэмбэл утсаа сольсон ч нэг даралтаар нэвтэрнэ.</p>${btn('addface', 'Face ID нэмэх', { more: busy ? 'disabled' : '' })}`}<div class="btns">${btn('sync', 'Одоо синк хийх')}${btn('disconnect', 'Гарах')}</div>` : `${st.message ? `<p>${esc(st.message)}</p>` : ''}${account()}<details class="more"><summary>Өөрийн серверт холбох</summary>${serverForm()}</details>`)}
    ${row('open', 'phone', 'Apple Health холбох', S.healthAt() ? `Дата ${ago(S.healthAt()).toLowerCase()} орсон` : 'Жин, хоол, алхам өөрөө орно')}${on ? row('open', 'widget', 'Lock screen widget', 'Scriptable апп') : ''}
    ${on ? part('push', 'Мэдэгдэл', phonePush ? 'Асаалттай' : 'Унтраалттай', `<p>Дасгалын өдөр хийгээгүй, оройн хоол дутуу, жин 4 хоног ороогүй үед л ирнэ. Дасгалын дундуур амралт дуусахад бас дуугарна. Болж байгаа өдөр юу ч ирэхгүй.</p>${phonePush ? btn('pushoff', 'Унтраах') : btn('pushon', busy ? 'Асааж байна…' : 'Асаах', { cls: 'main', more: busy ? 'disabled' : '' })}`) : ''}
    ${part('csv', 'Cronometer CSV', 'Хуучин хоолны түүх', `<p>cronometer.com дээр More, Account, Export Data, <b>Daily Nutrition</b>.</p><label class="btn file">CSV сонгох<input type="file" data-c="csv" accept=".csv,text/csv"></label>`)}
    ${part('data', 'Нөөц ба устгах', 'JSON файл', `<p>${on ? 'Дата энэ утсанд, хуулбар нь таны серверт байна.' : 'Дата зөвхөн энэ утсанд байна. Аппыг устгавал хамт устах тул сард нэг нөөцөл.'}</p><div class="btns">${btn('export', 'Нөөц татах')}<label class="btn file">Сэргээх<input type="file" data-c="backup" accept="application/json,.json"></label></div>${on ? btn('erase', 'Серверээс бүх датаг устгах', { cls: 'danger' }) : ''}`)}`;
  },
};
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'Дөнгөж сая' : m < 60 ? `${m} минутын өмнө` : m < 1440 ? `${Math.round(m / 60)} цагийн өмнө` : `${Math.round(m / 1440)} өдрийн өмнө`; };

// The connect QR opens Safari, but the installed app has its own storage: Safari only hands the code over. The part after # is never sent to a server.
const code = decodeURIComponent(location.hash).match(/^#(https:\/\/[^\s~]+)~([\w-]{43})$/)?.slice(1).join(' ');
if (code) history.replaceState(null, '', location.pathname);
const handOver = () => `<header class="hello">${wolf(1, { art: 'alpha' })}<h1>FF2FF</h1><p>Холбох кодоо хуулаад Home Screen дээрх FF2FF аппдаа тавина.</p></header>
  ${btn('copy', 'Код хуулах', { cls: 'main', v: 'code' })}
  <ol><li>FF2FF-г суулгаагүй бол эхлээд Safari-ийн Share, <b>Add to Home Screen</b>-ийг дар.</li><li>Home Screen дээрх <b>FF2FF</b> icon-оос аппаа нээ.</li><li><b>Серверээс татах</b>, <b>Хуулсан кодоор холбох</b> дараад Paste-ийг зөвшөөр.</li></ol>
  <p class="dim">Код нь нууц үг шиг, хүнд бүү өг.</p>`;

function start() {
  return `<header class="hello">${wolf(1, { art: 'alpha' })}<h1>FF2FF</h1><p>Өнөөдөр юу өргөх, юу идэхийг датанаас чинь бодож хэлнэ.</p></header>
  ${form('start', `${choice('start', 'sex', 'Хүйс', 'm', [['m', 'Эрэгтэй'], ['f', 'Эмэгтэй']])}<div class="two">${field('start', 'born', 'Төрсөн он', '', 'inputmode="numeric"')}${field('start', 'height', 'Өндөр, см', '')}${field('start', 'kg', 'Одоогийн жин, кг', '')}${field('start', 'goalKg', 'Хүрэх жин, кг', '')}</div>${choice('start', 'mode', 'Одоо юунд анхаарах вэ?', 'gain', MODE)}${choice('start', 'week', 'Долоо хоногт хэдэн өдөр дасгал хийх вэ?', 5, [[3, 3], [4, 4], [5, 5], [6, 6]])}${save('Эхлэх')}`)}
  <section class="again"><h2 class="head">Өмнө нь ашиглаж байсан уу?</h2>${btn('signin', 'Face ID-аар нэвтрэх', { more: busy ? 'disabled' : '' })}<details class="more"><summary>Кодоор эсвэл файлаас сэргээх</summary>${btn('pastecode', 'Хуулсан кодоор холбох')}<label class="btn file">Нөөцөөс сэргээх<input type="file" data-c="backup" accept="application/json,.json"></label><details><summary>Гараар бичих</summary>${serverForm()}</details></details></section>
  <p class="dim">Бүртгэл үүсгэхгүйгээр шууд эхэлнэ. Дата чинь энэ утсанд хадгалагдана.</p>`;
}

// ---------- render ----------
const TABS = { today: ['Өнөөдөр', I.today], body: ['Бие', I.body], power: ['Хүч', I.power], coach: ['Зөвлөгч', I.coach], book: ['Календарь', I.book] };
function render() {
  const before = seen; read(); if (before !== seen) queueMicrotask(rankUp);
  const locked = tab === 'today' && !!s.profile && !code && !!session().current;
  document.body.classList.toggle('locked', locked); awake(locked);
  document.body.classList.toggle('new', !s.profile || !!code);
  morph($('#view'), code ? handOver() : s.profile ? views[tab]() : start());
  morph($('#nav'), s.profile && !code ? Object.entries(TABS).map(([k, [n, i]]) => `<button type="button" data-a="tab" data-v="${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('') : '');
  const box = $('#sheet'), top = stack.at(-1);
  if (top && s.profile) {
    morph($('#panel'), `<div data-key="${esc(top.join('|'))}">${sheets[top[0]](top[1])}</div>`);
    if (!box.open) { box.showModal(); $('#panel').scrollTop = 0; }
  } else if (box.open) { keys = null; box.close(); }
}
// The screen stays on while a lift is open, so the rest clock can be read; an old iOS without it just dims as usual
let lamp = null;
async function awake(on) {
  if (!on) { const l = lamp; lamp = null; return (await l)?.release().catch(() => {}); }
  if (lamp || document.hidden || !navigator.wakeLock) return;
  const mine = lamp = navigator.wakeLock.request('screen').catch(() => null), l = await mine;
  const gone = () => { if (lamp === mine) lamp = null; };
  l ? l.addEventListener('release', gone) : gone(); // the phone drops it when the app is left
}
const open = (...x) => { stack.push(x); render(); $('#panel').scrollTop = 0; };
const back = () => { stack.pop(); render(); };
const go = t => { if (t === tab) return scrollTo({ top: 0, behavior: 'smooth' }); scrolls[tab] = scrollY; tab = t; render(); scrollTo(0, scrolls[t] || 0); };

let hide, undo;
function toast(text, fn) {
  const t = $('#toast'), b = t.lastElementChild; undo = fn;
  ($('#sheet').open ? $('#sheet') : document.body).append(t); // a modal makes everything outside it inert
  t.firstElementChild.textContent = text; b.hidden = !fn;
  t.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => t.classList.remove('on'), fn ? 6000 : 4000);
}
const write = (list, text, fn) => { try { S.put(list); if (text) toast(text, fn); return true; } catch (e) { toast(e.message); return false; } };
const saveProfile = (o, text) => { const { age, ...p } = s.profile; return write([{ kind: 'profile', id: 'me', value: { ...p, ...o } }], text); };
const savePlan = fn => { const p = structuredClone(planOf()); fn(p); saveProfile({ plan: p }); };

// The one big moment: the wolf fills up with blood.
let momentEnd;
// Each rank burns in its own colour; the two highest stand before their pack
const RANK = [[200, 210, 222], [226, 142, 38], [206, 32, 24], [52, 136, 226], [246, 214, 130]];
let endRise;
function moment(head, text, { tone = 2, old = '', quick = true } = {}) {
  const box = $('#moment'); endRise?.(); clearTimeout(momentEnd);
  morph($('#moment-body'), ''); morph($('#moment-body'), `<canvas aria-hidden="true"></canvas>${old ? `<p class="old num" aria-hidden="true">${esc(old)}</p>` : ''}<div class="tell"><h2 class="${head.length > 9 ? 'long' : ''}">${esc(head)}</h2><p>${esc(text)}</p>${btn('momentoff', 'Үргэлжлүүлэх')}</div>`);
  $('#moment-body').className = `tone${tone} ${quick ? 'quick' : 'full'}`;
  if (!box.open) box.showModal();
  endRise = rise($('#moment-body canvas'), { art: tone > 2 ? 'alpha' : 'howl', rgb: RANK[tone], from: quick ? 1.05 : 0 });
  if (quick) momentEnd = setTimeout(() => box.close(), 8000);
}
const ceremony = (r, old) => moment(r.name, r.next ? `Дараагийнх нь ${r.next}. ${fmt(r.progress * 100)}% явлаа.` : 'Хамгийн дээд цол.', { tone: r.index, old, quick: false });
function rankUp() { // shown once for each rank reached; the first look at this phone's data only takes note
  const r = a.rank?.total; if (!r) return;
  let top = null; try { top = localStorage.getItem('garou-rank'); if (top === null || r.index > +top) localStorage.setItem('garou-rank', r.index); } catch { return; }
  if (top !== null && r.index > +top) ceremony(r, E.LEVELS[+top]);
}

// ---------- forms ----------
const num = (f, name, whole) => { const v = f.elements[name].value.trim(); return v === '' ? null : E.number(v, whole); };
const ok = (v, lo, hi) => v !== null && v >= lo && v <= hi;
const YEAR = () => new Date().getFullYear();
const pick = (f, name) => f.elements[name].value;
const bad = (f, name, text) => { toast(text); f.elements[name].focus?.(); return false; };
function person(f) {
  const born = num(f, 'born'), height = num(f, 'height');
  if (!ok(born, YEAR() - 100, YEAR() - 18)) return bad(f, 'born', 'Төрсөн оноо шалга. Тооцоо 18-аас дээш насныханд зориулагдсан.');
  if (!ok(height, 120, 230)) return bad(f, 'height', 'Өндрөө см-ээр бич.');
  return { sex: pick(f, 'sex'), born, height };
}
function target(f, now) {
  const goalKg = num(f, 'goalKg'), mode = pick(f, 'mode');
  if (!ok(goalKg, 35, 250)) return bad(f, 'goalKg', 'Хүрэх жингээ кг-аар бич.');
  if (now && (mode === 'gain' && goalKg < now - 1 || mode === 'cut' && goalKg > now + 1)) return bad(f, 'goalKg', `Одоо ${fmt(now, 1)} кг байна. Хүрэх жин сонгосон зорилготойгоо зөрж байна.`);
  return { goalKg, mode };
}
async function enter(how) {
  busy = true; render();
  try { const { token } = await how(); keep({ face: true }); await join(SERVER, token); } catch (e) { toast(e.message); }
  busy = false; render();
}
async function join(url, token) {
  const fresh = !s.profile; busy = true; render();
  try { await S.connect(url, token); toast('Серверт холбогдлоо.'); if (fresh) { scrollTo(0, 0); if (S.getState().profile && !S.healthAt()) stack = [['phone']]; } return true; }
  catch (e) { toast(e.message); } finally { busy = false; }
}
const forms = { // return true = saved, forget the draft
  start(f) {
    const p = person(f); if (!p) return; const kg = num(f, 'kg');
    if (!ok(kg, ...E.LIMITS.kg)) return bad(f, 'kg', 'Одоогийн жингээ кг-аар бич.');
    const g = target(f, kg); if (!g) return;
    return write([{ kind: 'profile', id: 'me', value: { ...p, ...g, plan: E.PLANS[pick(f, 'week')] } }, { kind: 'day', id: `${today}:kg`, value: kg }]) && (scrollTo(0, 0), true);
  },
  profile(f) { const p = person(f); return p && saveProfile(p, 'Хадгаллаа.'); },
  goal(f, id) {
    if (!id) {
      const g = target(f, a.kg), macro = { p: num(f, 'p'), f: num(f, 'f') }; if (!g) return;
      if (!ok(macro.p, 0.3, 2)) return bad(f, 'p', 'Уураг 0.3–2 г/lb хооронд байна.');
      if (!ok(macro.f, 0.1, 1.5)) return bad(f, 'f', 'Өөх тос 0.1–1.5 г/lb хооронд байна.');
      return saveProfile({ ...g, macro }, 'Зорилтыг хадгаллаа.') && (back(), true);
    }
    const kg = num(f, 'kg'); if (!ok(kg, 0.5, 1000)) return bad(f, 'kg', 'Зорилтоо кг-аар бич.');
    return write([{ kind: 'goal', id, value: kg }], `Зорилт ${n2(kg)} кг боллоо.`);
  },
  base(f, id) {
    const kg = num(f, 'kg') ?? 0, reps = num(f, 'reps');
    if (!ok(kg, s.exercises[id].bw ? 0 : 0.5, 1000)) return bad(f, 'kg', 'Жингээ кг-аар бич.');
    if (!ok(reps, 1, 100) || reps % 1) return bad(f, 'reps', 'Давталтаа бүхэл тоогоор бич.');
    return saveProfile({ baseline: { ...s.profile.baseline, [id]: { kg, reps } } }, 'Хадгаллаа.');
  },
  smith(f) { const v = num(f, 'smithBar') ?? 0; return ok(v, 0, 50) ? saveProfile({ smithBar: v }, 'Хадгаллаа. 1RM-үүд дахин бодогдлоо.') : bad(f, 'smithBar', '0–50 кг хооронд бич.'); },
  kg(f) { const v = num(f, 'kg'); return ok(v, ...E.LIMITS.kg) ? write([{ kind: 'day', id: `${today}:kg`, value: v }], 'Жинг хадгаллаа.') : bad(f, 'kg', 'Жингээ кг-аар бич.'); },
  cardio(f, id) {
    const type = pick(f, 'type'), g = n => num(f, `${type}-${n}`), min = g('min'), speed = g('speed'), incline = type === 'stairs' ? undefined : g('incline') ?? 0;
    if (!ok(min, 1, 300)) return bad(f, `${type}-min`, 'Хугацаа 1–300 минут байна.');
    if (type === 'stairs' ? !ok(speed, 10, 200) : !ok(speed, 1, 25)) return bad(f, `${type}-speed`, type === 'stairs' ? 'Минутад 10–200 алхам байна.' : 'Хурд 1–25 км/ц байна.');
    if (type !== 'stairs' && !ok(incline, 0, 40)) return bad(f, `${type}-incline`, 'Налуу 0–40% байна.');
    const old = s.cardio.find(c => c.id === id), value = { date: old?.date || today, type, min, speed, ...(type !== 'stairs' && { incline }) };
    return write([{ kind: 'cardio', id: old ? id : crypto.randomUUID(), value }], `${CARDIO[type]}: ${burnt(value) || 'хадгаллаа'}.`) && (back(), true);
  },
  day(f, date) {
    const old = s.days[date] || {}, list = [];
    for (const k of Object.keys(E.LIMITS)) {
      if (!f.elements[k]) continue; // each sheet shows only some of them: the rest stay as they are
      const v = num(f, k, k === 'kcal' || k === 'steps');
      if (v === null) { if (Number.isFinite(old[k])) list.push({ kind: 'day', id: `${date}:${k}`, value: null }); continue; }
      if (!ok(v, ...E.LIMITS[k])) return bad(f, k, `${f.elements[k].labels[0].innerText.split('\n')[0]}: ${E.LIMITS[k].join('–')} хооронд байх ёстой.`);
      if (v !== old[k]) list.push({ kind: 'day', id: `${date}:${k}`, value: v });
    }
    if (!list.length) return bad(f, f.elements.kg ? 'kg' : 'arm', 'Өөрчлөгдсөн тоо алга.');
    return write(list, 'Хадгаллаа.') && (back(), true);
  },
  log(f, ex) {
    const v = lift(f, ex); if (!v) return;
    const l = a.lifts?.[ex], before = a.empty ? 0 : bestBefore(ex, today), had = recordsToday(), id = crypto.randomUUID();
    if (!write([{ kind: 'set', id, value: { date: today, ex, ...v, t: Date.now() } }])) return;
    read();
    const i = session().items.find(x => x.ex === ex), name = s.exercises[ex].name, what = `${name}, ${n2(v.kg)} кг × ${v.reps}`;
    const then = session().items.find(x => x.done < x.sets && x.ex !== ex); // the exercise is done: open the next one by itself
    keep({ rest: Date.now(), lastSet: id, ...(i.done >= i.sets && { pick: then ? { date: today, ex: then.ex } : null }) });
    ringAfter(session().upcoming || session().current ? REST : 0); // nothing left to do: nothing to ring for
    const rec = recordsToday().includes(ex) && !had.includes(ex);
    if (l && s.exercises[ex].club && l.done < 100 && v.kg >= 100) moment('100 кг', `Клубт орлоо. ${what}`, { quick: false });
    else if (l && l.done < l.goal && v.kg >= l.goal) moment('Зорилтдоо хүрлээ', what);
    else if (rec && before && !had.length) moment('Шинэ дээд амжилт', what);
    else if (rec && before) toast(`${name}: шинэ дээд амжилт.`);
    if (i.done >= i.sets) scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  },
  set(f, id) {
    const [, ex0] = id.split(':'), old = s.sets.find(x => x.id === id), ex = old?.ex || ex0, v = lift(f, ex), date = pick(f, 'date'); if (!v) return;
    if (!date || date > today) return bad(f, 'date', 'Огноогоо шалга.');
    return write([{ kind: 'set', id: old ? id : crypto.randomUUID(), value: { date, ex, ...v, t: old?.t ?? Date.now() } }], 'Сетийг хадгаллаа.') && (back(), true);
  },
  custom(f, id) {
    const name = pick(f, 'name').trim(), direct = pick(f, 'direct'), ind = pick(f, 'indirect'), lo = num(f, 'lo'), hi = num(f, 'hi');
    if (!name) return bad(f, 'name', 'Дасгалынхаа нэрийг бич.');
    if (!ok(lo, 1, 50) || !ok(hi, lo, 50) || lo % 1 || hi % 1) return bad(f, 'lo', 'Давталтын доод тоо дээдээсээ их байж болохгүй.');
    const { indirect, ...old } = s.exercises[id] || {};
    return write([{ kind: 'custom', id: id || `c-${crypto.randomUUID()}`, value: { ...old, name, direct: [direct], indirect: ind && ind !== direct ? [ind] : [], load: pick(f, 'load'), range: [lo, hi] } }], 'Дасгалыг хадгаллаа.') && (back(), true);
  },
  async server(f) {
    const both = pick(f, 'url').trim().split(/\s+/), url = both[0], token = both[1] || pick(f, 'token').trim(); // address and token may be pasted together
    return join(url, token);
  },
  ask(f) { const q = pick(f, 'q').trim(); if (q && !busy) { ask(q); return true; } },
};
function lift(f, ex) {
  const kg = num(f, 'kg') ?? 0, reps = num(f, 'reps'), bw = s.exercises[ex]?.bw;
  if (!ok(kg, bw ? 0 : 0.5, 1000)) return bad(f, 'kg', 'Жингээ кг-аар бич.');
  if (!ok(reps, 1, 100) || reps % 1) return bad(f, 'reps', 'Давталтаа бүхэл тоогоор бич.');
  return { kg, reps, rir: Number(pick(f, 'rir')) };
}
// Answers the app works out itself: at once, offline, and with buttons that do what they say
const QUICK = {
  'Юу намайг саатуулж байна?': () => { const l = a.findings.filter(f => ['bad', 'warn'].includes(f.level) && f.area !== 'data').slice(0, 3); return state() + (l.length ? l.map(f => change(f)).join('') : '<p>Одоогоор саатуулж байгаа зүйл харагдахгүй байна. Арга барилаа бүү өөрчил.</p>') + (a.enough.intake && a.enough.weight ? '' : learning()); },
  'Өнөөдөр юу идэх вэ?': () => {
    const d = s.days[today] || {}, m = E.meals({ protein: a.macro.protein - (d.protein || 0), carbs: a.macro.carbs - (d.carbs || 0), oil: a.macro.oil - (d.oil || 0) }), h = new Date().getHours(), n = h < 11 ? 4 : h < 15 ? 3 : h < 19 ? 2 : 1;
    const l = [['Чанасан будаа', m.rice, 'г'], ['Чанасан гоймон', m.pasta, 'г'], ['Тахианы цээж', m.chicken, 'г'], ['Өндөг', m.egg / 50, 'ш']].filter(x => x[1]);
    return l.length ? `<p><b>Өнөөдөр үлдсэн хоол чинь:</b></p><ul class="kinds">${l.map(([t, v, x]) => `<li><span>${t}</span><b>${fmt(v)} ${x}</b></li>`).join('')}</ul><p>Нийт ${fmt(m.kcal)} ккал, ${fmt(m.protein)} г уураг, ${fmt(m.carbs)} г нүүрс ус, ${fmt(m.oil)} г өөх тос.${n > 1 ? ` ${n} хоолонд хуваагаад ид.` : ''}</p><p class="dim">100 г будааг 90 г гоймон эсвэл 140 г төмсөөр, тахиаг ижил жинтэй туранхай үхрийн махаар сольж болно.</p>` : '<p>Өнөөдрийн хоолны зорилт биелсэн. Нэмж идэх шаардлагагүй.</p>';
  },
  '100 кг-аа хэзээ өргөх вэ?': () => { const l = Object.keys(a.lifts).filter(i => a.lifts[i].club && a.lifts[i].done < 100); return l.length ? l.map(i => { const x = a.lifts[i], st = a.strength?.[i], next = E.nextTarget(s.sets, i, s.exercises[i], today, s.profile.baseline?.[i]); return `<h3>${esc(s.exercises[i].name)}</h3><p>Одоо ${kg1(x.now)} кг орчим. ${x.now >= 100 ? 'Хүч чинь хүрэлцэж байна, 100 кг-аа оролдоод үз.' : etaText(x.club.eta)}${next ? ` Дараагийн сет: <b>${n2(next.kg)} кг × ${next.reps}</b>.` : ''}${st ? '' : ' Хурдыг хэмжихэд 2 долоо хоногт 4 удаагийн бүртгэл хэрэгтэй.'}</p>${row('open', `ex|${i}`, 'Бүтэн зам', '')}`; }).join('') : '<p>Bench, squat, deadlift, overhead press-ээ бүртгэвэл хугацаа нь гарна.</p>'; },
  'Зорилтот жиндээ хэзээ хүрэх вэ?': () => `<p>${goalLine()}</p>${a.pace === undefined ? '' : `<p>Одоо долоо хоногт ${fmt(a.pace * a.kg / 100, 2, true)} кг явж байна. Өдрийн зарцуулалт чинь ${tens(a.tdee)} ккал, алдаа нь ±${tens(1.28 * a.tdeeSe)}.</p>`}${once('proof', E.proof)?.error ? `<p class="dim">Аппын 2 долоо хоногийн таамаг өмнө нь дунджаар ${fmt(once('proof', E.proof).error, 2)} кг зөрсөн.</p>` : ''}`,
  'Хөтөлбөрөө яаж сайжруулах вэ?': () => { const l = review().items; return l.map((f, n) => [f, n]).filter(([f]) => f.level !== 'good').slice(0, 3).map(([f, n]) => change(f, n)).join('') || finding(l[0]); },
};
const plainText = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.textContent.replace(/\s+/g, ' ').trim(); };
const down = () => scrollTo({ top: $('.chat').offsetTop + $('.chat').offsetHeight - innerHeight / 2, behavior: 'smooth' });
async function ask(q) {
  if (QUICK[q]) { const html = QUICK[q](); chat.push({ role: 'user', text: q }, { role: 'model', text: plainText(html), html }); render(); return down(); }
  const answer = { role: 'model', text: '' }; chat.push({ role: 'user', text: q }); const sent = [...chat]; busy = true; render(); down();
  try {
    let drawn = 0; const show = text => { answer.text = text; if (!chat.includes(answer)) { chat.push(answer); render(); } else if (Date.now() - drawn > 60) { drawn = Date.now(); const p = document.querySelector('.chat p:last-child'); if (p) p.textContent = text; } };
    answer.text = await C.ask(s, sent, show); if (!chat.includes(answer)) chat.push(answer);
    answer.unproven = C.unproven(answer.text, s, sent, today);
  } catch (e) { chat = chat.filter(m => m !== answer && m !== sent.at(-1)); (drafts.ask ||= {}).q ??= q; toast(e.message); }
  busy = false; render();
}

// ---------- taps ----------
// Handed to the share sheet as a file: an installed iPhone app that opens the file's address ends on a blank page or a page of text.
// Fetched when the sheet opens, because iOS only shares straight from the tap.
let shortcutFile;
const loadShortcut = () => shortcutFile ||= fetch('shortcut/Garou.shortcut').then(r => r.ok ? r.blob() : Promise.reject()).then(b => shortcutFile = new File([b], 'Garou.shortcut', { type: 'application/octet-stream' })).catch(() => { shortcutFile = null; });
const acts = {
  shortcut() {
    if (!(shortcutFile instanceof File)) { loadShortcut(); return toast('Файлаа бэлдэж байна. Дахин нэг дараарай.'); }
    if (!navigator.canShare?.({ files: [shortcutFile] })) return toast('Энэ хөтөч файл дамжуулж чадахгүй. iPhone дээрх FF2FF аппаасаа дараарай.');
    navigator.clipboard.writeText(keys.ingest).catch(() => toast('Код хуулагдсангүй. Кодоо дахин хуулах дээр дар.'));
    navigator.share({ files: [shortcutFile] }).catch(e => { if (e.name !== 'AbortError') toast(`Цонх нээгдсэнгүй: ${e.name}`); });
  },
  newchat() { chat = []; render(); scrollTo(0, 0); },
  tab: go, back, seg(v) { seg = v; render(); }, shade(v) { shade = v; render(); }, range(v) { keep({ range: +v }); render(); }, replay() { ceremony(a.rank.total); }, month(v) { month += +v; picked = month ? MONTHS(month) : null; render(); }, calday(v) { picked = v; render(); },
  pickfirst() { const i = session().upcoming; if (i) acts.pick(i.ex); },
  open(v) { const i = v.indexOf('|'); find = ''; i < 0 ? open(v) : open(v.slice(0, i), v.slice(i + 1)); },
  step(_v, el) {
    const f = el.closest('form'), box = f.elements[el.dataset.n], d = +el.dataset.d, now = E.number(box.value || '0') || 0;
    let st = +el.dataset.s;
    if (el.dataset.s.startsWith('ex:')) { const ex = s.exercises[el.dataset.s.slice(3)], v = d < 0 ? now - 0.01 : now; st = v >= 200 ? 5 : v >= 40 || ex.load === 'hand' && v >= 10 ? 2.5 : 1.25; }
    const next = Math.max(el.dataset.n === 'reps' ? 1 : 0, d > 0 ? (Math.floor(now / st + 1e-6) + 1) * st : (Math.ceil(now / st - 1e-6) - 1) * st);
    box.value = n2(next); (drafts[f.dataset.form] ||= {})[el.dataset.n] = box.value; render();
  },
  leave() { keep({ pick: null }); render(); scrollTo(0, 0); },
  pick(v) { keep({ pick: { date: today, ex: v } }); render(); scrollTo({ top: 0, behavior: 'smooth' }); },
  move(v) { keep({ moved: { date: today, session: v }, pick: null }); render(); scrollTo(0, 0); },
  choose(v) {
    const [use, id] = v.split('|');
    if (use === 'today') { stack = []; acts.pick(id); }
    else if (use === 'look') { stack.pop(); open('ex', id); }
    else if (use.startsWith('past:')) { stack.pop(); open('set', `new:${id}:${use.slice(5)}`); }
    else { stack.pop(); savePlan(p => (p.sessions[use.slice(5)] ||= []).push({ ex: id, sets: 2 })); render(); }
  },
  fixplan(v) {
    const f = v === 'progress' ? a.findings.find(x => x.area === v) : review().items[+v], old = structuredClone(planOf()); if (!f?.change) return;
    saveProfile({ plan: f.change.plan }); toast(`${f.change.label}: болсон.`, () => saveProfile({ plan: old }));
  },
  plan(v) {
    const [k, n, what] = v.split('|'), i = +n, l0 = planOf().sessions[k];
    savePlan(p => { const l = p.sessions[k]; if (what === 'more') l[i].sets++; if (what === 'less') l[i].sets--; if (what === 'up') l.splice(i - 1, 0, ...l.splice(i, 1)); if (what === 'del') l.splice(i, 1); });
    if (what === 'del') toast(`${s.exercises[l0[i].ex]?.name || 'Дасгал'} хасагдлаа.`, () => savePlan(p => { p.sessions[k] = l0; }));
  },
  sleep(v) { write([{ kind: 'day', id: `${today}:sleep`, value: +v }], 'Нойрыг хадгаллаа.', () => write([{ kind: 'day', id: `${today}:sleep`, value: null }])); },
  undo() { const x = s.sets.find(v => v.id === ui.lastSet); ringAfter(0); keep({ rest: null, lastSet: null, ...(x && { pick: { date: today, ex: x.ex } }) }); if (x) { write([{ kind: 'set', id: x.id, value: null }], 'Сүүлийн сетийг буцаалаа.'); (drafts[`log:${x.ex}`] ||= {}); Object.assign(drafts[`log:${x.ex}`], { kg: n2(x.kg), reps: String(x.reps), rir: x.rir }); render(); } },
  restoff() { ringAfter(0); keep({ rest: null }); render(); },
  delset(id) { const { id: _id, ...value } = s.sets.find(x => x.id === id); back(); write([{ kind: 'set', id, value: null }], 'Сетийг устгалаа.', () => write([{ kind: 'set', id, value }])); },
  delcardio(id) { const { id: _id, ...value } = s.cardio.find(x => x.id === id); back(); write([{ kind: 'cardio', id, value: null }], 'Кардиог устгалаа.', () => write([{ kind: 'cardio', id, value }])); },
  goaloff(id) { delete drafts[`goal:${id}`]; write([{ kind: 'goal', id, value: null }], 'Зорилтыг апп сонголоо.'); },
  delcustom(id) {
    if (s.sets.some(x => x.ex === id)) return toast('Энэ дасгалд бүртгэсэн сет байна. Эхлээд сетүүдийг нь устга.');
    const { ...value } = s.exercises[id]; back();
    write([{ kind: 'custom', id, value: null }], 'Дасгалыг устгалаа.', () => write([{ kind: 'custom', id, value }]));
  },
  sync() { S.sync(); },
  signup: () => enter(signUp), signin: () => enter(signIn),
  async addface() { busy = true; render(); try { await signUp(S.syncStatus().url, S.appToken()); keep({ face: true }); toast('Face ID нэмэгдлээ.'); } catch (e) { toast(e.message); } busy = false; render(); },
  async pushon() {
    if (!globalThis.PushManager || !globalThis.Notification) return toast('Эхлээд аппаа Home Screen дээр нэмээд, тэндээсээ нээгээрэй. iOS 16.4-өөс дээш байх ёстой.');
    busy = true; render();
    try {
      if (await Notification.requestPermission() !== 'granted') throw new Error('Зөвшөөрөөгүй байна. iPhone-ийн Settings, Notifications, FF2FF дээр асаагаарай.');
      const sub = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_KEY });
      try { await S.push(sub.toJSON()); } catch (e) { await sub.unsubscribe(); throw e; }
      phonePush = sub; toast('Мэдэгдэл аслаа.');
    } catch (e) { toast(e.message); }
    busy = false; render();
  },
  async pushoff() { await phonePush?.unsubscribe(); phonePush = null; render(); }, // the server drops the address when the push service says it is gone
  disconnect() { if (confirm('Серверээс салгах уу? Утсан дээрх дата хэвээр үлдэнэ.')) { acts.pushoff(); S.disconnect(); keys = null; } },
  async link(scope) {
    busy = true; render();
    try {
      const token = await S.token(scope), url = S.syncStatus().url;
      if (scope === 'ingest') keys = { ...keys, ingest: `${url}/v1/health/${token}` };
      else {
        const r = await fetch('widget/garou.js'), code = await r.text(); if (!r.ok || !code.includes('const SETUP = null;')) throw new Error('Widget-ийн код татагдсангүй. Дахин оролд.');
        keys = { ...keys, widget: code.replace('const SETUP = null;', `const SETUP = ${JSON.stringify({ url, token })};`) };
      }
    } catch (e) { toast(e.message); } finally { busy = false; render(); }
  },
  async pastekey() {
    let key; try { key = (await navigator.clipboard.readText()).trim(); } catch { return toast('Дахин дараад гарч ирэх Paste-ийг зөвшөөр.'); }
    busy = true; render();
    try { await C.connectKey(key); toast('Gemini холбогдлоо.'); back(); } catch (e) { toast(e.message); }
    busy = false; render();
  },
  keyoff() { C.setKey(''); toast('Gemini салгагдлаа. Cloudflare ажиллана.'); render(); },
  async pastecode() {
    let text; try { text = await navigator.clipboard.readText(); } catch { return toast('Дахин дараад гарч ирэх Paste-ийг зөвшөөр.'); }
    const [url, token] = text.trim().split(/\s+/); if (!token) return toast('Хуулсан зүйл чинь холбох код биш байна. QR-аа дахин уншуулаад «Код хуулах»-ыг дар.');
    await join(url, token); render();
  },
  async copy(v) { try { await navigator.clipboard.writeText(v === 'code' ? code : keys[v]); toast('Хууллаа.'); } catch { toast('Хуулж чадсангүй. Текст дээр удаан дараад хуул.'); } },
  export() {
    const file = new File([S.exportBackup()], `ff2ff-${today}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const l = document.createElement('a'); l.href = URL.createObjectURL(file); l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 6e4);
  },
  async erase() { if (confirm('Серверт байгаа бүх дата, нэвтрэх token хамт устана, сэргээх боломжгүй. Устгах уу?')) try { await S.deleteServerData(); await acts.pushoff(); toast('Серверийн датаг устгалаа. Утсан дээрх нь хэвээр.'); } catch (e) { toast(e.message); } },
  ask(v) { ask(v); }, momentoff() { $('#moment').close(); },
};
document.addEventListener('click', e => {
  if (e.target === $('#toast button')) { $('#toast').classList.remove('on'); return undo?.(); }
  if (e.target === $('#sheet')) { stack = []; return render(); }
  const el = e.target.closest('[data-a]'); if (el) acts[el.dataset.a](el.dataset.v, el);
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const key = e.target.dataset.form, i = key.indexOf(':'), done = await (i < 0 ? forms[key](e.target) : forms[key.slice(0, i)](e.target, key.slice(i + 1)));
  if (done) { delete drafts[key]; if (document.activeElement?.closest('form') === e.target) document.activeElement.blur(); }
  render();
});
document.addEventListener('input', e => {
  const f = e.target.closest('form')?.dataset.form;
  if (e.target.dataset.c === 'find') { find = e.target.value; return render(); }
  if (f && e.target.name && !e.target.dataset.c) { (drafts[f] ||= {})[e.target.name] = e.target.value; if (f.startsWith('log:') || f.startsWith('cardio:')) render(); }
});
document.addEventListener('change', async e => {
  const t = e.target, c = t.dataset.c;
  if (c === 'week') return savePlan(p => { t.value ? p.days[t.name] = t.value : delete p.days[t.name]; });
  if (c === 'day') { if (t.value && t.value <= today) { stack[stack.length - 1][1] = t.value; render(); } return; }
  const file = t.files?.[0]; if (!file) return;
  try {
    const text = await file.text();
    if (c === 'csv') toast(`${S.importCronometer(text).count} утга орлоо.`);
    if (c === 'backup') { const n = S.importBackup(text); toast(`${n.days} өдөр, ${n.sets} сет сэргээлээ.`); }
  } catch (err) { toast(err.message); }
  t.value = '';
});
$('#moment').addEventListener('close', () => { clearTimeout(momentEnd); endRise?.(); endRise = null; });
document.addEventListener('pointerdown', probe); document.addEventListener('pointermove', probe); for (const e of ['pointerup', 'pointercancel']) document.addEventListener(e, unprobe);
document.addEventListener('toggle', e => { if (e.target.open && e.target.matches('.rir, .swap')) e.target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, true);
$('#sheet').addEventListener('cancel', e => { e.preventDefault(); back(); });
$('#moment').addEventListener('close', () => clearTimeout(momentEnd));
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
setInterval(() => { const n = $('#count'); if (n) return render(); const c = $('#clock'); if (c && ui.rest) Date.now() - ui.rest > 6e5 ? render() : morph(c, clock()); }, 1000);

S.subscribe(render);
render();
navigator.serviceWorker?.register('sw.js');
navigator.serviceWorker?.ready.then(r => r.pushManager?.getSubscription()).then(x => { if (x) { phonePush = x; render(); } });
