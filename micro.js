'use strict';
// Draws invented hairs and fibres as seen through a microscope. No screen in here: every function returns plain RGBA pixels.
// Sizes are in µm; ppu is the number of pixels per µm. v runs across the hair or fibre from -1 (one edge) to 1 (other edge).
const Micro = (() => {
  // ---------- chance and noise that are the same on every computer ----------
  function random(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const r = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = 0; i < 4; i++) r();
    r.between = (a, b) => a + (b - a) * r();
    r.pick = (list) => list[Math.floor(r() * list.length)];
    r.chance = (p) => r() < p;
    return r;
  }
  const hash = (i, j, seed) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const ease = (t) => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  function noise(x, y, seed) { // smooth, from -1 to 1
    const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), w = ease(y - j);
    const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
    return 2 * (a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w) - 1;
  }
  const frac = (x) => x - Math.floor(x);

  // ---------- interference colours ----------
  // Colour matching functions: the fit of Wyman, Sloan and Shirley (2013).
  const bell = (x, m, a, b) => Math.exp(-0.5 * ((x - m) * (x < m ? a : b)) ** 2);
  const spectrum = [];
  for (let l = 390; l <= 710; l += 8) {
    const X = 1.056 * bell(l, 599.8, 0.0264, 0.0323) + 0.362 * bell(l, 442, 0.0624, 0.0374) - 0.065 * bell(l, 501.1, 0.049, 0.0382);
    const Y = 0.821 * bell(l, 568.8, 0.0213, 0.0247) + 0.286 * bell(l, 530.9, 0.0613, 0.0322), Z = 1.217 * bell(l, 437, 0.0845, 0.0278) + 0.681 * bell(l, 459, 0.0385, 0.0725);
    spectrum.push([l, 3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]);
  }
  const white = [1, 2, 3].map((k) => spectrum.reduce((s, p) => s + p[k], 0));
  const PLATE = 530; // nm, the full-wave plate
  // Light through polariser (0°), object (retardation nm, slow axis at angle), full-wave plate (slow axis at 45°) and analyser (90°).
  function interference(nm, angle, plate = false) {
    const S = Math.sin(2 * angle), C = Math.cos(2 * angle), out = [0, 0, 0];
    for (const [l, r, g, b] of spectrum) {
      const s1 = Math.sin((Math.PI * nm) / l), c1 = Math.cos((Math.PI * nm) / l);
      const s2 = plate ? Math.sin((Math.PI * PLATE) / l) : 0, c2 = plate ? Math.cos((Math.PI * PLATE) / l) : 1;
      const I = (s2 * s1 * C) ** 2 + (s2 * c1 + c2 * s1 * S) ** 2;
      out[0] += I * r; out[1] += I * g; out[2] += I * b;
    }
    return out.map((x, k) => clamp(x / white[k]));
  }
  const srgb = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  const LOW = -600, STEP = 6, SIZE = 1700;
  function table(angle, plate) { const t = new Float32Array(SIZE * 3); for (let i = 0; i < SIZE; i++) t.set(interference(LOW + i * STEP, angle, plate), i * 3); return t; }
  // The chart to read a retardation from: colours from 0 to `max` nm.
  const chart = (n, max) => Array.from({ length: n }, (_, i) => interference((i * max) / (n - 1), Math.PI / 4).map(srgb));

  // ---------- cross-sections ----------
  const SHAPES = {
    round: () => 1, oval: (a) => 0.72 / Math.hypot(0.72 * Math.cos(a), Math.sin(a)), flat: (a) => 0.5 / Math.hypot(0.5 * Math.cos(a), Math.sin(a)),
    triangle: (a) => 1 + 0.15 * Math.cos(3 * a), trilobal: (a) => 1 + 0.4 * Math.cos(3 * a), dogbone: (a) => 0.7 + 0.31 * Math.cos(2 * a),
    bean: (a) => 0.8 + 0.2 * Math.cos(2 * a) - 0.2 * Math.sin(a), serrated: (a) => 1 + 0.08 * Math.cos(9 * a) + 0.07 * Math.cos(5 * a + 1),
    ribbon: (a) => (0.36 / Math.hypot(0.36 * Math.cos(a), Math.sin(a))) * (1 - 0.18 * Math.max(0, Math.sin(a))),
    polygon: (a) => 0.35 + (0.65 * Math.cos(Math.PI / 5)) / Math.cos((((a % (0.4 * Math.PI)) + 0.4 * Math.PI) % (0.4 * Math.PI)) - Math.PI / 5),
  };
  // Outline with a width of 2, so that it can be multiplied by half the diameter; turn is how the fibre lies on the slide.
  // In a cross-section the piece can be turned (seen) without changing its size.
  function outline(shape, turn = 0, seen = turn) {
    const at = (by) => Array.from({ length: 180 }, (_, i) => { const a = (i * Math.PI) / 90, r = SHAPES[shape](a); return [r * Math.cos(a + by), r * Math.sin(a + by)]; });
    const x = at(turn).map((q) => q[0]), lo = Math.min(...x), hi = Math.max(...x), k = 2 / (hi - lo), off = seen === turn ? (lo + hi) / 2 : 0;
    return at(seen).map(([a, b]) => [(a - off) * k, b * k]);
  }
  // Thickness of the outline at each v, in halves of the diameter.
  const BINS = 64;
  function thickness(shape, turn) {
    const p = outline(shape, turn), out = new Float32Array(BINS + 1);
    for (let i = 0; i <= BINS; i++) {
      const v = clamp((2 * i) / BINS - 1, -0.995, 0.995), y = [];
      p.forEach((a, n) => { const b = p[(n + 1) % p.length]; if ((a[0] <= v) !== (b[0] <= v)) y.push(a[1] + ((v - a[0]) / (b[0] - a[0])) * (b[1] - a[1])); });
      y.sort((a, b) => a - b);
      for (let n = 0; n + 1 < y.length; n += 2) out[i] += y[n + 1] - y[n];
    }
    return out;
  }
  const STRIAE = { trilobal: [-0.28, 0.3], dogbone: [-0.22, 0.22], bean: [0.1], serrated: [-0.74, -0.42, -0.08, 0.27, 0.52, 0.8] };

  // ---------- one hair or fibre, unrolled: rows across, columns along ----------
  // neutral: dark whatever the colour (air, specks, lines); pigment: multiplied by the tone.
  function strip(f, ppu, length) {
    const nv = Math.max(24, Math.round(f.d * ppu)), ns = Math.ceil(length), neutral = new Float32Array(ns * nv), pigment = new Float32Array(ns * nv);
    const rnd = random(`strip ${f.seed}`), seed = f.n, r = f.d / 2;
    const splat = (to, s, v, a, b, amount, solid = false) => { // an ellipse of a by b µm at s (µm) and v
      const cx = s * ppu, cy = ((v + 1) / 2) * nv, A = Math.max(a * ppu, 0.7), B = Math.max(b * ppu, 0.7), k = Math.min(1, (a * ppu) / 0.7) * Math.min(1, (b * ppu) / 0.7), R = solid ? 1.2 : 2.2;
      for (let y = Math.max(0, Math.floor(cy - R * B)); y <= Math.min(nv - 1, cy + R * B); y++) for (let x = Math.max(0, Math.floor(cx - R * A)); x <= Math.min(ns - 1, cx + R * A); x++) {
        const q = ((x - cx) / A) ** 2 + ((y - cy) / B) ** 2;
        to[y * ns + x] += amount * k * (solid ? clamp((1.15 - q) * 4) : Math.exp(-q));
      }
    };
    const area = (length / ppu) * f.d;
    if (f.kind === 'hair') {
      const { type, index, cover } = f.medulla, inner = 1 - f.cuticle / r;
      if (type !== 'none') for (let y = 0; y < nv; y++) {
        const v = (2 * (y + 0.5)) / nv - 1;
        if (Math.abs(v) > index * 1.25 + 0.02) continue;
        for (let x = 0; x < ns; x++) neutral[y * ns + x] = medulla(type, index, cover, x / ppu, v, f.d, seed);
      }
      const p = f.pigment, count = Math.min(9000, Math.round(area * p.density * (0.09 / Math.max(p.size, 0.35) ** 1.3)));
      const place = () => { for (;;) { const v = rnd.between(-inner, inner), a = Math.abs(v) / inner, w = { even: 1, cuticle: 0.06 + a ** 3, medulla: (1 - a) ** 1.6 }[p.spread] ?? 1; if (rnd() < w) return v; } };
      if (p.spread === 'clumped') for (let i = 0; i < count / 14; i++) { const s = rnd() * length / ppu, v = place(); for (let k = 0; k < 14; k++) splat(pigment, s + rnd.between(-2.6, 2.6), clamp(v + rnd.between(-1.3, 1.3) / r, -inner, inner), p.size, p.size * 0.6, 0.75); }
      else for (let i = 0; i < count; i++) splat(pigment, rnd() * length / ppu, place(), p.size * 1.5, p.size * 0.6, 0.75);
      for (let i = Math.round((area / 9000) * f.ovoid); i > 0; i--) splat(neutral, rnd() * length / ppu, place(), rnd.between(2, 3.4), rnd.between(1.5, 2.2), 1.5, true);
      for (let i = Math.round((area / 9000) * f.fusi); i > 0; i--) splat(neutral, rnd() * length / ppu, place(), rnd.between(3.5, 7), 0.55, 0.8);
    } else {
      for (let i = Math.round(area * 0.2 * f.delustre); i > 0; i--) splat(neutral, rnd() * length / ppu, rnd.between(-0.95, 0.95), 0.42, 0.36, 1.1);
      const line = (at, amount, wide) => { for (let y = 0; y < nv; y++) { const v = (2 * (y + 0.5)) / nv - 1; for (let x = 0; x < ns; x++) { const c = at(x / ppu); if (c !== null) neutral[y * ns + x] += amount * Math.exp(-((((v - c) * r) / wide) ** 2)); } } };
      for (const v of STRIAE[f.section] ?? []) line((s) => v + 0.02 * noise(s / 60, v * 9, seed), 0.32, 0.55);
      if (f.type === 'cotton') for (const v of [-0.3, 0.3]) line((s) => v + 0.07 * noise(s / 14, v * 9, seed), 0.3, 0.7);
      if (f.type === 'flax') {
        for (const v of [-0.07, 0.07]) line((s) => v + 0.02 * noise(s / 30, 1, seed), 0.35, 0.4);
        for (let s = rnd.between(5, 25); s < length / ppu; s += rnd.between(16, 48)) { // dislocations: X, I or V marks across the fibre
          const tilt = rnd.pick([[0], [0.5, -0.5], [0.45], [-0.45]]);
          for (const t of tilt) for (let k = -20; k <= 20; k++) splat(neutral, s + (t * k * r) / 20, k / 20.5, 0.55, 0.45, 0.4);
        }
      }
      if (f.type === 'wool') for (let y = 0; y < nv; y++) { const v = (2 * (y + 0.5)) / nv - 1; for (let x = 0; x < ns; x++) { const q = frac(scale('imbricate', f.scales, x / ppu, v, f.d, seed)); neutral[y * ns + x] += 0.38 * Math.exp(-(((q * f.scales) / 0.8) ** 2)); } }
    }
    return { neutral, pigment, ns, nv };
  }
  function medulla(type, index, cover, s, v, d, seed) {
    const w = index * d, a = Math.abs(v) / index, rough = 1 + 0.1 * noise(s / (w * 0.6 + 2), v > 0 ? 7 : 3, seed), inside = clamp((rough - a) * w * 0.45);
    if (!inside) return 0;
    if (type === 'amorphous') {
      const period = d * 1.6, tip = cover >= 1 ? 1 : (cover / 2 - Math.abs(frac(s / period + 0.22 * noise(s / period / 1.7, 1, seed) + hash(seed, 1, 1)) - 0.5)) * period; // µm from the end of a piece
      const taper = cover >= 1 ? 1 : clamp((rough * Math.sqrt(clamp(tip / (w * 0.8))) - a) * w * 0.45);
      return inside * taper * (1.25 + 0.55 * noise(s / 2.6 + v * d * 0.13, (v * d) / 3 - s * 0.17, seed));
    }
    if (type === 'vacuole') return inside * (0.95 + 0.9 * clamp(1.6 * noise(s / (d * 0.09) + v * 5, v * 6 - s / (d * 0.12), seed) + 1.1 * noise(s / (d * 0.05) - v * 8, v * 8 + s / (d * 0.07), seed + 1) + 0.3));
    if (type === 'lattice') { // round cells packed like a honeycomb: dark walls, lighter cells
      const c = d / 10, y = (v * d) / 2 / (c * 0.866), j = Math.round(y);
      let near = 9, next = 9;
      for (let k = j - 1; k <= j + 1; k++) { const x = s / c - (k & 1) / 2, i = Math.round(x); for (const m of [i - 1, i, i + 1]) { const q = Math.hypot(x - m + 0.16 * (hash(m, k, seed) - 0.5), (y - k) * 0.866 + 0.16 * (hash(k, m, seed) - 0.5)); if (q < near) { next = near; near = q; } else if (q < next) next = q; } }
      return inside * (0.35 + 1.1 * clamp(1 - (next - near) * 4.5));
    }
    const rows = type === 'ladder1' ? 1 : 4, pitch = rows === 1 ? w * 0.62 : (w / rows) * 0.95, at = ((v / index + 1) / 2) * rows, row = clamp(Math.floor(at), 0, rows - 1);
    const x = frac(s / pitch + (row & 1) / 2 + 0.08 * noise(s / pitch, row, seed)), y = at - row, edge = Math.max(Math.abs(x - 0.5) * pitch, rows > 1 ? (Math.abs(y - 0.5) * w) / rows : 0) - (rows > 1 ? (pitch / 2) * 0.8 : pitch * 0.33);
    return inside * (0.18 + 1.35 * clamp(0.5 - edge * 1.4));
  }
  // The scales: a number that goes up by one at every scale edge.
  function scale(type, space, s, v, d, seed) {
    const across = (Math.asin(clamp(v, -1, 1)) * d) / 2; // µm along the curved surface
    if (type === 'coronal') return s / space + 0.1 * Math.sin((across / space) * 9) + 0.12 * noise(across / 9, s / 40, seed);
    if (type === 'spinous') { const w = space * 0.62, row = s / space, k = Math.floor(across / w); return row + 0.5 * (k & 1) + 0.55 * (1 - 2 * Math.abs(frac(across / w) - 0.5)) + 0.06 * noise(across / 5, s / 9, seed); }
    return s / space + 0.75 * noise(across / (space * 1.4), s / (space * 3), seed) + 0.22 * noise(across / (space * 0.45), s / (space * 2), seed + 3);
  }

  // ---------- a picture ----------
  const blank = (w, h) => ({ w, h, rgb: new Float32Array(w * h * 3) });
  function finish({ w, h, rgb }, { level = 1, seed = 1, focus = 0, dark = false }) {
    const soft = [0.12, 0.2, 0.28][level - 1] * (focus ? 1.7 : 1), out = new Uint8ClampedArray(w * h * 4);
    if (soft) for (let pass = 0; pass < (focus ? 7 : level); pass++) for (const step of [3, 3 * w]) { // light blur, first along rows and then along columns
      const old = rgb.slice();
      for (let i = step; i < rgb.length - step; i++) rgb[i] = old[i] * (1 - 2 * soft) + soft * (old[i - step] + old[i + step]);
    }
    const grain = [0.008, 0.013, 0.02][level - 1] * (dark ? 0.5 : 1);
    for (let i = 0, k = 0; i < rgb.length; i += 3, k += 4) { const g = grain * (hash(k, 5, seed) - 0.5) * 2; for (let c = 0; c < 3; c++) out[k + c] = srgb(clamp(rgb[i + c] + g)); out[k + 3] = 255; }
    return { w, h, data: out };
  }
  const LAMP = [0.9, 0.89, 0.83];
  // How the hair or fibre lies: half the diameter (µm) and the bend at place s.
  function radius(f, s) {
    let r = (f.d / 2) * (1 + f.vary * noise(s / (f.d * 1.5), 2, f.n));
    if (f.type === 'cotton') { const turn = s / (f.d * 1.5) + 1.5 * noise(s / (f.d * 6), 4, f.n); r *= 0.42 + 0.58 * Math.abs(Math.cos(turn)); }
    return r;
  }
  function root(f, s, end) { // the shape near the root: [half diameter as a share, does the hair still go on]; the end is at `end`
    const x = (end - s) / f.d; // distance to the end, in diameters
    if (x < 0) return 0;
    const cap = (long) => Math.sqrt(1 - (1 - clamp(x / long)) ** 2), hill = (at, wide) => Math.exp(-(((x - at) / wide) ** 2));
    return { telogen: () => (1 + 0.42 * hill(0.6, 0.5)) * cap(0.65), anagen: () => (1 + 0.3 * hill(0.2, 0.7)) * clamp(0.75 + x), catagen: () => (1 + 0.16 * hill(1.1, 0.5)) * cap(1.1),
      cat: () => (0.55 + 0.45 * ease(clamp(x / 1.8))) * cap(0.5), dog: () => (1 + 0.75 * hill(0.85, 0.42)) * clamp(x / 0.75) ** 0.8, deer: () => 0.2 + 0.8 * ease(clamp((x - 0.32) / 1.5)) + (x < 0.45 ? 0.2 * Math.sin((Math.PI * x) / 0.45) - 0.2 * (1 - cap(0.12)) : 0), cattle: () => (0.72 + 0.28 * ease(clamp(x / 1.8))) * cap(1) }[f.root]();
  }
  // view: 'light' (transmitted light), 'polar' (crossed polars), 'uv' (fluorescence), 'cast' (print of the scales) or 'root'.
  function picture(f, view, { w, h, ppu, level = 1, angle = 0, plate = false, poor = false }) {
    const pic = blank(w, h), { rgb } = pic, ca = Math.cos(angle), sa = Math.sin(angle), half = Math.hypot(w, h) / 2 + 4, seed = f.n;
    const dark = view === 'polar' || view === 'uv', cast = view === 'cast', atRoot = view === 'root';
    const st = cast ? null : strip(f, ppu, 2 * half), T = f.kind === 'fibre' && thickness(f.section, f.turn);
    const lut = view === 'polar' && [-1, 0, 1].map((k) => table(angle + k * f.spiral, plate)), empty = view === 'polar' && interference(0, angle, plate);
    const base = cast ? [0.56, 0.55, 0.5] : view === 'polar' ? empty.map((x) => x + 0.004) : view === 'uv' ? [0.004, 0.006, 0.02] : LAMP;
    const end = atRoot ? half / ppu + (0.23 * w) / ppu : 1e9, stub = poor ? (0.16 * w) / ppu : 1e9; // poor: only a short piece is left
    const R = [], bend = [], fray = f.root === 'cat';
    for (let i = 0; i <= 2 * half; i++) {
      const s = i / ppu;
      bend.push(ppu * f.bend * f.d * noise((s - half / ppu) / (f.d * 7) + 0.5, 6, seed));
      R.push(ppu * radius(f, s) * (atRoot ? root(f, s, end) : 1) * (cast || view === 'light' ? (f.scales?.type === 'spinous' ? 1 + 0.045 * (frac(s / f.scales.space) - 0.5) : 1) : 1));
    }
    const mid = bend[Math.floor(half)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2, py = -(y + 0.5 - h / 2), along = px * ca + py * sa, i = Math.floor(along + half), at = (y * w + x) * 3;
      const lamp = dark ? 1 : 1 - 0.1 * ((px * px + py * py) / (h * h / 4)) * 0.6 + 0.012 * noise(x / 90, y / 90, seed + 9);
      let c0 = base[0] * lamp, c1 = base[1] * lamp, c2 = base[2] * lamp;
      const t = -(-px * sa + py * ca) - (bend[i] - mid), r = R[i], s = (along + half) / ppu;
      let gone = 0;
      if (Math.abs(along / ppu + noise(t / 6, 3, seed) * 3) > stub) gone = 1;
      if (atRoot && !gone && (f.root === 'anagen' || f.root === 'catagen')) { // soft tissue around or behind the root
        const e = (end - s) / f.d, wide = f.root === 'anagen' ? ppu * f.d * (e > 2.6 ? 0 : 0.86 * Math.sqrt(clamp(2.6 - e)) * clamp(1.05 + e * 2.2)) : ppu * f.d * (e > 0.7 || e < -0.75 ? 0 : 0.3 * Math.sqrt(clamp((e + 0.75) / 0.4)));
        const q = Math.abs(t) / (wide * (1 + 0.12 * noise(s / 7, t > 0 ? 1 : 2, seed)) + 0.01);
        if (q < 1) { const k = (Math.abs(t) < r ? 0.35 : 1) * clamp((2.6 - e) * 0.9) * (0.2 + 0.18 * noise(s / 4, t / 9, seed) + 0.35 * Math.exp(-((((1 - q) * wide) / 3) ** 2))); c0 *= Math.exp(-0.5 * k); c1 *= Math.exp(-0.75 * k); c2 *= Math.exp(-1.05 * k); }
      }
      if (gone || r < 0.6) { rgb[at] = c0; rgb[at + 1] = c1; rgb[at + 2] = c2; continue; }
      const v = t / r, a = Math.abs(v), depth = (1 - a) * r; // depth: pixels inside the edge
      if (fray && atRoot && end - s < 0.8 * f.d && frac(v * 2.6 + 0.3 * noise(s / 9, 1, seed)) < 0.55 * (1 - (end - s) / (0.8 * f.d))) { rgb[at] = c0; rgb[at + 1] = c1; rgb[at + 2] = c2; continue; }
      if (depth < -3 * ppu ** 0.5) { rgb[at] = c0; rgb[at + 1] = c1; rgb[at + 2] = c2; continue; }
      if (cast) {
        if (a < 1) {
          const q = scale(f.scales.type, f.scales.space, s, v, f.d, seed), q2 = scale(f.scales.type, f.scales.space, s + 0.5 / ppu, v, f.d, seed), fq = frac(q);
          const edge = Math.floor(q) !== Math.floor(q2) ? 1 : 0, near = Math.exp(-fq * f.scales.space * 0.8), light = 1.12 - 0.3 * fq - 0.75 * near - 0.2 * edge + 0.16 * v - 0.4 * a ** 6 + 0.05 * noise(s / 1.5, v * 20, seed);
          c0 = 0.62 * light; c1 = 0.61 * light; c2 = 0.56 * light;
        } else { const k = 1 - 0.35 * Math.exp(depth / 3); c0 *= k; c1 *= k; c2 *= k; }
        rgb[at] = c0; rgb[at + 1] = c1; rgb[at + 2] = c2; continue;
      }
      const inside = clamp(depth + 0.5), rim = Math.exp(-((depth / (0.55 * ppu + 0.7)) ** 2));
      const cell = clamp(Math.floor(((v + 1) / 2) * st.nv), 0, st.nv - 1) * st.ns + clamp(i, 0, st.ns - 1);
      let neutral = st.neutral[cell], pigment = st.pigment[cell], thick = Math.sqrt(Math.max(0, 1 - v * v)), tone = f.tone, base2 = f.stain;
      if (f.kind === 'hair') {
        const e = atRoot ? (end - s) / f.d : 9;
        if (atRoot) { // most mature roots have little pigment and no medulla
          const keep = f.root === 'anagen' ? 1 : clamp((e - 0.7) / 1.1), core = f.root === 'cattle' || f.root === 'dog' || f.root === 'deer' ? clamp(e - 0.25) : f.root === 'anagen' ? clamp(e - 0.6) : clamp((e - 1.3) / 0.6);
          pigment *= f.root === 'dog' ? 1 : keep; neutral *= core;
        }
        const shell = clamp((1 - (f.cuticle * 2) / f.d - a) * r * 0.7); // 0 in the cuticle, 1 in the cortex
        pigment = shell * (pigment + f.pigment.density * (0.55 * thick + 0.12));
        neutral = neutral * shell + 0.28 * Math.exp(-((((1 - a) * r - f.cuticle * ppu) / (0.5 * ppu + 0.4)) ** 2));
      } else thick = T[Math.round(((clamp(v, -1, 1) + 1) / 2) * BINS)] / 2;
      if (view === 'light' || atRoot) {
        const flat = neutral + (0.95 * rim), lens = 1 + 0.05 * (1 - a * a) - 0.1 * a ** 4;
        for (let c = 0; c < 3; c++) {
          const od = pigment * tone[c] + base2[c] * thick + flat, bg = c === 0 ? c0 : c === 1 ? c1 : c2;
          rgb[at + c] = bg * (depth < 0 ? Math.exp(-0.95 * rim) : 1 - inside + inside * lens * Math.exp(-od));
        }
      } else if (view === 'polar') {
        const nm = f.dn * thick * (f.type === 'cotton' ? f.d : (2 * r) / ppu) * 1000, k = clamp((nm - LOW) / STEP, 0, SIZE - 2), n0 = Math.floor(k), mix = k - n0, side = f.spiral ? 1 + noise(s / 5, v * 2, seed) : 1, L0 = lut[Math.min(1, Math.floor(side))], L1 = lut[Math.min(1, Math.floor(side)) + 1], m = side - Math.min(1, Math.floor(side));
        for (let c = 0; c < 3; c++) {
          const lit = (1 - m) * (L0[n0 * 3 + c] * (1 - mix) + L0[n0 * 3 + 3 + c] * mix) + m * (L1[n0 * 3 + c] * (1 - mix) + L1[n0 * 3 + 3 + c] * mix);
          rgb[at + c] = base[c] * (1 - inside) + inside * (lit * Math.exp(-base2[c] * thick - 0.45 * neutral) + 0.05 * Math.min(1, neutral) + 0.05 * rim);
        }
      } else for (let c = 0; c < 3; c++) rgb[at + c] = base[c] + inside * (f.glow[c] * (0.25 + 0.75 * thick) * Math.exp(-0.3 * neutral) + 0.035 * rim);
    }
    if (!cast) dirt(pic, random(`dirt ${f.seed}`), (poor ? 26 : [2, 7, 13][level - 1]), ppu, dark);
    return finish(pic, { level: poor ? 3 : level, seed, focus: poor ? 1 : 0, dark });
  }
  function dirt({ w, h, rgb }, rnd, count, ppu, dark) {
    for (let n = 0; n < count; n++) {
      const cx = rnd() * w, cy = rnd() * h, r = rnd.between(0.8, 3.4) * Math.min(ppu, 3), bubble = rnd.chance(0.15), stretch = rnd.between(0.6, 1.6), R = bubble ? r * 2.6 : r;
      if (dark && bubble) continue;
      for (let y = Math.max(0, Math.floor(cy - R * 1.7)); y < Math.min(h, cy + R * 1.7); y++) for (let x = Math.max(0, Math.floor(cx - R * 1.7)); x < Math.min(w, cx + R * 1.7); x++) {
        const q = Math.hypot((x - cx) * (bubble ? 1 : stretch), y - cy) / R, i = (y * w + x) * 3;
        const k = bubble ? 1 - 0.85 * Math.exp(-(((q - 0.85) / 0.17) ** 2)) : 1 - 0.7 * clamp((1 - q + 0.35 * noise(x / 3, y / 3, n)) * 3);
        for (let c = 0; c < 3; c++) rgb[i + c] = dark ? rgb[i + c] + 0.12 * (1 - k) : rgb[i + c] * k;
      }
    }
  }
  // Cross-sections: a few cut fibres of the same kind, or one hair, seen end-on.
  function section(list, { w, h, ppu, level = 1 }) {
    const pic = blank(w, h), { rgb } = pic, seed = list[0].f.n;
    for (let i = 0; i < rgb.length; i++) rgb[i] = LAMP[i % 3] * (1 + 0.012 * noise((i / 3 % w) / 90, i / 3 / w / 90, seed));
    for (const { f, x: cx, y: cy, turn } of list) {
      const R = (f.d / 2) * ppu, p = outline(f.section, f.turn, turn), far = p.map(([a, b]) => [Math.atan2(b, a), Math.hypot(a, b)]).sort((a, b) => a[0] - b[0]), edge = (a) => { let k = far.findIndex((q) => q[0] > a); if (k <= 0) k = 0; const u = far[(k + 179) % 180], z = far[k], span = (z[0] - u[0] + 7 * Math.PI) % (2 * Math.PI) - Math.PI || 1e-6, m = clamp(((a - u[0] + 7 * Math.PI) % (2 * Math.PI) - Math.PI) / span); return u[1] + (z[1] - u[1]) * m; };
      const max = Math.max(...far.map((q) => q[1])) * R + 4, polar = Array.from({ length: 721 }, (_, k) => edge(-Math.PI + (k * Math.PI) / 360) * R);
      const dots = new Float32Array(w * h), rnd = random(`section ${f.seed}`);
      const dot = (u, a, size, amount) => { const e = polar[Math.round(((a + Math.PI) / Math.PI) * 360)] * u, X = cx + Math.cos(a) * e, Y = cy + Math.sin(a) * e, q = Math.max(size * ppu, 0.8); for (let y = Math.max(0, Math.floor(Y - 2 * q)); y <= Math.min(h - 1, Y + 2 * q); y++) for (let x = Math.max(0, Math.floor(X - 2 * q)); x <= Math.min(w - 1, X + 2 * q); x++) dots[y * w + x] += amount * Math.exp(-((x - X) ** 2 + (y - Y) ** 2) / q / q); };
      const inner = f.kind === 'hair' ? 1 - f.cuticle / (f.d / 2) : 0.95;
      if (f.kind === 'hair') { const n = Math.min(3500, Math.round(f.d * f.d * f.pigment.density * 0.13 / Math.max(f.pigment.size, 0.35) ** 1.3)); for (let k = 0; k < n; k++) { let u; do u = Math.sqrt(rnd()) * inner; while (rnd() > ({ cuticle: 0.05 + u ** 3, medulla: (1 - u) ** 1.4 }[f.pigment.spread] ?? 1)); const a = rnd.between(-Math.PI, Math.PI); for (let g = f.pigment.spread === 'clumped' ? 5 : 1; g > 0; g--) dot(clamp(u + (g - 1) * rnd.between(-0.6, 0.6) / f.d, 0, inner), clamp(a + ((g - 1) * rnd.between(-0.6, 0.6)) / (f.d * u + 1), -Math.PI, Math.PI), f.pigment.size * 0.8, f.pigment.spread === 'clumped' ? 0.5 : 0.7); } }
      else for (let k = Math.round(f.d * f.d * 0.12 * f.delustre); k > 0; k--) dot(Math.sqrt(rnd()) * inner, rnd.between(-Math.PI, Math.PI), 0.4, 0.9);
      const lumen = f.type === 'cotton' ? [0.62, 0.1] : f.type === 'flax' ? [0.14, 0.14] : null;
      for (let y = Math.max(0, Math.floor(cy - max)); y < Math.min(h, cy + max); y++) for (let x = Math.max(0, Math.floor(cx - max)); x < Math.min(w, cx + max); x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), e = polar[Math.round(((a + Math.PI) / Math.PI) * 360)], deep = e - d, i = (y * w + x) * 3;
        if (deep < -3) continue;
        const inside = clamp(deep + 0.5), rim = Math.exp(-((deep / (0.5 * ppu + 0.6)) ** 2)), u = d / e;
        let neutral = 0.9 * rim, pig = 0;
        if (f.kind === 'hair') {
          pig = dots[y * w + x] + f.pigment.density * 0.5 * clamp((inner - u) * e);
          neutral += 0.3 * Math.exp(-((((1 - u) * e - f.cuticle * ppu) / (0.5 * ppu + 0.4)) ** 2));
          if (f.medulla.type !== 'none' && (f.medulla.cover >= 0.5)) { const m = f.medulla.index * (1 + 0.12 * noise(1.3 * Math.cos(a) + 5, 1.3 * Math.sin(a) + 5, f.n)), k = clamp((m - u) * e * 0.6); if (f.medulla.type === 'lattice') neutral += k * medulla('lattice', 1, 1, dx / ppu + 500, (dy / ppu / f.d) * 2, f.d, f.n); else neutral += k * (1.3 + 0.4 * noise(dx / 5, dy / 5, f.n)); }
        } else {
          neutral += dots[y * w + x];
          if (lumen) { const X = Math.cos(turn) * dx + Math.sin(turn) * dy, Y = -Math.sin(turn) * dx + Math.cos(turn) * dy, q = Math.hypot(X / (lumen[0] * R), (Y + (f.type === 'cotton' ? 0.06 * R : 0)) / (lumen[1] * R)); neutral += 0.9 * Math.exp(-((((q - 1) * lumen[1] * R) / 1.6) ** 2)); }
        }
        for (let c = 0; c < 3; c++) rgb[i + c] *= deep < 0 ? Math.exp(-0.9 * rim) : 1 - inside + inside * Math.exp(-(pig * f.tone[c] + f.stain[c] * 0.7 + neutral + 0.04));
      }
    }
    dirt(pic, random(`dirt section ${list[0].f.seed}`), [1, 4, 8][level - 1], ppu, false);
    return finish(pic, { level, seed });
  }
  return { random, noise, interference, chart, thickness, radius, picture, section, PLATE, clamp };
})();
globalThis.Micro = Micro;
