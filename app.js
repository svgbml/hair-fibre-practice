'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
let mode = recall('mode', 'H'), level = recall('level', 1), ex = null, a = null, message = null; // a: the answers so far
let view = 'light', known = 0, angle = 20, plate = false, measured = null;

// ---------- exercises ----------
function open(code) {
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = Exercise.build(code);
  a = { step: 0, features: {} };
  view = 'light'; known = 0; angle = 20; plate = false; measured = null; message = null;
  pictures.clear();
  look.all();
  render();
}
const fresh = () => open(Exercise.newCode(mode, level));
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the field of view ----------
const SIZE = 800, field = $('field'), pen = field.getContext('2d');
const pictures = new Map(); // finished pictures of this exercise
function picture(which, w, rough) {
  const polar = view === 'polar', key = [view, which, polar && angle, polar && plate, rough].join();
  if (!pictures.has(key)) {
    const p = Exercise.draw(ex, view, which, { w, h: SIZE, angle: polar ? (angle * Math.PI) / 180 : 0, plate, scale: rough ? 0.4 : 1 }), c = el('canvas', { width: p.w, height: p.h });
    c.getContext('2d').putImageData(new ImageData(p.data, p.w, p.h), 0, 0);
    if (pictures.size > 24) pictures.delete(pictures.keys().next().value);
    pictures.set(key, c);
  }
  return pictures.get(key);
}
// Which part is shown: zoom, and the point of the picture in the middle. The ruler and the keyboard cross use picture points.
const look = {
  zoom: 1, x: SIZE / 2, y: SIZE / 2, cross: null, line: null,
  all() { this.zoom = 1; this.x = this.y = SIZE / 2; this.cross = this.line = null; },
  to(zoom, at = { x: this.x, y: this.y }) { const k = this.zoom / (this.zoom = Micro.clamp(zoom, 1, 6)); this.x = at.x + (this.x - at.x) * k; this.y = at.y + (this.y - at.y) * k; this.keep(); paint(); },
  keep() { const m = SIZE / 2 / this.zoom; this.x = Micro.clamp(this.x, m, SIZE - m); this.y = Micro.clamp(this.y, m, SIZE - m); },
};
const point = (e) => { const r = field.getBoundingClientRect(), k = SIZE / r.width / look.zoom; return { x: look.x + (e.clientX - r.x - r.width / 2) * k, y: look.y + (e.clientY - r.y - r.height / 2) * k }; };
let rough = false;
function paint() {
  if (!ex) return;
  const px = Math.round(field.clientWidth * devicePixelRatio) || SIZE;
  if (field.width !== px) field.width = field.height = px;
  const k = (px / SIZE) * look.zoom, dark = view === 'polar' || view === 'uv', ppu = Exercise.lens(ex, view)[1];
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, px, px);
  pen.setTransform(k, 0, 0, k, px / 2 - look.x * k, px / 2 - look.y * k);
  if (mode === 'V') {
    pen.drawImage(picture('questioned', SIZE / 2, rough), 0, 0, SIZE / 2, SIZE);
    pen.drawImage(picture(known, SIZE / 2, rough), SIZE / 2, 0, SIZE / 2, SIZE);
    pen.fillStyle = dark ? '#cfd8d2' : '#111';
    pen.fillRect(SIZE / 2 - 0.9 / look.zoom, 0, 1.8 / look.zoom, SIZE);
  } else pen.drawImage(picture('f', SIZE, rough), 0, 0, SIZE, SIZE);
  // On top, in screen units of which 800 fit in the field.
  const u = px / SIZE, ink = dark ? '#fff' : '#0d2f66', back = dark ? 'rgb(0 0 0/.65)' : 'rgb(255 255 255/.8)', big = Math.max(1, 520 / field.clientWidth);
  const spot = (p) => [SIZE / 2 + (p.x - look.x) * look.zoom, SIZE / 2 + (p.y - look.y) * look.zoom];
  pen.setTransform(u, 0, 0, u, 0, 0);
  pen.font = `600 ${19 * big}px "Segoe UI",system-ui,sans-serif`; pen.textAlign = 'center'; pen.lineCap = 'round';
  const label = (text, x, y) => { const w = pen.measureText(text).width + 14; pen.fillStyle = back; pen.fillRect(x - w / 2, y - 20 * big, w, 27 * big); pen.fillStyle = ink; pen.fillText(text, x, y); };
  const line = (...p) => { for (const [wide, colour] of [[5.5, back], [2.4, ink]]) { pen.lineWidth = wide * big; pen.strokeStyle = colour; pen.beginPath(); p.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); } };
  const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter((n) => n * ppu * look.zoom < 190).pop(), long = nice * ppu * look.zoom;
  line([SIZE / 2 - long / 2, 742], [SIZE / 2 + long / 2, 742]);
  label(`${num(nice)} µm`, SIZE / 2, 728);
  if (look.line) {
    const p = spot(look.line[0]), q = spot(look.line[1]), d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [((q[1] - p[1]) / d) * 11, ((p[0] - q[0]) / d) * 11];
    line(p, q);
    for (const e of [p, q]) line([e[0] - n[0], e[1] - n[1]], [e[0] + n[0], e[1] + n[1]]);
    label(`${num(measured, 1)} µm`, (p[0] + q[0]) / 2 + 62 * big, (p[1] + q[1]) / 2 + 6);
  }
  if (look.cross && document.activeElement === field) { const [x, y] = spot(look.cross); line([x - 16, y], [x + 16, y]); line([x, y - 16], [x, y + 16]); }
}
function measure(from, to) {
  look.line = [from, to];
  measured = Math.hypot(to.x - from.x, to.y - from.y) / Exercise.lens(ex, view)[1];
  $('reading').textContent = `${num(measured, 1)} µm`;
  paint();
}
const ruling = () => $('ruler').checked;
const fingers = new Map();
let start0 = null, spread = 0;
field.onpointerdown = (e) => {
  field.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  if (fingers.size === 2) { const [p, q] = [...fingers.values()]; spread = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); start0 = null; } else if (fingers.size === 1) start0 = point(e);
  look.cross = null;
};
field.onpointermove = (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, e);
  if (fingers.size === 2) {
    const [p, q] = [...fingers.values()], now = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY);
    look.to((look.zoom * now) / (spread || now), point({ clientX: (p.clientX + q.clientX) / 2, clientY: (p.clientY + q.clientY) / 2 }));
    spread = now;
  } else if (start0) { const p = point(e); if (ruling()) measure(start0, p); else { look.x += start0.x - p.x; look.y += start0.y - p.y; look.keep(); paint(); } }
};
field.onpointerup = field.onpointercancel = (e) => { fingers.delete(e.pointerId); start0 = null; if (measured !== null) renderTask(); };
field.addEventListener('wheel', (e) => { e.preventDefault(); look.to(look.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), point(e)); }, { passive: false });
let from = null; // first point of a measurement with the keyboard
field.onkeydown = (e) => {
  const step = (e.shiftKey ? 40 : 5) / look.zoom, move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (move && ruling()) {
    look.cross ??= { x: look.x, y: look.y };
    look.cross.x = Micro.clamp(look.cross.x + move[0], 0, SIZE); look.cross.y = Micro.clamp(look.cross.y + move[1], 0, SIZE);
    if (from) measure(from, { ...look.cross }); else paint();
  } else if (move) { look.x += move[0]; look.y += move[1]; look.keep(); paint(); }
  else if (e.key === 'Enter' && ruling()) { look.cross ??= { x: look.x, y: look.y }; if (from) { measure(from, { ...look.cross }); from = null; renderTask(); } else from = { ...look.cross }; paint(); }
  else if (e.key === '+' || e.key === '=') look.to(look.zoom * 1.3);
  else if (e.key === '-') look.to(look.zoom / 1.3);
  else return;
  e.preventDefault();
};
field.onfocus = field.onblur = () => { from = null; paint(); };

function renderBench() {
  $('views').replaceChildren(...ex.views.map((v) => el('button', { type: 'button', ariaPressed: String(v === view), onclick: () => { view = v; if (v === 'polar' && mode === 'V' && angle === 20) angle = 45; look.all(); measured = null; renderBench(); $('views').querySelector('[aria-pressed=true]').focus(); } }, t('view_' + v))));
  if (ex.poor) $('views').append(el('span', { className: 'dim' }, t('tooShort')));
  if (mode === 'H' && !ex.f.root) $('views').append(el('span', { className: 'dim' }, t('noRoot')));
  $('knownRow').hidden = mode !== 'V';
  $('knownName').textContent = t('knownOf', { n: known + 1, total: Exercise.KNOWN });
  $('knownPrev').ariaLabel = t('previous'); $('knownNext').ariaLabel = t('following');
  $('leftName').textContent = mode === 'V' ? t(ex.kind === 'hair' ? 'questionedHair' : 'questionedFibre') : t('objective', { x: Exercise.lens(ex, view)[0] });
  $('rightName').textContent = mode === 'V' ? t('knownShort', { n: known + 1 }) : '';
  $('polarRow').hidden = view !== 'polar';
  $('stage').value = angle; $('plate').checked = plate;
  $('stageValue').textContent = `${angle}°`;
  $('reading').textContent = measured === null ? '' : `${num(measured, 1)} µm`;
  $('zoomIn').ariaLabel = t('zoomIn'); $('zoomOut').ariaLabel = t('zoomOut');
  field.classList.toggle('measuring', ruling());
  field.ariaLabel = `${t(mode === 'V' ? 'fieldBoth' : 'fieldOne')} ${t('view_' + view)}`;
  if (view === 'polar') drawChart();
  paint();
}
function drawChart() { // the interference colours, to read a retardation from
  const c = $('chart'), wide = c.clientWidth || 600, max = 2400, g = c.getContext('2d'), k = devicePixelRatio;
  c.width = wide * k; c.height = 34 * k; g.scale(k, k);
  Micro.chart(300, max).forEach((rgb, i) => { g.fillStyle = `rgb(${rgb.map(Math.round)})`; g.fillRect((i * wide) / 300, 0, wide / 300 + 1, 16); });
  g.fillStyle = '#dfe8e0'; g.font = '12px "Segoe UI",system-ui,sans-serif';
  const step = wide < 420 ? 600 : 300;
  for (let nm = 0; nm <= max; nm += step) { const x = (nm / max) * wide; g.fillRect(Math.min(x, wide - 1), 16, 1, 4); g.textAlign = nm === 0 ? 'left' : nm === max ? 'right' : 'center'; g.fillText(nm === max ? `${num(nm)} nm` : num(nm), x, 32); }
}
let later = 0;
$('stage').oninput = () => { angle = Number($('stage').value); $('stageValue').textContent = `${angle}°`; if (!later) later = requestAnimationFrame(() => { later = 0; rough = true; paint(); rough = false; }); };
$('stage').onchange = () => { cancelAnimationFrame(later); later = 0; paint(); };
$('plate').onchange = () => { plate = $('plate').checked; paint(); };
$('ruler').checked = true;
$('ruler').onchange = () => { from = null; renderBench(); };
$('zoomIn').onclick = () => look.to(look.zoom * 1.4);
$('zoomOut').onclick = () => look.to(look.zoom / 1.4);
$('zoomAll').onclick = () => { look.zoom = 1; look.keep(); paint(); };
const stepKnown = (by) => { known = (known + by + Exercise.KNOWN) % Exercise.KNOWN; look.line = null; measured = null; renderBench(); };
$('knownPrev').onclick = () => stepKnown(-1);
$('knownNext').onclick = () => stepKnown(1);
new ResizeObserver(() => { if (ex) renderBench(); }).observe(field);

// ---------- the form ----------
const cell = (...kids) => el('div', { className: 'cell' }, ...kids.filter(Boolean));
const title = (key) => el('h2', {}, t(key));
const say = (text, className = '') => el('p', { className }, text);
const verdict = (ok, right, wrong) => say(ok ? right : wrong, ok ? 'good' : 'bad');
function choices(prefix, keys, given, right, pick, extra = '') {
  return el('div', { className: `answers ${extra}` }, ...keys.map((k) => el('button', { type: 'button', onclick: () => pick(k), disabled: given !== undefined, className: given === undefined ? '' : k === right ? 'right' : k === given ? 'wrong' : '' }, t(prefix + k))));
}
// One question with buttons: name is the key of the answer, and also of the result.
function question(step, name, prefix, keys, right, why, hint, extra) {
  const given = a[name];
  return cell(title('ask_' + name), hint && say(hint, 'dim'), choices(prefix, keys, given, right, (k) => { a[name] = k; a.step = step + 1; record(name, k === right); if (name === 'type' || name === 'group') record(prefix + right, k === right); render(); }, extra),
    given !== undefined && verdict(given === right, t('right'), t('itIs', { x: t(prefix + right) })), given !== undefined && why && say(why));
}
function formH() {
  const out = [], done = a.step > 0;
  const input = (id) => el('input', { type: 'number', id, min: 0, max: 400, step: 'any', disabled: done, value: a[id] ?? '', oninput: (e) => { a[id] = e.target.value === '' ? undefined : Number(e.target.value); ratio(); } });
  const use = (id) => el('button', { type: 'button', disabled: done || measured === null, onclick: () => { a[id] = Math.round(measured * 10) / 10; render(); } }, t('useReading'));
  const live = el('p', { className: 'dim' }), check = el('button', { type: 'button', className: 'act', onclick: () => { a.index = a.medullaWidth / a.shaftWidth; finish(); } }, t('check'));
  const value = () => (a.medullaWidth > 0 && a.shaftWidth > 0 ? a.medullaWidth / a.shaftWidth : null);
  const ratio = () => { const v = value(); live.textContent = v === null ? '' : t('ratio', { v: num(v) }); check.disabled = v === null || v > 1; };
  const finish = () => { a.step = 1; a.indexRight = Exercise.scoreIndex(ex, a.index); record('index', a.indexRight); render(); };
  ratio();
  out.push(cell(title('ask_index'), say(t('indexHow'), 'dim'),
    el('div', { className: 'widths' }, el('label', { htmlFor: 'medullaWidth' }, t('medullaWidth')), input('medullaWidth'), use('medullaWidth'), el('label', { htmlFor: 'shaftWidth' }, t('shaftWidth')), input('shaftWidth'), use('shaftWidth')), live,
    !done && el('div', { className: 'row' }, check, el('button', { type: 'button', onclick: () => { a.index = null; finish(); } }, t('noMedulla'))),
    done && verdict(a.indexRight, t('right'), t('notRight')), done && say(t('medulla_' + (ex.f.medulla.type === 'none' ? 'none' : ex.f.medulla.cover < 0.4 ? 'trace' : ex.f.medulla.cover < 1 ? 'broken' : 'whole'), { v: num(ex.f.medulla.index) }))));
  if (a.step > 0) out.push(question(1, 'origin', 'o_', ['human', 'animal'], ex.human ? 'human' : 'animal', t(ex.human ? 'why_human' : 'why_animal')));
  if (a.step > 1) out.push(question(2, 'group', 'g_', ex.human ? Exercise.HUMAN : Exercise.ANIMAL, ex.group, t('why_' + ex.group), t(ex.human ? 'groupHuman' : 'groupAnimal')));
  if (a.step > 2 && ex.human) out.push(question(3, 'phase', 'r_', ['anagen', 'catagen', 'telogen'], ex.f.root, t('why_' + ex.f.root), t('phaseHow')));
  return out;
}
function formF() {
  const out = [question(0, 'band', 'b_', ['low', 'middle', 'high'], ex.band, t('bandWhy', { d: num(ex.f.d, 0), dn: num(Math.abs(ex.f.dn), 3), nm: num(Math.abs(ex.f.dn) * ex.f.d * 1000, 0) }), t('bandHow'), 'one')];
  if (a.step > 0) out.push(question(1, 'sign', 's_', ['positive', 'negative'], ex.sign, t(ex.sign === 'negative' ? 'signWhy_negative' : ex.band === 'high' ? 'signWhy_high' : 'signWhy_positive'), t('signHow')));
  if (a.step > 1) out.push(question(2, 'type', 'f_', Exercise.FIBRES, ex.f.type, t('why_' + ex.f.type)));
  return out;
}
function formV() {
  const list = Exercise.FEATURES[ex.kind], done = a.conclusion !== undefined, out = [];
  const row = (k) => {
    const given = a.features[k], pick = (value, text) => el('label', {}, el('input', { type: 'radio', name: k, checked: given === value, disabled: done, onchange: () => { a.features[k] = value; } }), el('span', {}, t(text)));
    const ok = given === undefined ? null : Exercise.scoreFeature(ex, k, given), truth = ex.key[k];
    return el('div', {}, el('span', {}, t('c_' + k)), el('fieldset', { ariaLabel: t('c_' + k) }, pick(false, 'alike'), pick(true, 'differs')),
      ...(done && !ex.poor ? [say(truth === null ? t('notScored') : `${given === undefined ? '' : t(ok ? 'right' : 'notRight') + ' '}${t(truth ? 'keyDiffers' : 'keyAlike')}`, truth === null || given === undefined ? 'dim' : ok ? 'good' : 'bad')] : []));
  };
  out.push(cell(title(ex.kind === 'hair' ? 'ask_hairs' : 'ask_fibres'), say(t('compareHow'), 'dim'), el('div', { className: 'features' }, ...list.map(row))));
  out.push(cell(title('ask_conclusion'), choices('k_', ['associated', 'none', 'excluded'], a.conclusion, ex.truth, (k) => {
    a.conclusion = k;
    const s = Exercise.scoreConclusion(ex, k);
    record('conclusion', s === 'right');
    if (s === 'wrong') record(k === 'associated' ? 'falseLink' : 'falseExclusion', false);
    for (const [c, d] of Object.entries(a.features)) { const r = Exercise.scoreFeature(ex, c, d); if (r !== null) record('features', r); }
    render();
  }, 'one'), done && say(t('v_' + Exercise.scoreConclusion(ex, a.conclusion)), { right: 'good', careful: 'warn', wrong: 'bad' }[Exercise.scoreConclusion(ex, a.conclusion)]),
  done && say(t(ex.poor ? 'truth_poor' : ex.truth === 'excluded' ? 'truth_excluded' : ex.alike ? 'truth_alike' : 'truth_same', { list: ex.changed.map((c) => t('c_' + c).toLowerCase()).join(', ') })), done && say(t('meaning_' + ex.kind), 'dim')));
  return out;
}

function renderResults() {
  const all = recall('results', {}), rows = ['index', 'origin', 'group', 'phase', 'band', 'sign', 'type', 'features', 'conclusion', ...[...Exercise.HUMAN, ...Exercise.ANIMAL].map((g) => 'g_' + g), ...Exercise.FIBRES.map((f) => 'f_' + f)].filter((k) => all[k]);
  $('results').replaceChildren(...(rows.length ? rows.map((k) => el('tr', {}, el('th', { scope: 'row' }, t(/^[gf]_/.test(k) ? k : 'n_' + k)), el('td', {}, t('ofTotal', { n: all[k][1], total: all[k][0] })))) : [el('tr', {}, el('td', {}, t('noResults')))]),
    ...['falseLink', 'falseExclusion'].filter((k) => all[k]).map((k) => el('tr', {}, el('th', { scope: 'row' }, t('n_' + k)), el('td', {}, num(all[k][0])))));
  $('clear').hidden = !rows.length;
  showProgress($('results'), rows.filter((k) => !/^[gf]_/.test(k)).map((k) => [...bothNames('n_' + k), all[k][1], all[k][0]])); // the kinds of hair and fibre are in the totals already
}
function renderTask() {
  // The form is built again after every answer: keep the keyboard where it was.
  const all = () => [...$('task').querySelectorAll('button, input')], held = all().indexOf(document.activeElement);
  $('task').replaceChildren(...{ H: formH, F: formF, V: formV }[mode]());
  if (held >= 0) (all().slice(held).find((b) => !b.disabled) ?? $('next')).focus();
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const [id, key] of [['how', 'controls'], ['sources', 'sources']]) $(id).replaceChildren(...TEXT[lang][key].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  $('status').textContent = message ? t(message) : '';
  if (!ex) return;
  $('code').value = ex.code;
  renderBench();
  renderTask();
  renderResults();
}
document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t(message); }
};
$('next').onclick = () => { fresh(); $('sheet').scrollTop = 0; };
start();
$('clear').onclick = () => { remember('results', {}); renderResults(); };
fresh();
