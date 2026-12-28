// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'micro', 'exercise', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

// ---------- the pictures ----------
const light = (p, x, y) => { const i = (y * p.w + x) * 4; return p.data[i] + p.data[i + 1] + p.data[i + 2]; };

test('interference colours: dark at zero, and the plate shows the sign', () => {
  const q = Math.PI / 4, blue = (c) => c[2] - c[0];
  assert.ok(Math.max(...Micro.interference(0, q)) < 1e-9);
  assert.ok(Math.max(...Micro.interference(800, 0)) < 1e-9, 'extinction when parallel to the polariser');
  assert.ok(Math.min(...Micro.interference(200, q)) > 0.3, 'first-order white');
  const ground = Micro.interference(0, q, true);
  assert.ok(ground[1] < 0.1 && ground[0] > 0.1 && ground[2] > 0.1, 'the plate alone is magenta');
  assert.ok(blue(Micro.interference(100, q, true)) > blue(ground) + 0.2, 'positive turns blue');
  assert.ok(blue(Micro.interference(-100, q, true)) < blue(ground) - 0.2, 'negative turns yellow or orange');
  // The plate and a fibre at 45° add up to one retardation.
  Micro.interference(300, q, true).forEach((x, k) => assert.ok(Math.abs(x - Micro.interference(830, q)[k]) < 1e-9));
});

test('the drawn thickness is the thickness in the answer', () => {
  for (const code of ['H1-0001', 'H1-0002', 'H1-0003', 'H2-0004', 'F1-0005', 'F1-0007']) {
    const ex = Exercise.build(code), p = Exercise.draw(ex, 'light', 'f', { w: 240 }), ppu = Exercise.lens(ex, 'light')[1], widths = [];
    if (['pubic', 'beard'].includes(ex.group) || ex.f.type === 'cotton') continue; // these vary by design
    for (let x = 20; x < 220; x += 10) { const dark = []; for (let y = 60; y < 740; y++) if (light(p, x, y) < 0.92 * light(p, x, y < 400 ? 40 : 760)) dark.push(y); widths.push((dark.at(-1) - dark[0]) / ppu); }
    const middle = widths.sort((a, b) => a - b)[10];
    assert.ok(Math.abs(middle / ex.f.d - 1) < 0.12, `${code} ${ex.group ?? ex.f.type}: ${middle} instead of ${ex.f.d}`);
  }
});

test('the same code gives the same picture', () => {
  for (const code of ['H3-1234', 'V2-0013']) {
    const [p, q] = [0, 1].map(() => { const ex = Exercise.build(code); return Exercise.draw(ex, 'light', code[0] === 'V' ? 'questioned' : 'f', { w: 200, h: 200 }).data; });
    assert.deepEqual(p, q);
  }
});

// ---------- the exercises ----------
const many = (mode, n = 600) => Array.from({ length: n }, (_, i) => Exercise.build(`${mode}${1 + (i % 3)}-${String(i).padStart(4, '0')}`));

test('codes', () => {
  assert.equal(Exercise.parse(' h2 4821 ').code, 'H2-4821');
  for (const bad of ['H4-0001', 'X1-0001', 'H1-001', '']) assert.equal(Exercise.parse(bad), null);
});

test('hairs keep to the limit of a third, and every kind appears', () => {
  const list = many('H');
  assert.deepEqual([...new Set(list.map((e) => e.group))].sort(), [...Exercise.HUMAN, ...Exercise.ANIMAL].sort());
  for (const e of list) assert.ok(e.human ? e.f.medulla.index < 1 / 3 : e.f.medulla.index >= 0.5, e.code);
  const none = list.find((e) => e.f.medulla.type === 'none'), trace = list.find((e) => e.f.medulla.cover < 0.4), cat = list.find((e) => e.group === 'cat');
  assert.ok(Exercise.scoreIndex(none, null) && !Exercise.scoreIndex(none, 0.2));
  assert.ok(Exercise.scoreIndex(trace, null) && Exercise.scoreIndex(trace, trace.f.medulla.index));
  assert.ok(!Exercise.scoreIndex(cat, null) && Exercise.scoreIndex(cat, cat.f.medulla.index + 0.09) && !Exercise.scoreIndex(cat, 0.2));
});

test('fibres: class and sign follow from the birefringence', () => {
  const list = many('F');
  assert.deepEqual([...new Set(list.map((e) => e.f.type))].sort(), [...Exercise.FIBRES].sort());
  const of = (type) => { const e = list.find((x) => x.f.type === type); return [e.band, e.sign]; };
  assert.deepEqual(['polyester', 'nylon', 'viscose', 'acrylic', 'wool'].map(of), [['high', 'positive'], ['middle', 'positive'], ['middle', 'positive'], ['low', 'negative'], ['low', 'positive']]);
  for (const e of list) assert.ok(!Exercise.NATURAL.includes(e.f.type) || e.f.delustre === 0, 'no delustrant in natural fibres');
});

test('comparisons: a scored difference is outside the known range, everything else is within reach', () => {
  const list = many('V', 1500), share = (f) => list.filter(f).length / list.length;
  for (const e of list) {
    const of = (get) => { const k = e.known.map(get); return [get(e.questioned), Math.min(...k), Math.max(...k)]; };
    const [d, lo, hi] = of((f) => f.d), [c, clo, chi] = of((f) => f.cuticle ?? 1), [n] = of((f) => Math.abs(f.dn ?? 0));
    if (e.key.diameter === true) assert.ok(d < lo * 0.88 || d > hi * 1.12, `${e.code}: ${d} in ${lo}-${hi}`);
    if (e.key.diameter === false) assert.ok(d > lo * 0.86 && d < hi * 1.14, e.code);
    if (e.key.cuticle === true) assert.ok(c < clo * 0.75 || c > chi * 1.25, e.code);
    if (e.key.polar === true) assert.ok(Math.max(n, Math.abs(e.known[0].dn)) / Math.max(0.004, Math.min(n, Math.abs(e.known[0].dn))) > 2.5, e.code);
    if (e.truth === 'excluded') assert.ok(e.changed.length > 0 && e.changed.every((k) => e.key[k] === true), e.code); else assert.ok(!Object.values(e.key).includes(true), e.code);
    if (e.poor) assert.ok(Object.values(e.key).every((k) => k === null));
  }
  assert.ok(share((e) => e.truth === 'excluded') > 0.35 && share((e) => e.truth === 'associated') > 0.35 && share((e) => e.poor) > 0.1);
  assert.ok(share((e) => e.alike) > 0.05, 'sometimes another source looks the same');
  const e = list.find((x) => x.alike);
  assert.deepEqual(['associated', 'none', 'excluded'].map((c) => Exercise.scoreConclusion(e, c)), ['right', 'careful', 'wrong']);
  assert.equal(Exercise.scoreConclusion(list.find((x) => x.poor), 'associated'), 'wrong');
});

test('every answer and every view has a text', () => {
  const E = Exercise, keys = [...[...E.HUMAN, ...E.ANIMAL].flatMap((g) => ['g_' + g, 'why_' + g]), ...E.FIBRES.flatMap((f) => ['f_' + f, 'why_' + f]), ...[...E.FEATURES.hair, ...E.FEATURES.fibre].map((c) => 'c_' + c),
    ...['light', 'cast', 'section', 'root', 'polar', 'uv'].map((v) => 'view_' + v), ...['anagen', 'catagen', 'telogen'].flatMap((r) => ['r_' + r, 'why_' + r])];
  for (const k of keys) assert.ok(TEXT.nl[k], k);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
