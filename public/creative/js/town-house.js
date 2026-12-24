// Everything that is built onto a wall: openings, windows, shutters, balconies, doors, shop fronts, awnings and roofs. The wall is z = 0, x runs to the right, things stand out towards the viewer.
import { C, GLASS, INK, LAMP, ROOM, arch, dice, mix, rect, round, tone } from "./town-kit.js";

/** `print(name, [x, y, z], width, { own, wind })` puts a drawing from the sheet on a wall, `sign(text, ...)` a word that explains itself under the pointer. */
export const mason = (t, print, sign) => {
  const { box, pull, tube, turned, ball, face, plate, trace, stroke, rim } = t;

  /* ---------- The wall and its openings ---------- */
  /** A wall with real holes: { x0, x1, y0, y1, d: how deep, rise: how far the top is curved, reveal: paint of the inner sides }. */
  const wall = (x0, x1, y0, y1, holes, c) => t.bare(() => {
    const cuts = (a, b, p, q) => [...new Set([a, b, ...holes.flatMap((h) => [h[p], h[q]])].map((v) => +v.toFixed(4)))].filter((v) => v >= a && v <= b).sort((u, v) => u - v), X = cuts(x0, x1, "x0", "x1"), Y = cuts(y0, y1, "y0", "y1"), out = [0, 0, 1];
    for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Y.length; j++) { const u = (X[i] + X[i + 1]) / 2, v = (Y[j] + Y[j + 1]) / 2; if (!holes.some((h) => u > h.x0 && u < h.x1 && v > h.y0 && v < h.y1)) face([[X[i], Y[j], 0], [X[i + 1], Y[j], 0], [X[i + 1], Y[j + 1], 0], [X[i], Y[j + 1], 0]], out, c); }
    for (const { x0: a, x1: b, y0: e, y1: f, d, rise = 0, reveal = c } of holes) {
      const s = f - rise; face([[a, e, 0], [b, e, 0], [b, e, -d], [a, e, -d]], [0, 1, 0], reveal); face([[a, e, 0], [a, s, 0], [a, s, -d], [a, e, -d]], [1, 0, 0], reveal); face([[b, e, 0], [b, s, 0], [b, s, -d], [b, e, -d]], [-1, 0, 0], reveal);
      if (!rise) { face([[a, f, 0], [b, f, 0], [b, f, -d], [a, f, -d]], [0, -1, 0], reveal); continue; }
      const top = round(12, (b - a) / 2, rise, (a + b) / 2, s, 0, Math.PI), half = 6;
      for (const [k, from, to] of [[b, 0, half], [a, half, 12]]) for (let i = from; i < to; i++) face([[k, f, 0], [...top[i], 0], [...top[i + 1], 0]], out, c);
      for (let i = 0; i < 12; i++) { const p = top[i], q = top[i + 1], n = [(a + b) / 2 - (p[0] + q[0]) / 2, s - (p[1] + q[1]) / 2, 0], l = Math.hypot(...n) || 1; face([[...p, 0], [...q, 0], [...q, -d], [...p, -d]], n.map((v) => v / l), reveal); }
    }
  });
  const shape = (h, g = 0) => (h.rise ? arch(h.x0 - g, h.x1 + g, h.y0 - g, h.y1 + g, h.rise + g, 12) : rect(h.x0 - g, h.x1 + g, h.y0 - g, h.y1 + g));

  /* ---------- Windows ---------- */
  const curtains = (h, z, c, r) => t.quiet(() => {
    const { x0, x1, y0, y1 } = h, a = x0 + 0.05, b = x1 - 0.05, m = (x0 + x1) / 2, e = y0 + 0.07, f = y1 - 0.05, w = (x1 - x0) * 0.2, k = tone(c, 0.86), part = mix(0.42, 0.55, r);
    for (const [s, o] of [[a, 1], [b, -1]]) { face([[s, e, z], [s + o * w * 0.75, e, z], [s + o * w * 0.8, mix(e, f, part), z], [m - o * 0.02, f, z], [s, f, z]], [0, 0, 1], c, ROOM); face([[s + o * w * 0.3, e, z + 0.004], [s + o * w * 0.42, e, z + 0.004], [s + o * w * 0.5, mix(e, f, part), z + 0.004], [s + o * w * 1.2, f, z + 0.004], [s + o * w * 0.9, f, z + 0.004], [s + o * w * 0.36, mix(e, f, part), z + 0.004]], [0, 0, 1], k, ROOM); face([[s, mix(e, f, part) - 0.03, z + 0.008], [s + o * w * 0.84, mix(e, f, part) - 0.03, z + 0.008], [s + o * w * 0.84, mix(e, f, part) + 0.03, z + 0.008], [s, mix(e, f, part) + 0.03, z + 0.008]], [0, 0, 1], C.brass, ROOM); }
  });
  /** A roller blind, let down as far as `k`. */
  const blind = (h, z, c, k) => { const { x0, x1, y0, y1 } = h, y = mix(y1, y0, k); t.bare(() => box(x0 + 0.03, x1 - 0.03, y, y1, z, z + 0.02, c, { back: false })); t.fine(() => { for (let v = y + 0.1; v < y1; v += 0.1) stroke("z", [[x0 + 0.03, v], [x1 - 0.03, v]], z + 0.025, 0.16, { c: tone(c, 0.66) }); }); };
  /** Glass and frame at the back of an opening. */
  const sash = (h, { frame = C.white, leaves = 2, panes = 3, foot = 0.09 } = {}) => {
    const { x0, x1, y0, y1, d, rise = 0 } = h, z = -d, m = (x0 + x1) / 2, inner = rise ? arch(x0 + 0.075, x1 - 0.075, y0 + foot, y1 - 0.075, rise, 12) : rect(x0 + 0.075, x1 - 0.075, y0 + foot, y1 - 0.075);
    t.bare(() => {
      pull("z", shape(h), z - 0.02, z, C.glass, { k: GLASS, back: false }); rim("z", shape(h), inner, z, z + 0.07, frame);
      if (leaves > 1) for (let i = 1; i < leaves; i++) { const a = mix(x0, x1, i / leaves); box(a - 0.05, a + 0.05, y0 + 0.02, y1 - 0.02, z, z + 0.09, frame, { back: false }); }
      for (let i = 1; i < panes; i++) { const v = mix(y0 + foot, y1 - 0.06 - rise * 0.4, i / panes); box(x0 + 0.05, x1 - 0.05, v - 0.022, v + 0.022, z, z + 0.06, frame, { back: false }); }
    });
    if (leaves === 2) t.fine(() => { stroke("z", [[m, y0 + 0.02], [m, y1 - 0.02]], z + 0.095, 0.1, { c: tone(frame, 0.62) }); t.bare(() => box(m + 0.06, m + 0.09, mix(y0, y1, 0.42), mix(y0, y1, 0.42) + 0.13, z + 0.06, z + 0.13, C.brass, { back: false })); });
  };
  /** The moulding round an opening, with a drawn line on both of its edges. */
  const surround = (h, c, g = 0.12, foot = true) => {
    const inner = shape(h), outer = h.rise ? arch(h.x0 - g, h.x1 + g, foot ? h.y0 - g : h.y0, h.y1 + g, h.rise + g, 12) : rect(h.x0 - g, h.x1 + g, foot ? h.y0 - g : h.y0, h.y1 + g);
    trace("z", outer, 0.004, 0.75); t.bare(() => rim("z", outer, inner, 0, 0.06, c)); stroke("z", inner, 0.064, 0.22, { loop: true });
  };
  const sill = (h, c) => t.pen(0.7, () => box(h.x0 - 0.2, h.x1 + 0.2, h.y0 - 0.12, h.y0, -0.05, 0.2, c));
  const lintel = (h, c) => t.pen(0.7, () => { const m = (h.x0 + h.x1) / 2; box(h.x0 - 0.2, h.x1 + 0.2, h.y1 + 0.12, h.y1 + 0.22, 0, 0.16, c); pull("z", [[m - 0.07, h.y1 + 0.01], [m + 0.07, h.y1 + 0.01], [m + 0.1, h.y1 + 0.22], [m - 0.1, h.y1 + 0.22]], 0, 0.2, c); });
  /** One shutter: hinged at x, `side` -1 opens to the left, 1 to the right; `open` is its angle with the wall. */
  const shutter = (x, y, w, h, side, open, c) => t.at([x, y, 0.07], { ry: -side * open }, () => {
    const a = side < 0 ? -w : 0, b = side < 0 ? 0 : w, dark = tone(c, 0.7), i = 0.055; t.pen(0.7, () => box(a, b, 0, h, 0, 0.05, c));
    for (const [e, f] of [[0.09, h * 0.47], [h * 0.53, h - 0.09]]) { t.quiet(() => face([[a + i, e, 0.053], [b - i, e, 0.053], [b - i, f, 0.053], [a + i, f, 0.053]], [0, 0, 1], tone(c, 0.9))); t.fine(() => { stroke("z", rect(a + i, b - i, e, f), 0.058, 0.13, { loop: true, c: dark }); for (let v = e + 0.075; v < f - 0.03; v += 0.075) stroke("z", [[a + i, v], [b - i, v]], 0.058, 0.13, { c: dark }); }); }
  });
  const shutters = (h, c, how = "open", r = 0.5) => {
    const w = (h.x1 - h.x0) / 2 + 0.01, y = h.y0 - 0.02, tall = h.y1 - h.y0 + 0.04 - (h.rise ?? 0) * 0.5, a = mix(0.12, 0.3, r);
    if (how !== "shut") { if (how !== "left") shutter(h.x0 - 0.02, y, w, tall, -1, a, c); if (how !== "right") shutter(h.x1 + 0.02, y, w, tall, 1, mix(0.3, 0.12, r), c); }
    if (how === "shut" || how === "left") shutter(h.x0, y, w, tall, 1, how === "left" ? 0.03 : 0.02, c); if (how === "shut" || how === "right") shutter(h.x1, y, w, tall, -1, 0.02, c);
  };
  /** A window that is only laid onto the wall: side walls and back streets. */
  const pane = (x, y, trim, shut, lit, { w = 0.72, h = 1.3, seed = 0, paint = C.terra } = {}) => t.at([x, y, 0], {}, () => {
    const a = w / 2, o = { x0: -a, x1: a, y0: 0, y1: h, d: 0 }; surround(o, trim, 0.09); t.light(lit > 0.4 ? lit : 0, () => t.quiet(() => face([[-a, 0, 0.01], [a, 0, 0.01], [a, h, 0.01], [-a, h, 0.01]], [0, 0, 1], C.glass, GLASS)));
    t.bare(() => { box(-0.022, 0.022, 0, h, 0, 0.04, C.white, { back: false }); box(-a, a, h * 0.6, h * 0.6 + 0.04, 0, 0.04, C.white, { back: false }); }); if (shut) for (const s of [-1, 1]) { const u = s < 0 ? -a - 0.46 : a + 0.11, v = u + 0.35; plate(rect(u, v, -0.02, h + 0.02), 0, 0.05, shut, { weight: 0.5 }); t.fine(() => { for (let e = 0.12; e < h; e += 0.12) stroke("z", [[u + 0.05, e], [v - 0.05, e]], 0.056, 0.13, { c: tone(shut, 0.7) }); }); }
    if (seed) flowerbox(o, seed, paint); else sill(o, trim);
  });
  /** A small round window high up under a roof. */
  const eye = (x, y, r, trim) => t.at([x, y, 0], {}, () => { trace("z", round(20, r + 0.1), 0.004, 0.7); t.bare(() => { rim("z", round(20, r + 0.1), round(20, r), 0, 0.06, trim); t.light(0.7, () => pull("z", round(20, r), 0, 0.015, C.glass, { k: GLASS, back: false })); box(-r, r, -0.02, 0.02, 0, 0.04, C.white, { back: false }); box(-0.02, 0.02, -r, r, 0, 0.04, C.white, { back: false }); }); stroke("z", round(20, r), 0.064, 0.22, { loop: true }); });
  const BLOOM = [[C.pink, C.white], [C.red, C.pink], [C.yellow, C.white], [C.lilac, C.pink], [C.orange, C.yellow]];
  /** A ball of leaves: not quite round, with single leaves standing out of it when seen from nearby. */
  const bush = (x, y, z, q, c, seed, { sy = 1, leaves = 5, n = 11, rows = 7 } = {}) => {
    const r = dice(seed * 13 + 5), a = r() * 6, b = r() * 6; t.warp((u, v, w) => { const k = 1 + 0.09 * Math.sin((u - x) / q * 3.1 + a) * Math.sin((v - y) / q * 3.7 + b) + 0.05 * Math.sin((u - x + v - y) / q * 6 + b); return [x + (u - x) * k, y + (v - y) * k, z + (w - z) * k]; }, () => ball(x, y, z, q, c, { n, rows, sy }));
    if (leaves) t.fine(() => t.pen(0.4, () => { for (let i = 0; i < leaves; i++) { const e = r() * Math.PI * 1.6 - 0.3, f = 0.25 + r() * 0.75, d = [Math.cos(e) * f, Math.sin(e) * f * sy, Math.sqrt(1 - f * f)], s = Math.min(1.1, 0.5 + q * 1.6); t.at([x + d[0] * q * 0.98, y + d[1] * q * 0.98, z + d[2] * q * 0.98], { rz: e - Math.PI / 2 + (r() - 0.5) * 0.9, ry: d[0] * 0.8, s }, () => pull("z", [[-0.022, 0.01], [0, -0.015], [0.022, 0.01], [0.034, 0.05], [0.024, 0.095], [0, 0.125], [-0.024, 0.095], [-0.034, 0.05]], 0, 0.01, [C.leaf3, C.leaf, C.leaf3, C.leaf2][i % 4], { back: false })); } }));
  };
  /** A flower with five petals that looks at the viewer; from afar a dot of colour is enough. */
  const flower = (x, y, z, q, c, r) => t.at([x, y, z], { rx: -0.35 + (r() - 0.5) * 0.5, ry: (r() - 0.5) * 0.9, rz: r() * 2 }, () => { t.fine(() => { pull("z", Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, k = i % 2 ? q : q * 0.78; return [Math.cos(a) * k, Math.sin(a) * k]; }), 0, 0.018, c, { smooth: true, back: false }); t.quiet(() => face(round(6, q * 0.3).map(([u, v]) => [u, v, 0.021]), [0, 0, 1], c === C.yellow ? C.orange : C.yellow)); }); t.far(() => t.quiet(() => face(round(4, q * 1.15).map(([u, v]) => [u, v, 0.02]), [0, 0, 1], c))); });
  /** A heap of leaves with flowers in it. */
  const blooms = (x, y, z, w, deep, seed, hang = 0.5) => {
    const r = dice(seed), paints = BLOOM[seed % BLOOM.length], k = Math.max(2, Math.round(w / 0.21));
    t.pen(0.55, () => { for (let i = 0; i < k; i++) { const a = x - w / 2 + (w * (i + 0.5)) / k; bush(a, y + 0.05 + r() * 0.05, z + (r() - 0.5) * deep, 0.135 + r() * 0.05, i % 2 ? C.leaf : C.leaf2, seed * 7 + i, { n: 9, rows: 6, leaves: 2 }); if (r() < hang) bush(a + 0.05, y - 0.1 - r() * 0.1, z + deep * 0.75, 0.09, C.leaf, seed * 5 + i, { n: 7, rows: 5, leaves: 2 }); } });
    t.pen(0.4, () => { const m = Math.round(k * 2.4); for (let i = 0; i < m; i++) { const a = x - w / 2 + (w * (i + 0.2 + r() * 0.6)) / m, low = r() < 0.45; flower(a, y + (low ? -0.06 + r() * 0.08 : 0.12 + r() * 0.09), z + (low ? deep * 0.75 + 0.13 : deep * 0.35 + 0.1), 0.05 + r() * 0.02, paints[i % 2], r); } });
  };
  const flowerbox = (h, seed, c = C.terra) => { const w = h.x1 - h.x0 + 0.14, x = (h.x0 + h.x1) / 2, y = h.y0 - 0.06; t.pen(0.6, () => { pull("x", [[0.21, y - 0.24], [0.4, y - 0.24], [0.46, y], [0.21, y]], x - w / 2, x + w / 2, c); box(x - w / 2 - 0.02, x + w / 2 + 0.02, y - 0.03, y + 0.03, 0.2, 0.49, tone(c, 1.15)); }); t.bare(() => { for (const d of [-0.36, 0.36]) box(x + d * w - 0.02, x + d * w + 0.02, y - 0.3, y - 0.24, 0, 0.42, INK); }); blooms(x, y + 0.02, 0.34, w - 0.1, 0.16, seed); };
  const pot = (x, y, z, r, c = C.terra) => { t.pen(0.6, () => { turned(x, z, [[r * 0.62, y], [r * 0.9, y + r * 1.25], [r * 1.04, y + r * 1.25], [r * 1.04, y + r * 1.6], [r * 0.8, y + r * 1.6]], c, { n: 12 }); }); t.bare(() => turned(x, z, [[r * 0.85, y + r * 1.5], [0, y + r * 1.5]], C.soil, { n: 10 })); return y + r * 1.5; };
  /** A pot with a small tree cut into balls, or a bush. */
  const potted = (x, y, z, s, kind, seed = 1) => {
    const b = pot(x, y, z, 0.2 * s, [C.terra, C.white, C.navy][seed % 3]);
    if (kind === "ball") { t.pen(0.6, () => { t.post(x, z, 0.03 * s, b, b + 0.4 * s, C.bark, { n: 6 }); bush(x, b + 0.62 * s, z, 0.3 * s, C.leaf, seed, { n: 14, rows: 9, leaves: 12 }); bush(x, b + 1.06 * s, z, 0.19 * s, C.leaf, seed + 1, { n: 12, rows: 7, leaves: 7 }); }); return; }
    if (kind === "cactus") { t.pen(0.6, () => { t.ball(x, b + 0.3 * s, z, 0.13 * s, C.leaf, { sy: 2.3, n: 9, rows: 6 }); tube([[x + 0.1 * s, b + 0.24 * s, z], [x + 0.24 * s, b + 0.28 * s, z], [x + 0.25 * s, b + 0.46 * s, z]], 0.055 * s, C.leaf, { n: 7, caps: true }); ball(x, b + 0.6 * s, z, 0.05 * s, C.pink, { n: 5, rows: 3 }); }); return; }
    if (kind === "blades") { t.pen(0.5, () => { for (let i = 0; i < 7; i++) t.at([x, b, z], { ry: i * 0.9 + seed, rx: 0.32 }, () => pull("z", [[-0.05 * s, 0], [0.05 * s, 0], [0.045 * s, 0.4 * s], [0, 0.75 * s], [-0.045 * s, 0.4 * s]], -0.008, 0.008, i % 2 ? C.leaf : C.leaf3)); }); return; }
    blooms(x, b + 0.04, z, 0.42 * s, 0.24 * s, seed, 0.6);
  };

  /* ---------- Balconies: a slab on brackets, and a railing that goes back to the wall on both sides ---------- */
  const bracket = (x, y, z, c, k = 1) => t.pen(0.6, () => t.at([x, y, z], { s: k }, () => pull("x", [[0, 0], [0.66, 0], [0.66, -0.09], [0.5, -0.12], [0.3, -0.22], [0.2, -0.36], [0.17, -0.5], [0.08, -0.58], [0, -0.58]], -0.075, 0.075, c)));
  const railing = (path, y, h, c = INK, gap = 0.125) => {
    t.bare(() => {
      for (let i = 0; i + 1 < path.length; i++) {
        const [a, b] = path[i], [e, f] = path[i + 1], l = Math.hypot(e - a, f - b), n = Math.round(l / gap), turn = Math.atan2(-(f - b), e - a);
        t.at([a, y, b], { ry: turn }, () => { for (let j = 1; j < n; j++) { const q = (l * j) / n; box(q - 0.013, q + 0.013, 0.09, h, -0.013, 0.013, c, { back: false }); if (j % 3 === 0) t.fine(() => ball(q, h * 0.55, 0, 0.034, c, { n: 5, rows: 4 })); } box(0, l, 0.07, 0.1, -0.02, 0.02, c); box(-0.03, l + 0.03, h, h + 0.055, -0.035, 0.035, c); });
      }
      for (const [a, b] of path) { box(a - 0.028, a + 0.028, 0 + y, y + h + 0.06, b - 0.028, b + 0.028, c); ball(a, y + h + 0.11, b, 0.055, c, { n: 7, rows: 5 }); }
    });
  };
  const balcony = (x0, x1, y, c, { deep = 0.98, seed = 1, cloth = null } = {}) => {
    t.pen(0.85, () => { box(x0, x1, y - 0.13, y, 0, deep, c); box(x0 + 0.07, x1 - 0.07, y - 0.23, y - 0.13, 0, deep - 0.08, tone(c, 0.93)); });
    const n = Math.max(2, Math.round((x1 - x0) / 1.7)); for (let i = 0; i < n; i++) bracket(mix(x0 + 0.3, x1 - 0.3, i / (n - 1)), y - 0.23, 0, c, 0.95);
    const z = deep - 0.07; railing([[x0 + 0.07, 0], [x0 + 0.07, z], [x1 - 0.07, z], [x1 - 0.07, 0]], y, 0.98);
    const r = dice(seed); potted(x0 + 0.34, y, 0.5, 0.95, ["blades", "ball", "flowers"][seed % 3], seed); if (x1 - x0 > 2.6) potted(x1 - 0.36, y, 0.45, 0.85, ["flowers", "cactus", "blades"][seed % 3], seed + 2);
    if (r() < 0.7) { const w = Math.min(1, x1 - x0 - 0.9), x = mix(x0 + 0.7 + w / 2, x1 - 0.7 - w / 2, r()); t.pen(0.6, () => { pull("x", [[z + 0.05, y + 0.66], [z + 0.24, y + 0.66], [z + 0.28, y + 0.88], [z + 0.05, y + 0.88]], x - w / 2, x + w / 2, C.terra); }); blooms(x, y + 0.9, z + 0.17, w - 0.06, 0.12, seed + 3, 0.8); }
    if (cloth) t.pen(0.6, () => { const x = mix(x0, x1, 0.27); t.wind((_, v) => Math.max(0, Math.min(1, (y + 1 - v) / 0.8)) * 0.25, () => pull("z", [[x - 0.32, y + 0.3], [x + 0.32, y + 0.3], [x + 0.32, y + 1.045], [x - 0.32, y + 1.045]], z + 0.05, z + 0.075, cloth)); t.quiet(() => { for (const v of [0.4, 0.5]) t.wind(() => 0.2, () => face([[x - 0.32, y + v, z + 0.08], [x + 0.32, y + v, z + 0.08], [x + 0.32, y + v + 0.05, z + 0.08], [x - 0.32, y + v + 0.05, z + 0.08]], [0, 0, 1], C.white)); }); });
  };

  /* ---------- Doors ---------- */
  const knob = (x, y, z) => t.pen(0.35, () => { box(x - 0.035, x + 0.035, y - 0.11, y + 0.11, z, z + 0.02, C.brass); ball(x, y, z + 0.06, 0.045, C.brass, { n: 8, rows: 5 }); });
  /** A wooden door at the back of its opening: panels, a glazed top, a letter slot, a step. */
  const door = (h, c, { step = true, glass = true } = {}) => {
    const { x0, x1, y0, y1, d, rise = 0 } = h, z = -d, m = (x0 + x1) / 2, top = y0 + 2.12, dark = tone(c, 0.62);
    t.bare(() => { pull("z", rect(x0, x1, y0, top), z - 0.02, z, c, { back: false }); pull("z", rise ? arch(x0, x1, top, y1, rise, 12) : rect(x0, x1, top, y1), z - 0.02, z, C.glass, { k: GLASS, back: false }); box(x0, x1, top - 0.05, top + 0.05, z, z + 0.09, C.white, { back: false }); box(x0, x0 + 0.06, y0, y1 - rise, z, z + 0.08, C.white, { back: false }); box(x1 - 0.06, x1, y0, y1 - rise, z, z + 0.08, C.white, { back: false }); if (rise) for (const a of [-0.24, 0, 0.24]) box(m + a - 0.018, m + a + 0.018, top, y1 - 0.02 - Math.abs(a) * 0.5, z, z + 0.04, C.white, { back: false }); });
    const w = (x1 - x0 - 0.12) / 2;
    for (const a of [x0 + 0.06, m]) { const e = a + 0.07, f = a + w - 0.07; for (const [u, v] of [[0.14, 0.72], [0.86, 1.02]]) { t.quiet(() => face([[e, y0 + u, z + 0.006], [f, y0 + u, z + 0.006], [f, y0 + v, z + 0.006], [e, y0 + v, z + 0.006]], [0, 0, 1], tone(c, 1.16))); stroke("z", rect(e, f, y0 + u, y0 + v), z + 0.012, 0.16, { loop: true, c: dark }); } if (glass) { t.quiet(() => face([[e, y0 + 1.16, z + 0.006], [f, y0 + 1.16, z + 0.006], [f, y0 + 1.96, z + 0.006], [e, y0 + 1.96, z + 0.006]], [0, 0, 1], C.glass, GLASS)); stroke("z", rect(e, f, y0 + 1.16, y0 + 1.96), z + 0.012, 0.2, { loop: true }); } else { t.quiet(() => face([[e, y0 + 1.16, z + 0.006], [f, y0 + 1.16, z + 0.006], [f, y0 + 1.96, z + 0.006], [e, y0 + 1.96, z + 0.006]], [0, 0, 1], tone(c, 1.16))); stroke("z", rect(e, f, y0 + 1.16, y0 + 1.96), z + 0.012, 0.16, { loop: true, c: dark }); } }
    stroke("z", [[m, y0], [m, top - 0.05]], z + 0.012, 0.2); knob(m + 0.09, y0 + 1.06, z); t.fine(() => t.pen(0.3, () => box(m - 0.3, m - 0.1, y0 + 0.75, y0 + 0.81, z, z + 0.02, C.brass)));
    if (step) t.pen(0.75, () => { box(x0 - 0.18, x1 + 0.18, 0, y0, -d, 0.42, C.stone); });
  };
  /** A lantern on an iron arm. */
  const lantern = (x, y, z = 0, s = 1) => t.at([x, y, z], { s }, () => { t.bare(() => { tube([[0, 0, 0], [0, 0.2, 0.06], [0, 0.32, 0.2], [0, 0.3, 0.34]], 0.022, INK, { n: 6 }); box(-0.05, 0.05, -0.12, 0.1, 0, 0.03, INK); }); t.pen(0.6, () => { t.bare(() => turned(0, 0.34, [[0.07, -0.18], [0.12, 0.12]], C.glow, { n: 6, k: LAMP })); turned(0, 0.34, [[0, -0.24], [0.08, -0.22], [0.08, -0.18]], C.iron, { n: 6 }); turned(0, 0.34, [[0.16, 0.12], [0.15, 0.15], [0.05, 0.25], [0, 0.31]], C.iron, { n: 6 }); }); });

  /* ---------- Awnings: a cloth on a frame, with a scalloped edge ---------- */
  const awning = (x0, x1, y, deep, drop, paints) => {
    const n = Math.round((x1 - x0) / 0.56), q = (x1 - x0) / n, low = y - drop, th = 0.035, slope = [[0.12, y - 0.02], [deep, low], [deep, low - th], [0.12, y - 0.02 - th]];
    t.pen(0.85, () => { t.hull(() => pull("x", [[0.12, y - 0.02], [deep - 0.07, low + 0.03], [deep - 0.07, low], [0.12, y - 0.02 - th]], x0, x1, INK)); t.mount(() => pull("x", [[0, y - 0.14], [0.13, y - 0.14], [0.17, y - 0.06], [0.14, y + 0.04], [0, y + 0.06]], x0 - 0.05, x1 + 0.05, paints[0])); });
    t.bare(() => { for (let i = 0; i < n; i++) pull("x", slope, x0 + i * q, x0 + (i + 1) * q, paints[i % paints.length]); for (const a of [x0 + 0.06, x1 - 0.06]) tube([[a, low - 0.42, 0.02], [a, low - th - 0.02, deep - 0.12]], 0.02, INK, { n: 5 }); });
    t.wind((_, v) => (v < low - 0.12 ? 0.16 : 0), () => { for (let i = 0; i < n; i++) { const a = x0 + i * q, b = a + q, bow = round(8, q / 2, 0.13, a + q / 2, low - 0.17, Math.PI, Math.PI * 2); t.at([0, 0, deep], {}, () => { t.bare(() => pull("z", [[a, low], ...bow, [b, low]], -0.012, 0.012, paints[i % paints.length])); stroke("z", i === n - 1 ? [...bow, [b, low]] : i ? bow : [[a, low], ...bow], 0.014, 0.42); if (i) stroke("z", [[a, low - 0.17], [a, low - 0.01]], 0.014, 0.14); }); } });
    stroke("z", [[x0, low], [x1, low]], deep + 0.016, 0.42);
    t.quiet(() => { for (const [a, s] of [[x0, -1], [x1, 1]]) face([[a, y - 0.04, 0.12], [a, low, deep], [a, low - 0.17, deep], [a, y - 0.45, 0.12]], [s, 0, 0], tone(paints[0], 0.9)); });
  };

  /* ---------- Roofs ---------- */
  /** Barrel tiles on a slope from the eave [z, y] up to the ridge [z, y]. */
  const tiles = (x0, x1, [ez, ey], [rz, ry], seed, paints = [C.tile, C.tile, C.tile3, "#d95d31"]) => {
    const r = dice(seed), w = x1 - x0, l = Math.hypot(ez - rz, ry - ey), n = Math.round(w / 0.4), q = w / n, rows = Math.round(l / 0.58), step = l / rows;
    t.at([x0, ey, ez], { rx: -Math.atan2(ez - rz, ry - ey) }, () => { box(0, w, 0, l, -0.12, 0, C.tile2); t.bare(() => { for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) t.at([(i + 0.5) * q, j * step - (j ? 0.03 : 0.07), 0.045], { rx: -0.07 }, () => pull("y", [[-0.135, -0.05], [-0.085, 0.055], [0.085, 0.055], [0.135, -0.05]], 0, step + (j ? 0.04 : 0.08), paints[Math.floor(r() * paints.length)], { back: true, front: false })); }); });
  };
  const ridge = (x0, x1, z, y, c = C.tile) => t.pen(0.7, () => { const n = Math.round((x1 - x0) / 0.5), q = (x1 - x0) / n; for (let i = 0; i < n; i++) pull("x", round(6, i % 2 ? 0.15 : 0.17, i % 2 ? 0.13 : 0.15, z, y, 0, Math.PI), x0 + i * q, x0 + (i + 1) * q, i % 3 ? c : C.tile3, { smooth: true }); });
  const gutter = (x0, x1, z, y, c, down) => { t.pen(0.6, () => { tube([[x0, y, z], [x1, y, z]], 0.075, c, { n: 8, caps: true }); if (down) tube([[down, y - 0.02, z], [down, y - 0.3, z - 0.05], [down, y - 0.55, 0.13], [down, y - 0.9, 0.12], [down, 0.32, 0.12], [down, 0.16, 0.24]], 0.052, c, { n: 8 }); }); if (down) t.bare(() => { for (let v = 1.4; v < y - 1; v += 2.3) box(down - 0.075, down + 0.075, v, v + 0.07, 0, 0.19, INK); }); };
  const chimney = (x, y, z, c, pots = 2) => { t.pen(0.8, () => { box(x - 0.36, x + 0.36, y - 1.4, y, z - 0.3, z + 0.3, c); box(x - 0.45, x + 0.45, y, y + 0.14, z - 0.39, z + 0.39, tone(c, 0.93)); for (let i = 0; i < pots; i++) { const a = x + (i - (pots - 1) / 2) * 0.36; turned(a, z, [[0.12, y + 0.14], [0.1, y + 0.42], [0.14, y + 0.44], [0.14, y + 0.5], [0.09, y + 0.5]], C.terra, { n: 10 }); } }); t.fine(() => { for (const [v, a, b] of [[0.25, -0.36, 0.05], [0.5, -0.1, 0.36], [0.75, -0.36, 0]]) stroke("z", [[x + a, y - v], [x + b, y - v]], z + 0.306, 0.14, { c: tone(c, 0.7) }); }); };
  /** A cornice in two steps with small blocks under it. The lower front edges of its outline stay inside the steps: seen from just above, they would be hairs across the front. */
  const cornice = (x0, x1, y, c, z = 0) => {
    t.bare(() => { for (let a = x0 + 0.16; a < x1 - 0.1; a += 0.34) box(a, a + 0.15, y - 0.13, y, z, z + 0.13, c, { back: false }); box(x0, x1, y, y + 0.13, z - 0.2, z + 0.2, c); box(x0 - 0.04, x1 + 0.04, y + 0.13, y + 0.26, z - 0.2, z + 0.3, c); });
    t.pen(0.85, () => t.hull(() => { box(x0, x1, y + 0.06, y + 0.13, z - 0.2, z + 0.14, INK); pull("x", [[z - 0.2, y + 0.19], [z + 0.22, y + 0.19], [z + 0.3, y + 0.24], [z + 0.3, y + 0.26], [z - 0.2, y + 0.26]], x0 - 0.04, x1 + 0.04, INK); }));
  };

  /* ---------- Small things on walls ---------- */
  /** Where the plaster has come off. */
  const bricks = (x, y, c, s = 1) => t.quiet(() => { for (const [a, b, w] of [[0, 0, 0.3], [0.34, 0, 0.3], [-0.16, 0.13, 0.3], [0.18, 0.13, 0.3], [0.52, 0.13, 0.16], [0.02, 0.26, 0.28]]) face([[x + a * s, y + b * s, 0.006], [x + (a + w) * s, y + b * s, 0.006], [x + (a + w) * s, y + (b + 0.1) * s, 0.006], [x + a * s, y + (b + 0.1) * s, 0.006]], [0, 0, 1], tone(c, 0.86)); });
  const quoins = (x, side, y0, y1, c) => { let i = 0; for (let y = y0; y + 0.3 <= y1; y += 0.36, i++) { const w = i % 2 ? 0.24 : 0.4; plate(rect(side < 0 ? x : x - w, side < 0 ? x + w : x, y, y + 0.32), 0, 0.045, c, { weight: 0.3 }); } };
  /** Bougainvillea: a stem that winds up the wall and a cloud of leaves and flowers round its upper part. */
  const vine = (path, seed, paint = C.pink, width = 0.42) => {
    const r = dice(seed), at = (k) => { const u = Math.min(0.9999, k) * (path.length - 1), i = Math.floor(u); return [mix(path[i][0], path[i + 1][0], u - i), mix(path[i][1], path[i + 1][1], u - i)]; }, l = path.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0), n = Math.round(l / 0.24);
    t.pen(0.6, () => { tube(path.map(([x, y], i) => [x + (i % 2 ? 0.03 : -0.03), y, 0.08]), (k) => mix(0.065, 0.02, k), C.bark, { n: 7 }); tube(path.slice(0, 4).map(([x, y], i) => [x + (i % 2 ? -0.07 : 0.06), y, 0.1]), 0.028, C.bark, { n: 6 }); });
    const wide = (k) => width * (0.35 + 0.65 * Math.abs(Math.sin(k * 7.3 + seed))) * Math.min(1, (k - 0.16) * 5); t.pen(0.6, () => { for (let i = 0; i < n; i++) { const k = i / n; if (k < 0.2) continue; const [x, y] = at(k), w = wide(k); bush(x + (r() - 0.5) * w, y, 0.13 + r() * 0.06, 0.15 + r() * 0.1, i % 3 ? C.leaf2 : C.leaf, seed + i, { sy: 0.9, n: 9, rows: 6, leaves: 5 }); if (r() < 0.7) bush(x + (r() < 0.5 ? -1 : 1) * w * 0.8, y + (r() - 0.5) * 0.2, 0.12, 0.11 + r() * 0.07, C.leaf, seed + i + 50, { n: 8, rows: 5, leaves: 4 }); } });
    t.pen(0.4, () => { for (let i = 0; i < n * 5; i++) { const k = i / n / 5; if (k < 0.24) continue; const [x, y] = at(k), w = wide(k) + 0.2, side = (r() + r() - 1) * w; flower(x + side, y + (r() - 0.5) * 0.24, 0.36 - Math.abs(side) * 0.25 + r() * 0.05, 0.062 + r() * 0.03, r() < 0.8 ? paint : tone(paint, 0.86), r); } });
  };
  /** A lamp that bends over a sign. */
  const goose = (x, y, c = INK) => { t.bare(() => tube([[x, y, 0.1], [x, y + 0.24, 0.16], [x, y + 0.34, 0.36], [x, y + 0.27, 0.55]], 0.018, INK, { n: 5 })); t.pen(0.5, () => { t.at([x, y + 0.24, 0.58], { rx: 0.5 }, () => { turned(0, 0, [[0.15, -0.12], [0.13, -0.09], [0.05, 0.02], [0, 0.04]], c, { n: 10 }); t.bare(() => ball(0, -0.12, 0, 0.065, C.glow, { n: 7, rows: 5, k: LAMP })); }); }); };

  /* ---------- Shop fronts: a wooden frame in one large opening, a room behind it ---------- */
  /** `s`: { wood, board, ink, sign, awn, side: where the door is, room, back: the drawing on the far wall, goods(x0, x1, y, z) }. */
  const shop = (x0, x1, s) => {
    const { wood, side = -1, room = C.cream } = s, H = 3.08, D = 1.05, w = 1.12, dx = side < 0 ? x0 + 0.12 : x1 - 0.12 - w, wx0 = side < 0 ? dx + w + 0.14 : x0 + 0.12, wx1 = side < 0 ? x1 - 0.12 : dx - 0.14, light = tone(wood, 1.18), dark = tone(wood, 0.62), foot = 0.62, beam = 2.42;
    // the room
    t.light(0.06, () => t.quiet(() => { face([[x0, 0, -D], [x1, 0, -D], [x1, H, -D], [x0, H, -D]], [0, 0, 1], room, ROOM); face([[x0, 0.1, -D], [x1, 0.1, -D], [x1, 0.1, 0], [x0, 0.1, 0]], [0, 1, 0], C.wood2, ROOM); }));
    if (s.back) print(s.back, [(wx0 + wx1) / 2, foot + 0.12 + ((wx1 - wx0) * 0.5) / 2, -D + 0.02], wx1 - wx0 - 0.1, { own: 0.86, ratio: 2 });
    // the frame
    t.bare(() => {
      for (const [a, b] of [[x0, x0 + 0.12], [x1 - 0.12, x1], side < 0 ? [dx + w, wx0] : [wx1, dx]]) box(a, b, 0, H, -0.16, 0.05, wood); box(x0, x1, H - 0.12, H, -0.16, 0.05, wood); box(wx0, wx1, beam, beam + 0.08, -0.12, 0.02, wood);
      const n = Math.max(1, Math.round((wx1 - wx0) / 1.25)); for (let i = 1; i < n; i++) { const a = mix(wx0, wx1, i / n); box(a - 0.035, a + 0.035, foot, H - 0.1, -0.12, 0.02, wood); } for (let a = wx0 + 0.42; a < wx1 - 0.2; a += 0.42) t.fine(() => box(a - 0.016, a + 0.016, beam + 0.08, H - 0.12, -0.1, -0.02, wood));
      box(wx0, wx1, 0, foot, -0.14, 0.02, wood);
    });
    t.pen(0.6, () => box(wx0 - 0.03, wx1 + 0.03, foot, foot + 0.08, -0.5, 0.1, light));
    { const n = Math.max(1, Math.round((wx1 - wx0) / 0.95)); for (let i = 0; i < n; i++) { const a = mix(wx0, wx1, i / n) + 0.09, b = mix(wx0, wx1, (i + 1) / n) - 0.09; t.quiet(() => face([[a, 0.17, 0.024], [b, 0.17, 0.024], [b, foot - 0.12, 0.024], [a, foot - 0.12, 0.024]], [0, 0, 1], light)); stroke("z", rect(a, b, 0.17, foot - 0.12), 0.03, 0.18, { loop: true, c: dark }); } }
    stroke("z", rect(wx0, wx1, foot + 0.08, H - 0.12), 0.024, 0.2, { loop: true }); stroke("z", [[x0, 0], [x0, H], [x1, H], [x1, 0]], 0.056, 0.55);
    s.goods?.(wx0 + 0.08, wx1 - 0.08, foot + 0.08, -0.32); print("glass", [(wx0 + wx1) / 2, (foot + 0.08 + beam) / 2, -0.09], wx1 - wx0, { own: 0.5, tall: beam - foot - 0.08 });
    // the door: glazed, a little ajar in the shade of its niche
    t.at([side < 0 ? dx : dx + w, 0.1, -0.2], { ry: side < 0 ? 0.12 : -0.12 }, () => { const a = side < 0 ? 0 : -w, b = a + w, e = beam - 0.1; t.pen(0.6, () => t.bare(() => { rim("z", rect(a, b, 0, e), rect(a + 0.13, b - 0.13, 0.62, e - 0.14), -0.05, 0, wood, { back: true }); })); t.quiet(() => { face([[a + 0.15, 0.12, 0.005], [b - 0.15, 0.12, 0.005], [b - 0.15, 0.5, 0.005], [a + 0.15, 0.5, 0.005]], [0, 0, 1], light); t.light(0.3, () => face([[a + 0.12, 0.6, -0.03], [b - 0.12, 0.6, -0.03], [b - 0.12, e - 0.12, -0.03], [a + 0.12, e - 0.12, -0.03]], [0, 0, 1], C.glass, GLASS)); }); stroke("z", rect(a + 0.15, b - 0.15, 0.12, 0.5), 0.01, 0.18, { loop: true, c: dark }); stroke("z", rect(a + 0.13, b - 0.13, 0.62, e - 0.14), 0.01, 0.2, { loop: true }); stroke("z", rect(a, b, 0, e), 0.01, 0.25, { loop: true }); t.pen(0.4, () => tube([[side < 0 ? b - 0.07 : a + 0.07, 0.86, 0.04], [side < 0 ? b - 0.07 : a + 0.07, 1.24, 0.04]], 0.022, C.brass, { n: 6, caps: true })); print("open", [(a + b) / 2, 1.55, 0.03], 0.62, { own: 0.3 }); });
    t.pen(0.7, () => box(dx - 0.1, dx + w + 0.1, 0, 0.1, -0.2, 0.34, C.stone)); t.quiet(() => { face([[dx + 0.12, 0.105, 0.28], [dx + w - 0.12, 0.105, 0.28], [dx + w - 0.12, 0.105, -0.05], [dx + 0.12, 0.105, -0.05]], [0, 1, 0], tone(C.terra, 0.7)); });
    // pilasters and the board over them
    for (const a of [x0 - 0.13, x1 + 0.13]) t.pen(0.7, () => { box(a - 0.12, a + 0.12, 0, 3.14, 0, 0.12, light); box(a - 0.15, a + 0.15, 0, 0.34, 0, 0.17, wood); box(a - 0.15, a + 0.15, 2.94, 3.14, 0, 0.18, wood); });
    const b0 = x0 - 0.3, b1 = x1 + 0.3;
    if (s.board) { t.pen(0.85, () => { box(b0, b1, 3.14, 3.92, 0, 0.16, s.board); box(b0 - 0.05, b1 + 0.05, 3.92, 4.04, 0, 0.3, light); }); stroke("z", rect(b0 + 0.09, b1 - 0.09, 3.23, 3.83), 0.166, 0.12, { loop: true, c: s.ink ?? C.cream }); sign(s.sign, [(b0 + b1) / 2 + (s.shift ?? 0), 3.53, 0.172], b1 - b0 - 0.5 - (s.less ?? 0), s.ink ?? C.cream); if (s.lamps) for (let i = 0; i < s.lamps; i++) goose(mix(b0, b1, (i + 0.5) / s.lamps), 4.0, s.lampTone); }
    if (s.awn) awning(x0 - 0.12, x1 + 0.12, 3.1, 1.32, 0.52, s.awn);
  };
  return { bush, flower, pane, eye, wall, shape, sash, curtains, blind, surround, sill, lintel, shutter, shutters, blooms, flowerbox, pot, potted, bracket, railing, balcony, knob, door, lantern, awning, tiles, ridge, gutter, chimney, cornice, bricks, quoins, vine, goose, shop };
};
