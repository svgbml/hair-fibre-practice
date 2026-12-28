'use strict';
// Turns a code such as H2-4821 into an exercise, and scores the answers. No screen in here.
// H = recognise a hair, F = recognise a fibre, V = comparison; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { random } = Micro;
  function parse(text) {
    const m = /^\s*([HFV])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

  // ---------- hairs ----------
  const HUMAN = ['head', 'pubic', 'beard', 'limb'], ANIMAL = ['cat', 'dog', 'rabbit', 'deer', 'cattle'];
  const TONES = { brown: [0.62, 0.95, 1.35], red: [0.3, 0.9, 1.45], grey: [0.95, 1.05, 1.15] };
  const M = (type, index, cover = 1) => ({ type, index: type === 'none' ? 0 : index, cover });
  // `clear` keeps out the combinations that even an examiner could not place.
  function hair(group, rnd, seed) {
    const b = rnd.between, f = { kind: 'hair', group, human: HUMAN.includes(group), n: Math.floor(rnd() * 1e6), seed, vary: 0.02, bend: 0.12, turn: b(-0.12, 0.12), stain: [0.03, 0.06, 0.14], glow: [0, 0, 0], ovoid: 0, fusi: rnd.pick([0, 0, 3]), section: 'round',
      tone: rnd.pick([TONES.brown, TONES.brown, TONES.red]), pigment: { density: b(0.25, 0.9), size: b(0.35, 0.6), spread: rnd.pick(['even', 'cuticle', 'clumped']) }, cuticle: b(1.5, 3.5), scales: { type: 'imbricate', space: b(6, 9) }, medulla: M('none') };
    const own = {
      head: () => ({ d: b(62, 90), section: rnd.pick(['round', 'oval']), medulla: rnd.pick([M('none'), M('amorphous', b(0.12, 0.24), 0.3), M('amorphous', b(0.14, 0.26), 0.62), M('amorphous', b(0.14, 0.28))]) }),
      pubic: () => ({ d: b(82, 108), section: 'oval', vary: 0.26, bend: 0.4, medulla: M('amorphous', b(0.2, 0.3), rnd.pick([0.62, 1])) }),
      beard: () => ({ d: b(120, 155), section: 'triangle', vary: 0.07, medulla: M('amorphous', b(0.25, 0.32)) }),
      limb: () => ({ d: b(36, 52), bend: 0.55, pigment: { ...f.pigment, spread: 'even', size: 0.6, density: b(0.15, 0.5) }, medulla: M('amorphous', b(0.2, 0.3), rnd.pick([0.3, 0.62])) }),
      cat: () => ({ d: b(24, 38), medulla: M('ladder1', b(0.56, 0.7)), scales: { type: 'spinous', space: b(13, 17) }, pigment: { density: b(0.1, 0.45), size: 0.4, spread: 'medulla' }, cuticle: 1.2 }),
      dog: () => ({ d: b(66, 100), medulla: M('vacuole', b(0.5, 0.68)), pigment: { density: b(0.3, 0.8), size: b(0.6, 0.9), spread: 'medulla' }, ovoid: rnd.pick([0, 4]) }),
      rabbit: () => ({ d: b(80, 120), section: 'flat', medulla: M('ladder4', b(0.72, 0.84)), pigment: { density: b(0.1, 0.4), size: 0.4, spread: 'medulla' }, cuticle: 1.5 }),
      deer: () => ({ d: b(240, 300), vary: 0.01, medulla: M('lattice', 0.95), scales: { type: 'imbricate', space: b(17, 22) }, pigment: { density: b(0.02, 0.12), size: 0.5, spread: 'even' }, cuticle: 2.5 }),
      cattle: () => ({ d: b(90, 140), medulla: M('amorphous', b(0.5, 0.62)), pigment: { density: b(0.35, 0.9), size: b(0.7, 0.9), spread: 'medulla' }, ovoid: b(9, 15) }),
    }[group]();
    Object.assign(f, own);
    f.root = f.human ? rnd.pick(['anagen', 'catagen', 'telogen']) : group === 'rabbit' ? null : group;
    return f;
  }

  // ---------- fibres ----------
  // dn is the double refraction. Polyester, nylon, viscose, cotton and wool follow the sources in text.js; the other numbers are our own.
  const FIBRES = ['cotton', 'flax', 'wool', 'silk', 'polyester', 'nylon', 'acrylic', 'viscose'];
  const NATURAL = ['cotton', 'flax', 'wool', 'silk'];
  const band = (dn) => (Math.abs(dn) <= 0.015 ? 'low' : Math.abs(dn) < 0.1 ? 'middle' : 'high');
  function dye(rnd) { // absorption of red, green and blue
    const c = rnd.pick([[1.5, 0.7, 0.12], [0.1, 1.1, 0.85], [1.3, 0.3, 0.9], [0.9, 0.95, 0.75], [0.12, 0.45, 1.3], [0.7, 1.2, 0.3]]), k = rnd.between(0.55, 1);
    return c.map((x) => x * k * rnd.between(0.9, 1.1));
  }
  function fibre(type, rnd, seed, coloured) {
    const b = rnd.between, lustre = () => rnd.pick([0, 0.35, 1]);
    const f = { kind: 'fibre', type, tone: [0, 0, 0], n: Math.floor(rnd() * 1e6), seed, vary: 0.015, bend: 0.5, turn: b(0, 6), spiral: 0, delustre: 0, stain: coloured ? dye(rnd) : [0.02, 0.03, 0.06], glow: rnd.pick([[0.02, 0.05, 0.28], [0.05, 0.3, 0.12], [0.3, 0.12, 0.03]]) };
    return Object.assign(f, {
      cotton: () => ({ d: b(17, 23), dn: 0.046, section: 'ribbon', turn: 0, spiral: 0.35, bend: 1.2, vary: 0.05 }),
      flax: () => ({ d: b(15, 22), dn: 0.06, section: 'polygon', spiral: 0.1, vary: 0.05, bend: 0.2 }),
      wool: () => ({ d: b(21, 34), dn: 0.01, section: 'round', scales: b(9, 13), vary: 0.05 }),
      silk: () => ({ d: b(11, 15), dn: 0.053, section: 'triangle', vary: 0.07 }),
      polyester: () => ({ d: b(13, 20), dn: 0.188, section: rnd.pick(['round', 'round', 'trilobal']), delustre: lustre() }),
      nylon: () => rnd.chance(0.5) ? { d: b(16, 22), dn: 0.063, section: 'round', delustre: lustre() } : { d: b(34, 46), dn: 0.063, section: 'trilobal', delustre: rnd.pick([0, 0.35]) },
      acrylic: () => ({ d: b(16, 24), dn: -0.004, section: rnd.pick(['dogbone', 'bean']), turn: b(-0.12, 0.12), delustre: lustre() }),
      viscose: () => ({ d: b(14, 21), dn: 0.02, section: 'serrated', delustre: lustre() }),
    }[type]());
  }

  // ---------- comparison ----------
  const FEATURES = { hair: ['colour', 'pigment', 'medulla', 'cuticle', 'diameter', 'section'], fibre: ['colour', 'diameter', 'section', 'delustre', 'polar', 'glow'] };
  const VIEWS = { hair: ['light', 'section'], fibre: ['light', 'section', 'polar', 'uv'] };
  const KNOWN = 5;
  // Another hair or fibre from the same source: a little different, as in reality.
  function sibling(f, rnd, seed, k = 1) {
    const w = f.kind === 'hair' ? 0.06 : 0.025, near = (x, by = w) => x * (1 + k * rnd.between(-by, by));
    const g = { ...f, seed, n: Math.floor(rnd() * 1e6), d: near(f.d), turn: f.turn + rnd.between(-0.08, 0.08), stain: f.stain.map((x) => near(x, 0.03)) };
    if (f.kind === 'hair') { g.pigment = { ...f.pigment, density: near(f.pigment.density, 0.1) }; g.medulla = { ...f.medulla, index: near(f.medulla.index, 0.08) }; g.cuticle = near(f.cuticle, 0.05); }
    return g;
  }
  // Changes one feature by an amount that is larger than the variation within a source.
  function change(f, what, level, rnd) {
    const k = [1.65, 1.45, 1.32][level - 1], up = (x, lo, hi) => (x * k > hi || (x / k > lo && rnd.chance(0.5)) ? x / k : x * k);
    if (what === 'diameter') f.d = f.kind === 'hair' ? up(f.d, 40, 118) : up(f.d, 11, 60);
    if (what === 'section') f.turn = rnd.between(-0.1, 0.1);
    if (what === 'section') f.section = f.kind === 'hair' ? (f.section === 'round' ? (level === 3 ? 'oval' : 'flat') : 'round') : rnd.pick({ trilobal: ['round', 'dogbone'], round: ['trilobal', 'serrated'], dogbone: ['round', 'trilobal'], bean: ['trilobal', 'round'], serrated: ['round', 'trilobal'] }[f.section]);
    if (what === 'delustre') f.delustre = f.delustre ? 0 : [1, 0.8, 0.5][level - 1];
    if (what === 'polar') { f.dn = Math.abs(f.dn) > 0.1 ? 0.063 : Math.abs(f.dn) > 0.03 ? rnd.pick([0.188, 0.012]) : 0.063; }
    if (what === 'glow') f.glow = f.glow[1] > 0.2 ? [0.02, 0.05, 0.28] : f.glow[0] > 0.2 ? [0.05, 0.3, 0.12] : level === 3 ? [0.02, 0.17, 0.26] : [0.3, 0.12, 0.03];
    if (what === 'cuticle') f.cuticle = f.cuticle > 3 ? f.cuticle / (k + 0.4) : f.cuticle * (k + 0.4);
    if (what === 'medulla') f.medulla = f.medulla.type === 'none' || f.medulla.cover < 0.5 ? M('amorphous', 0.24) : f.medulla.cover < 1 || level < 3 ? M('none') : M('amorphous', 0.22, 0.3);
    if (what === 'pigment') { f.pigment = { ...f.pigment, spread: { even: 'clumped', cuticle: 'medulla', clumped: 'cuticle', medulla: 'cuticle' }[f.pigment.spread], density: Math.max(0.5, f.pigment.density) }; }
    if (what === 'colour') {
      if (f.kind === 'hair') { if (f.pigment.density > 0.45) f.pigment = { ...f.pigment, density: f.pigment.density / (k + 0.6) }; else f.pigment = { ...f.pigment, density: f.pigment.density * (k + 0.7) }; } else { const by = [0.6, 0.42, 0.3][level - 1], a = rnd.pick([0, 1, 2]); f.stain = f.stain.map((x, i) => Math.max(0.05, i === a ? x + by : x - by / 2)); }
    }
  }
  // Features that change along with another one, so that nobody can be asked to call them the same.
  const DRAGS = { hair: { colour: ['pigment'], pigment: ['colour'], medulla: ['colour'], section: ['diameter'] }, fibre: { diameter: ['polar', 'colour'], section: ['polar', 'diameter', 'colour'], colour: ['polar'] } };

  function comparison(code, level, rnd) {
    const kind = rnd.pick(['hair', 'fibre']);
    const source = kind === 'hair' ? hair('head', rnd, code) : fibre(rnd.pick(['polyester', 'nylon', 'acrylic', 'viscose']), rnd, code, true);
    source.bend = 0.05; // so that both halves meet in the middle
    if (kind === 'hair') { if (source.pigment.density < 0.3) source.pigment.density += 0.15; }
    // What the questioned one is: from the source, from elsewhere with a visible difference, from elsewhere but alike, or too poor to say.
    const p = rnd(), poorShare = [0.1, 0.15, 0.2][level - 1];
    const poor = p < poorShare, different = !poor && p < poorShare + 0.42, alike = !poor && !different && rnd.chance(0.3);
    const other = { ...source }, changed = [];
    if (different) {
      const list = [...FEATURES[kind]], wanted = [3, 2, 1][level - 1];
      while (changed.length < wanted) { const c = list.splice(Math.floor(rnd() * list.length), 1)[0]; if (!changed.some((x) => DRAGS[kind][x]?.includes(c) || DRAGS[kind][c]?.includes(x))) { change(other, c, level, rnd); changed.push(c); } if (!list.length) break; }
    }
    const questioned = sibling(other, rnd, `${code} questioned`, 0.5), known = Array.from({ length: KNOWN }, (_, i) => sibling(source, rnd, `${code} known ${i}`));
    const dragged = new Set(changed.flatMap((c) => DRAGS[kind][c] ?? []));
    // true = different, false = no difference beyond the variation, null = not scored
    const key = Object.fromEntries(FEATURES[kind].map((c) => [c, poor || (dragged.has(c) && !changed.includes(c)) ? null : changed.includes(c)]));
    const truth = poor ? 'none' : different ? 'excluded' : 'associated';
    return { kind, questioned, known, key, changed, poor, truth, same: poor ? null : !different && !alike, alike };
  }

  function build(code) {
    const { mode, level } = parse(code), rnd = random(`exercise ${code}`), ex = { code, mode, level };
    if (mode === 'H') {
      const f = hair(rnd.chance(0.5) ? rnd.pick(HUMAN) : rnd.pick(ANIMAL), rnd, code);
      return { ...ex, f, group: f.group, human: f.human, views: ['light', 'cast', 'section', 'root'].filter((v) => v !== 'root' || f.root) };
    }
    if (mode === 'F') {
      const f = fibre(rnd.pick(FIBRES), rnd, code, false);
      return { ...ex, f, band: band(f.dn), sign: f.dn > 0 ? 'positive' : 'negative', views: ['light', 'polar', 'section'] };
    }
    const c = comparison(code, level, rnd);
    return { ...ex, ...c, views: c.poor ? ['light'] : VIEWS[c.kind] };
  }

  // ---------- magnification ----------
  const OBJECTIVES = [[5, 0.45], [10, 0.9], [20, 1.8], [40, 3.6], [63, 5.67], [100, 9]]; // objective and pixels per µm
  const objective = (d, most) => OBJECTIVES.filter(([, p]) => d * p <= most).pop() ?? OBJECTIVES[0];
  // The same magnification for everything that is shown side by side.
  function lens(ex, view) {
    const all = ex.mode === 'V' ? [ex.questioned, ...ex.known] : [ex.f], d = Math.max(...all.map((f) => f.d));
    return view === 'root' ? objective(d, 135) : view === 'section' ? objective(d, ex.mode === 'V' ? 330 : ex.mode === 'H' ? 480 : 260) : objective(d, 270);
  }
  // One picture: which is 'f', 'questioned' or the number of the known one.
  function draw(ex, view, which = 'f', { angle = 0, plate = false, w = 800, h = 800, scale = 1 } = {}) {
    w *= scale; h *= scale;
    const f = which === 'f' ? ex.f : which === 'questioned' ? ex.questioned : ex.known[which], ppu = lens(ex, view)[1] * scale, poor = ex.poor && which === 'questioned';
    if (view === 'section') {
      const spots = f.kind === 'hair' || ex.mode === 'V' ? [[0, 0, 0]] : [[-0.2, -0.17, 1], [0.18, -0.2, 2], [0, 0.17, 3]];
      return Micro.section(spots.map(([x, y, k]) => ({ f, x: w * (0.5 + x), y: h * (0.5 + y), turn: f.type === 'cotton' && !k ? 0 : f.turn + k * 1.3 })), { w, h, ppu, level: ex.level });
    }
    return Micro.picture(f, view, { w, h, ppu, level: ex.level, angle, plate, poor });
  }

  // ---------- scores ----------
  const REACH = 0.1; // our own choice: a measured medullary index counts within 0.10
  // value is null for "no medulla or only traces". With traces, both that answer and a good measurement count.
  const scoreIndex = (ex, value) => (value === null ? ex.f.medulla.type === 'none' || ex.f.medulla.cover < 0.4 : ex.f.medulla.type !== 'none' && Math.abs(value - ex.f.medulla.index) <= REACH);
  // 'right', 'careful' (nothing wrong is claimed, but more could be said) or 'wrong'.
  const scoreConclusion = (ex, c) => (c === ex.truth ? 'right' : c === 'none' ? 'careful' : 'wrong');
  const scoreFeature = (ex, what, different) => (ex.key[what] === null ? null : ex.key[what] === different);
  return { HUMAN, ANIMAL, FIBRES, NATURAL, FEATURES, KNOWN, REACH, parse, newCode, build, lens, draw, hair, fibre, band, scoreIndex, scoreConclusion, scoreFeature };
})();
globalThis.Exercise = Exercise;
