// The paper the town is cut from: solid shapes, pen lines and ink outlines, packed for the graphics card. No page and no canvas here, so it can also run in a worker.
export const INK = "#1f1a14";
/* The paints of the town. */
export const C = {
  cream: "#fff3e6", white: "#fffdf8", orange: "#e85d04", salmon: "#f4a48e", pink: "#f9a8ec", yellow: "#ffd45e", blue: "#a9cbff", navy: "#23468f", green: "#4f9d69", red: "#d8402f", plum: "#8a2f5c", lilac: "#c9b4f5", sky: "#6f9df0",
  tile: "#e2673a", tile2: "#c9522a", tile3: "#ee8355", terra: "#cf5a2c", sand: "#ffe2b8", stone: "#f3dfc4", stone2: "#e4c9a6", soil: "#6b4226",
  leaf: "#4f9d69", leaf2: "#3b8257", leaf3: "#82c98d", wood: "#d99a5b", wood2: "#b97a41", bark: "#96603a", bread: "#e6a653", crust: "#c77f33",
  brass: "#f2b632", iron: "#35496e", steel: "#c6d0e4", glass: "#3d5b9c", glow: "#fff0c2",
};
/** The same paint, darker (k < 1) or closer to white (k > 1). */
export const tone = (h, k) => "#" + [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1)).toString(16).padStart(2, "0"); }).join("");
const PLAIN = 0;
export const GLASS = 1, LAMP = 2, SEA = 3, LINE = 4, ROOM = 5, GOODS = 6, DOOR = 7; // what a surface is made of; the shader reads it from the fourth colour byte
export const GROW = 2.5; // the longest outline step that fits a byte
const TAU = Math.PI * 2, COLOURS = new Map();
const rgb = (h) => { let c = COLOURS.get(h); if (!c) { const v = parseInt(h.slice(1), 16); COLOURS.set(h, c = [v >> 16, (v >> 8) & 255, v & 255]); } return c; };
/** The same as three numbers up to 1. */
export const unit = (h) => rgb(h).map((v) => v / 255);

export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => a + (b - a) * t;
/** The same "random" numbers on every visit: the town never changes its mind. */
export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- Flat outlines ---------- */
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const round = (n, rx, ry = rx, cx = 0, cy = 0, from = 0, to = TAU) => { const open = to - from < TAU - 1e-6, m = open ? n : n - 1; return Array.from({ length: m + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }); };
/** A rectangle with round corners; `r` is one radius or [bottom left, bottom right, top right, top left]. */
export const soft = (x0, x1, y0, y1, r, n) => { const R = Array.isArray(r) ? r : [r, r, r, r]; return [[x0, y0, 1, 1, Math.PI], [x1, y0, -1, 1, Math.PI * 1.5], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, Math.PI / 2]].flatMap(([x, y, sx, sy, a], i) => (R[i] ? round(n, R[i], R[i], x + sx * R[i], y + sy * R[i], a, a + Math.PI / 2) : [[x, y]])); };
/** A door or a window with a curved top that rises by `h`. */
export const arch = (x0, x1, y0, y1, h, n) => [[x0, y0], [x1, y0], ...round(n, (x1 - x0) / 2, h, (x0 + x1) / 2, y1 - h, 0, Math.PI)];
const area = (p) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s; };
const ccw = (p) => (area(p) < 0 ? [...p].reverse() : p);
/** Of an outline: the normal of every side and, for every corner, the step that moves both of its sides out by one. */
const sides = (p) => {
  const n = p.length, N = p.map((a, i) => { const b = p[(i + 1) % n], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; });
  return { N, G: N.map((g, i) => { const e = N[(i + n - 1) % n], d = Math.max(0.4, 1 + e[0] * g[0] + e[1] * g[1]); return [(e[0] + g[0]) / d, (e[1] + g[1]) / d]; }) };
};
/** Any outline without holes cut into triangles. */
const cut = (p) => {
  const n = p.length, turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), T = [];
  if (p.every((b, i) => turn(p[(i + n - 1) % n], b, p[(i + 1) % n]) > -1e-9)) { for (let i = 1; i + 1 < n; i++) T.push(0, i, i + 1); return T; }
  const left = p.map((_, i) => i);
  for (let guard = 0; left.length > 3 && guard < 400; guard++) {
    const m = left.length, i = left.findIndex((b, q) => { const a = left[(q + m - 1) % m], c = left[(q + 1) % m]; return turn(p[a], p[b], p[c]) > 1e-9 && !left.some((o) => o !== a && o !== b && o !== c && turn(p[a], p[b], p[o]) >= 0 && turn(p[b], p[c], p[o]) >= 0 && turn(p[c], p[a], p[o]) >= 0); });
    if (i < 0) break;
    T.push(left[(i + m - 1) % m], left[i], left[(i + 1) % m]); left.splice(i, 1);
  }
  return T.concat(left.slice(0, 3));
};

/* ---------- The kit ---------- */
const KINDS = ["solid", "quiet", "edge", "line"];
// Rectangular profiles have the same normals and triangulation at every size.
const square = rect(0, 1, 0, 1);
const boxProfile = { ...sides(square), triangles: cut(square) };

export const kit = (capacity = 1 << 16, layout) => {
  // Write directly into the 24-byte WebGL layout. The three views share the same storage.
  let n = 0, P, A, C;
  const allocate = (capacity) => {
    const buffer = new ArrayBuffer(capacity * 24);
    const bytes = new Uint8Array(buffer);
    if (C) bytes.set(C);
    P = new Float32Array(buffer);
    A = new Int8Array(buffer, 12);
    C = bytes;
  };
  allocate(capacity);
  // m: where things stand now, three rows of a turn and then the shift
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], size = 1, pen = 1, wind = null, light = 0, fine = 0, airy = false, indoors = false, mode = "ink", now = null, wall = null, warp = null;
  const chunks = [];
  /* A chunk is what is shown or skipped as a whole. `solid` is drawn and casts a shadow, `quiet` is only drawn, `edge` is the ink outline, `line` holds pen lines. Each has three lists: always shown, only from nearby, only from afar. */
  // The worker writes straight into draw order. Letter outlines and unbuilt
  // scenes have no known lengths, so collect their triangles as before.
  const starts = new Map();
  let total = 0;
  if (layout) {
    for (const name of layout.names) starts.set(name, []);
    layout.counts.forEach((triangles, j) => {
      starts.get(layout.names[j % layout.names.length]).push(total);
      total += triangles * 3;
    });
  }
  const indices = layout && new Uint32Array(total);
  const chunk = (name) => {
    const part = { name, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
    KINDS.forEach((kind, j) => { part[kind] = layout ? starts.get(name).slice(j * 3, j * 3 + 3) : [[], [], []]; });
    return part;
  };
  const emit = indices ? (list, level, a, b, c) => {
    let at = list[level];
    indices[at++] = a; indices[at++] = b; indices[at++] = c;
    list[level] = at;
  } : (list, level, a, b, c) => list[level].push(a, b, c);
  const byte = (v) => (v > 127 ? 127 : v < -127 ? -127 : Math.round(v));
  const put = (x, y, z, a, b, c, d, e, f, col, k) => {
    if (n * 6 === P.length) allocate(n * 2);
    if (warp) [x, y, z] = warp(x, y, z);
    if (indoors && k === PLAIN) k = GOODS;
    const i = n * 6, j = n * 24, o = j + 20, q = 127 / size, g = (pen * 127) / GROW / size;
    let X = m[0] * x + m[1] * y + m[2] * z + m[9], Y = m[3] * x + m[4] * y + m[5] * z + m[10], Z = m[6] * x + m[7] * y + m[8] * z + m[11], u = m[0] * d + m[1] * e + m[2] * f, v = m[3] * d + m[4] * e + m[5] * f, w = m[6] * d + m[7] * e + m[8] * f;
    if (wall && (mode === "ink" || mode === "hull")) { const [r, s] = wall, h = r[0] * X + r[1] * Y + r[2] * Z - s; if (h > -0.08 && h < 0.03) { const l = Math.max(0, 0.005 - h), k = Math.min(0, r[0] * u + r[1] * v + r[2] * w); X += r[0] * l; Y += r[1] * l; Z += r[2] * l; u -= r[0] * k; v -= r[1] * k; w -= r[2] * k; } }
    P[i] = X; P[i + 1] = Y; P[i + 2] = Z;
    A[j] = byte((m[0] * a + m[1] * b + m[2] * c) * q); A[j + 1] = byte((m[3] * a + m[4] * b + m[5] * c) * q); A[j + 2] = byte((m[6] * a + m[7] * b + m[8] * c) * q); A[j + 3] = fine === 1 ? 127 : 0;
    A[j + 4] = byte(u * g); A[j + 5] = byte(v * g); A[j + 6] = byte(w * g);
    // The shader shares one byte between the night lighting of glass/interiors and wind on other materials.
    A[j + 7] = k === GLASS || k >= ROOM ? light : wind ? byte(wind(x, y, z) * 127) : 0;
    const h = rgb(col); C[o] = h[0]; C[o + 1] = h[1]; C[o + 2] = h[2]; C[o + 3] = k;
    const { lo, hi } = now; if (X < lo[0]) lo[0] = X; if (X > hi[0]) hi[0] = X; if (Y < lo[1]) lo[1] = Y; if (Y > hi[1]) hi[1] = Y; if (Z < lo[2]) lo[2] = Z; if (Z > hi[2]) hi[2] = Z;
    return n++;
  };
  /** Whatever the order of the corners, the face looks along its normal. */
  const tri = (a, b, c) => {
    const i = a * 6, j = b * 6, k = c * 6, x = P[j] - P[i], y = P[j + 1] - P[i + 1], z = P[j + 2] - P[i + 2], u = P[k] - P[i], v = P[k + 1] - P[i + 1], w = P[k + 2] - P[i + 2], g = y * w - z * v, h = z * u - x * w, q = x * v - y * u;
    if (g * g + h * h + q * q < 1e-14) return;
    const s = g * (A[a * 24] + A[b * 24] + A[c * 24]) + h * (A[a * 24 + 1] + A[b * 24 + 1] + A[c * 24 + 1]) + q * (A[a * 24 + 2] + A[b * 24 + 2] + A[c * 24 + 2]), l = fine;
    if (s < 0) { const swap = b; b = c; c = swap; }
    if (mode === "ink" || mode === "bare") emit(airy ? now.quiet : now.solid, l, a, b, c);
    else if (mode === "quiet" || mode === "line") emit(now[mode], l, a, b, c);
    if (mode === "ink" || mode === "hull") emit(now.edge, l, a, b, c);
  };
  const four = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  /** A piece of a pen line: it has no width until the shader gives it one. */
  const band = (a, b, c, d) => { emit(now.line, fine, a, b, c); emit(now.line, fine, a, c, d); };
  // a flat outline is laid into the plane across its axis: for x it is (z, y), for y (x, z), for z (x, y)
  const lay = { x: (u, v, w, a, b, c, d, e, f, col, k) => put(w, v, u, c, b, a, f, e, d, col, k), y: (u, v, w, a, b, c, d, e, f, col, k) => put(u, w, v, a, c, b, d, f, e, col, k), z: put };

  const t = {
    put, four, band,
    /** An outline pulled along an axis from `a` to `b`. `smooth`: neighbouring sides that barely turn are shaded as one curve. `back`: is the far end closed. */
    pull(axis, shape, a, b, c, { k = PLAIN, smooth = false, back = true, front = true } = {}, profile) {
      const p = profile ? shape : ccw(shape), l = p.length, { N, G } = profile ?? sides(p), at = lay[axis], T = profile?.triangles ?? cut(p);
      for (const [w, s, on] of [[a, -1, back], [b, 1, front]]) { if (!on) continue; const o = n; for (let i = 0; i < l; i++) at(p[i][0], p[i][1], w, 0, 0, s, G[i][0], G[i][1], s, c, k); for (let i = 0; i < T.length; i += 3) tri(o + T[i], o + T[i + 1], o + T[i + 2]); }
      for (let i = 0; i < l; i++) {
        const j = (i + 1) % l, q = p[i], r = p[j]; let e = N[i], f = N[i];
        if (smooth) { const h = N[(i + l - 1) % l], g = N[j]; if (h[0] * e[0] + h[1] * e[1] > 0.6) e = [h[0] + e[0], h[1] + e[1]]; if (g[0] * f[0] + g[1] * f[1] > 0.6) f = [g[0] + f[0], g[1] + f[1]]; const x = Math.hypot(...e), y = Math.hypot(...f); e = [e[0] / x, e[1] / x]; f = [f[0] / y, f[1] / y]; }
        four(at(q[0], q[1], a, e[0], e[1], 0, G[i][0], G[i][1], -1, c, k), at(r[0], r[1], a, f[0], f[1], 0, G[j][0], G[j][1], -1, c, k), at(r[0], r[1], b, f[0], f[1], 0, G[j][0], G[j][1], 1, c, k), at(q[0], q[1], b, e[0], e[1], 0, G[i][0], G[i][1], 1, c, k));
      }
    },
    box(x0, x1, y0, y1, z0, z1, c, o) { t.pull("z", rect(x0, x1, y0, y1), z0, z1, c, o, x1 > x0 && y1 > y0 ? boxProfile : undefined); },
    /** Like `pull`, with the edges of both ends rounded by `r`: car bodies, cushions, suitcases. */
    puffy(axis, shape, a, b, r, c, { k = PLAIN, n: q = 3 } = {}) {
      const p = ccw(shape), l = p.length, { N, G } = sides(p), at = lay[axis], T = cut(p), R = [];
      for (let i = 0; i <= q; i++) { const e = ((1 - i / q) * Math.PI) / 2; R.push([a + r - Math.sin(e) * r, r * (1 - Math.cos(e)), Math.cos(e), -Math.sin(e)]); }
      for (let i = 0; i <= q; i++) { const e = ((i / q) * Math.PI) / 2; R.push([b - r + Math.sin(e) * r, r * (1 - Math.cos(e)), Math.cos(e), Math.sin(e)]); }
      const turnOf = (i, j) => { const [x, y] = N[i], [u, v] = N[j]; if (x * u + y * v < 0.6) return N[i]; const d = Math.hypot(x + u, y + v); return [(x + u) / d, (y + v) / d]; };
      const dotAt = (i, e, [w, d, u, v]) => at(p[i][0] - G[i][0] * d, p[i][1] - G[i][1] * d, w, e[0] * u, e[1] * u, v, G[i][0] * Math.max(u, 0.4), G[i][1] * Math.max(u, 0.4), v, c, k);
      for (let i = 0; i < l; i++) { const j = (i + 1) % l, e = turnOf(i, (i + l - 1) % l), f = turnOf(i, j); for (let s = 0; s + 1 < R.length; s++) four(dotAt(i, e, R[s]), dotAt(j, f, R[s]), dotAt(j, f, R[s + 1]), dotAt(i, e, R[s + 1])); }
      for (const [w, s] of [[a, -1], [b, 1]]) { const o = n; for (let i = 0; i < l; i++) at(p[i][0] - G[i][0] * r, p[i][1] - G[i][1] * r, w, 0, 0, s, G[i][0] * 0.4, G[i][1] * 0.4, s, c, k); for (let i = 0; i < T.length; i += 3) tri(o + T[i], o + T[i + 1], o + T[i + 2]); }
    },
    /** A frame: the outline `outer` with the hole `inner`, both with the same number of corners. */
    rim(axis, outer, inner, a, b, c, { k = PLAIN, back = false } = {}) {
      const p = ccw(outer), q = ccw(inner), l = p.length, o = sides(p), i = sides(q), at = lay[axis];
      for (const [w, s, on] of [[a, -1, back], [b, 1, true]]) { if (!on) continue; const f = n; for (let e = 0; e < l; e++) { at(p[e][0], p[e][1], w, 0, 0, s, o.G[e][0], o.G[e][1], s, c, k); at(q[e][0], q[e][1], w, 0, 0, s, -i.G[e][0], -i.G[e][1], s, c, k); } for (let e = 0; e < l; e++) { const g = (e + 1) % l; four(f + e * 2, f + g * 2, f + g * 2 + 1, f + e * 2 + 1); } }
      for (const [r, S, d] of [[p, o, 1], [q, i, -1]]) for (let e = 0; e < l; e++) { const g = (e + 1) % l, N = S.N[e], G = S.G; four(at(r[e][0], r[e][1], a, N[0] * d, N[1] * d, 0, G[e][0] * d, G[e][1] * d, -1, c, k), at(r[g][0], r[g][1], a, N[0] * d, N[1] * d, 0, G[g][0] * d, G[g][1] * d, -1, c, k), at(r[g][0], r[g][1], b, N[0] * d, N[1] * d, 0, G[g][0] * d, G[g][1] * d, 1, c, k), at(r[e][0], r[e][1], b, N[0] * d, N[1] * d, 0, G[e][0] * d, G[e][1] * d, 1, c, k)); }
    },
    /** A line of ink round something that hangs on a wall. It grows outwards like an outline, so it keeps its weight at any distance. */
    trace(axis, shape, w, weight = 1, s = 1, c = INK) {
      const p = ccw(shape), l = p.length, { G } = sides(p), at = lay[axis], o = n;
      for (let i = 0; i < l; i++) for (const g of [0, weight]) at(p[i][0], p[i][1], w, 0, 0, s, G[i][0] * g, G[i][1] * g, 0, c, LINE);
      for (let i = 0; i < l; i++) { const j = (i + 1) % l; band(o + i * 2, o + j * 2, o + j * 2 + 1, o + i * 2 + 1); }
    },
    /** A pen line along `path` in the plane across `axis`. */
    stroke(axis, path, w, weight = 0.2, { loop = false, s = 1, c = INK } = {}) {
      const l = path.length, at = lay[axis], o = n;
      for (let i = 0; i < l; i++) {
        const a = path[loop ? (i + l - 1) % l : Math.max(0, i - 1)], p = path[i], b = path[loop ? (i + 1) % l : Math.min(l - 1, i + 1)];
        const side = (q, r) => { const x = r[0] - q[0], y = r[1] - q[1], d = Math.hypot(x, y); return d < 1e-9 ? null : [y / d, -x / d]; }, e = side(a, p) ?? side(p, b), f = side(p, b) ?? e, d = Math.max(0.5, 1 + e[0] * f[0] + e[1] * f[1]), g = [((e[0] + f[0]) / d) * weight, ((e[1] + f[1]) / d) * weight];
        at(p[0], p[1], w, 0, 0, s, g[0], g[1], 0, c, LINE); at(p[0], p[1], w, 0, 0, s, -g[0], -g[1], 0, c, LINE);
      }
      for (let i = 0; i + 1 < l + (loop ? 1 : 0); i++) { const j = (i + 1) % l; band(o + i * 2, o + j * 2, o + j * 2 + 1, o + i * 2 + 1); }
    },
    /** Something flat that hangs on the wall z = a and stands out to z = b, with its line round it. */
    plate(shape, a, b, c, { k = PLAIN, weight = 1, smooth = false } = {}) { t.trace("z", shape, a + 0.006, weight); t.bare(() => t.pull("z", shape, a, b, c, { k, back: false, smooth })); },
    /** One flat face. `p`: corners in order, `g`: its normal. */
    face(p, g, c, k = PLAIN) { const o = n; for (const q of p) put(q[0], q[1], q[2], g[0], g[1], g[2], 0, 0, 0, c, k); for (let i = 1; i + 1 < p.length; i++) tri(o, o + i, o + i + 1); },
    /** A turned shape: [[radius, y], ...] from the bottom up around (x, z). `sx`, `sz` squeeze it. */
    turned(x, z, prof, c, { n: q = 20, smooth = false, k = PLAIN, sx = 1, sz = 1, from = 0 } = {}) {
      const S = [], M = [], l = prof.length;
      for (let i = 0; i + 1 < l; i++) { const a = prof[i + 1][1] - prof[i][1], b = prof[i][0] - prof[i + 1][0], d = Math.hypot(a, b) || 1; S.push([a / d, b / d]); }
      for (let i = 0; i < l; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(l - 2, i)], d = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; M.push([(a[0] + b[0]) / d, (a[1] + b[1]) / d]); }
      // All copies of a pole must expand to the same point or the ink splits into spikes.
      if (prof[0][0] === 0) M[0] = [0, -1];
      if (prof[l - 1][0] === 0) M[l - 1] = [0, 1];
      const ring = (i, v) => { const o = n, [r, y] = prof[i], g = M[i]; for (let j = 0; j < q; j++) { const a = from + (j / q) * TAU, X = Math.cos(a), Z = Math.sin(a), e = Math.hypot((v[0] * X) / sx, v[1], (v[0] * Z) / sz) || 1, f = Math.hypot((g[0] * X) / sx, g[1], (g[0] * Z) / sz) || 1; put(x + r * X * sx, y, z + r * Z * sz, (v[0] * X) / sx / e, v[1] / e, (v[0] * Z) / sz / e, ((g[0] * X) / sx / f) * 1.15, (g[1] / f) * 1.15, ((g[0] * Z) / sz / f) * 1.15, c, k); } return o; };
      // Adjacent smooth faces share both position and normal along the common ring.
      let previous;
      for (let i = 0; i + 1 < l; i++) {
        const a = smooth && i ? previous : ring(i, smooth ? M[i] : S[i]);
        const b = ring(i + 1, smooth ? M[i + 1] : S[i]);
        previous = b;
        for (let j = 0; j < q; j++) {
          const h = (j + 1) % q;
          four(a + j, a + h, b + h, b + j);
        }
      }
    },
    ball(x, y, z, r, c, { sy = 1, n: q = 14, rows = 8, ...o } = {}) { t.turned(x, z, Array.from({ length: rows + 1 }, (_, i) => { const a = (i / rows - 0.5) * Math.PI; return [i % rows ? Math.cos(a) * r : 0, y + Math.sin(a) * r * sy]; }), c, { n: q, smooth: true, ...o }); },
    /** An upright post between two heights. */
    post(x, z, r, y0, y1, c, o) { t.turned(x, z, [[r, y0], [r, y1], [0, y1]], c, { n: 10, ...o }); },
    /** A pipe or a rope along a path. `r`: one radius or a function of the way along it, 0..1. */
    tube(path, r, c, { n: q = 7, k = PLAIN, loop = false, caps = false } = {}) {
      const l = path.length, R = typeof r === "function" ? r : () => r, o = n; let u = null;
      const dirs = path.map((p, i) => norm(less(path[loop ? (i + 1) % l : Math.min(l - 1, i + 1)], path[loop ? (i + l - 1) % l : Math.max(0, i - 1)])));
      path.forEach((p, i) => {
        const d = dirs[i]; u = u ? norm(less(u, d.map((v) => v * dot(u, d)))) : norm(cross(Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], d)); const v = cross(d, u), w = R(l > 1 ? i / (l - 1) : 0);
        for (let j = 0; j < q; j++) { const a = (j / q) * TAU, X = Math.cos(a), Y = Math.sin(a), e = [u[0] * X + v[0] * Y, u[1] * X + v[1] * Y, u[2] * X + v[2] * Y]; put(p[0] + e[0] * w, p[1] + e[1] * w, p[2] + e[2] * w, e[0], e[1], e[2], e[0], e[1], e[2], c, k); }
      });
      for (let i = 0; i + 1 < l + (loop ? 1 : 0); i++) for (let j = 0; j < q; j++) { const g = ((i + 1) % l) * q, h = (j + 1) % q; four(o + i * q + j, o + i * q + h, o + g + h, o + g + j); }
      if (caps && !loop) for (const [i, s] of [[0, -1], [l - 1, 1]]) { const d = dirs[i].map((v) => v * s), f = n; for (let j = 0; j < q; j++) { const a = (o + i * q + j) * 6; const inv = t.back(P[a], P[a + 1], P[a + 2]); put(...inv, ...d, ...d, c, k); } for (let j = 1; j + 1 < q; j++) tri(f, f + j, f + j + 1); }
    },
    /** A skin over rings of points, all of one length: hulls, sails, cloth. `loop`: is every ring closed. */
    skin(rings, c, { k = PLAIN, smooth = true, loop = true, caps = false } = {}) {
      const l = rings.length, q = rings[0].length, s = loop ? q : q - 1, F = [], mid = [0, 0, 0]; for (const r of rings) for (const p of r) for (let i = 0; i < 3; i++) mid[i] += p[i] / l / q;
      let out = 0;
      for (let i = 0; i + 1 < l; i++) { F.push([]); for (let j = 0; j < s; j++) { const a = rings[i][j], b = rings[i][(j + 1) % q], d = rings[i + 1][(j + 1) % q], e = rings[i + 1][j], g = norm(cross(less(d, a), less(e, b))); F[i].push(g); out += dot(g, less(a, mid)); } }
      const flip = out < 0 ? -1 : 1, N = rings.map((r, i) => r.map((_, j) => { const g = [0, 0, 0]; for (const y of [i - 1, i]) for (const x of [j - 1, j]) { const f = F[y]?.[loop ? (x + q) % q : x]; if (f) for (let e = 0; e < 3; e++) g[e] += f[e] * flip; } return norm(g); }));
      for (let i = 0; i + 1 < l; i++) for (let j = 0; j < s; j++) {
        const h = (j + 1) % q, g = F[i][j], v = (y, x) => { const p = rings[y][x], e = N[y][x], f = smooth ? e : g.map((o) => o * flip); return put(p[0], p[1], p[2], f[0], f[1], f[2], e[0] * 1.1, e[1] * 1.1, e[2] * 1.1, c, k); };
        four(v(i, j), v(i, h), v(i + 1, h), v(i + 1, j));
      }
      if (caps) for (const [i, e] of [[0, 1], [l - 1, l - 2]]) { const g = norm(less(rings[i][0], rings[e][0])); let w = norm(cross(less(rings[i][1], rings[i][0]), less(rings[i][Math.floor(q / 2) + 1] ?? rings[i][2], rings[i][0]))); if (dot(w, g) < 0) w = w.map((o) => -o); const f = n; rings[i].forEach((p, j) => put(...p, ...w, ...N[i][j].map((o, x) => o * 0.8 + w[x] * 0.8), c, k)); for (let j = 1; j + 1 < q; j++) tri(f, f + j, f + j + 1); }
    },

    /* How the shapes made inside are drawn. */
    bare(fn) { const was = mode; if (mode === "ink") mode = "bare"; fn(); mode = was; }, // without an outline
    quiet(fn) { const was = mode; mode = "quiet"; fn(); mode = was; }, // without an outline and without a shadow
    hull(fn) { const was = mode; mode = "hull"; fn(); mode = was; }, // an outline alone
    fine(fn) { const was = fine; fine = 1; fn(); fine = was; }, // shown only from nearby
    far(fn) { const was = fine; fine = 2; fn(); fine = was; }, // shown only from afar, instead of something fine
    airy(fn) { const was = airy; airy = true; fn(); airy = was; }, // without a shadow: ropes, flags and clothes, whose shadows look like cracks in a wall
    pen(w, fn) { const was = pen; pen = w; fn(); pen = was; }, // the weight of the outline
    /** Things that hang on the wall z = 0 of the present place: their outline lies on the wall instead of sinking into it. */
    mount(fn) { const was = wall, q = norm([m[2], m[5], m[8]]); wall = [q, q[0] * m[9] + q[1] * m[10] + q[2] * m[11]]; fn(); wall = was; },
    /** `f(x, y, z)` moves every point of the shapes made inside: nothing that grows is quite round. */
    warp(f, fn) { const was = warp; warp = f; fn(); warp = was; },
    light(value, fn) { const was = light; light = byte(value * 127); fn(); light = was; },
    /** Things that stand in a shop: at night the lamps of the room light them, not the street. A shop that is not `lit` stays dark. */
    indoors(fn, lit = true) { const was = indoors; indoors = true; t.light(lit ? 0.06 : -0.5, fn); indoors = was; },
    /** `f(x, y, z)`, 0..1: how much of the wind every point of the shape takes. */
    wind(f, fn) { const was = wind; wind = f; fn(); wind = was; },
    /** Shapes made inside `fn` stand at a place of their own; `ry`, `rx`, `rz` turn them, `s` scales them. */
    at([x, y, z], { rx = 0, ry = 0, rz = 0, s = 1 } = {}, fn) {
      const was = m, old = size, a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
      const r = [(c * e + d * b * f) * s, (-c * f + d * b * e) * s, d * a * s, a * f * s, a * e * s, -b * s, (-d * e + c * b * f) * s, (d * f + c * b * e) * s, c * a * s];
      m = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = was[i * 3] * r[j] + was[i * 3 + 1] * r[3 + j] + was[i * 3 + 2] * r[6 + j];
      const p = [x, y, z]; for (let i = 0; i < 3; i++) m[9 + i] = was[i * 3] * p[0] + was[i * 3 + 1] * p[1] + was[i * 3 + 2] * p[2] + was[9 + i];
      size *= s; fn(); m = was; size = old;
    },
    /** From the place of the shape to the town, and back. */
    spot: (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]],
    back: (x, y, z) => { const p = [x - m[9], y - m[10], z - m[11]], q = 1 / size / size; return [0, 1, 2].map((i) => (m[i] * p[0] + m[3 + i] * p[1] + m[6 + i] * p[2]) * q); },
    chunk(name, fn) { const was = now; now = chunk(name); chunks.push(now); fn(); now = was; },

    /** Everything in two buffers: 24 bytes for a corner, and the lists of triangles one kind after another. */
    done() {
      const v = P.buffer.transferToFixedLength?.(n * 24) ?? P.buffer.slice(0, n * 24);
      if (!layout) for (const q of chunks) for (const k of KINDS) for (const l of q[k]) total += l.length;
      const i = indices ?? new Uint32Array(total); let o = 0; chunks.sort((a, b) => b.lo[2] + b.hi[2] - a.lo[2] - a.hi[2]); // near things first: what they hide is not painted at all
      // Round the extrema once per part, just as the vertex buffer rounds each coordinate.
      const parts = chunks.map((q) => ({ name: q.name, lo: q.lo.map(Math.fround), hi: q.hi.map(Math.fround), solid: [], quiet: [], edge: [], line: [] }));
      let range = 0;
      for (const k of KINDS) for (let l = 0; l < 3; l++) chunks.forEach((q, j) => {
        const list = q[k][l], length = layout ? layout.counts[range++] * 3 : list.length;
        // A different topology must trigger the existing dynamic fallback, never upload overlapping ranges.
        if (layout) {
          if (layout.names[j] !== q.name || list !== o + length) throw Error("Unexpected town range: " + q.name);
        } else i.set(list, o);
        parts[j][k].push([o, length]);
        o += length;
      });
      if (o !== i.length) throw Error("Incomplete town indices");
      return { v, i: i.buffer, parts };
    },
  };
  return t;
};
