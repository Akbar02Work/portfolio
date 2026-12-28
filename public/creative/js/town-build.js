// The town of the Lumingo page: a Spanish street on its own block in the sea. Units are metres: x along the street, y up, z towards the viewer. The house fronts stand on z = 0.
import { C, GLASS, INK, LAMP, ROOM, dice, kit, mix, rect, round, soft, tone } from "./town-kit.js";
import { mason } from "./town-house.js";
import { shore } from "./town-shore.js";
import { street } from "./town-street.js";
import { CLOCK, TABLE, VAN } from "./town-plan.js";
import { SHEET } from "./town-print.js";

const WALK = 0.14, GROUND = 4.05, FLOOR = 2.75, DEEP = 6;

export const build = (layout) => {
  // The town has about 375k vertices. Reserve its space once. The kit can still grow.
  const t = kit(384 * 1024, layout), prints = [], signs = [], { box, pull, tube, turned, ball, face, stroke, plate, trace } = t;
  const flatQuad = (x, y, z, w, h) => { const c = t.spot(x, y, z), dir = (a, b, d) => t.spot(x + a, y + b, z + d).map((v, i) => v - c[i]); return { c, u: dir(1, 0, 0), v: dir(0, 1, 0), n: dir(0, 0, 1), w, h }; };
  const print = (name, [x, y, z], w, { own = 0, tall, night = false } = {}) => prints.push({ name, own: night ? -1 : own, ...flatQuad(x, y, z, w, tall ?? (w * SHEET[name][1]) / SHEET[name][0]) });
  const sign = (text, [x, y, z], w, ink, tall = 0.67, cloth = null) => signs.push({ text, ink, tall, cloth, ...flatQuad(x, y, z, w, 0) });
  const M = mason(t, print, sign);

  /* ---------- Goods in the windows ---------- */
  const goods = {
    bread(a, b, y, z) {
      const r = dice(5); t.pen(0.5, () => { for (const [k, w] of [[0.16, 0.62], [0.62, 0.7]]) { const x = mix(a, b, k); t.pen(0.45, () => turned(x, z, [[w * 0.42, y], [w * 0.52, y + 0.16], [w * 0.46, y + 0.16]], C.wood2, { n: 14, sz: 0.55 })); for (let i = 0; i < 5; i++) t.at([x + (i - 2) * w * 0.17, y + 0.17, z + (i % 2 ? 0.04 : -0.05)], { rz: (r() - 0.5) * 0.5, rx: -0.2 }, () => ball(0, 0.2, 0, 0.075, i % 2 ? C.bread : C.crust, { sy: 4, n: 8, rows: 6 })); }
        for (const [k, s] of [[0.39, 1], [0.88, 0.9]]) { const x = mix(a, b, k); box(x - 0.26, x + 0.26, y, y + 0.05, z - 0.14, z + 0.18, C.white); for (const [d, e] of [[-0.13, 0], [0.13, 0], [0, 0.13]]) ball(x + d, y + 0.12 + e, z, 0.13 * s, e ? C.bread : C.crust, { sy: 0.72, n: 10, rows: 6 }); } });
    },
    books(a, b, y, z) {
      const r = dice(11), paints = [C.red, C.navy, C.yellow, C.green, C.pink, C.orange, C.blue, C.plum, C.white]; let x = a + 0.05;
      t.pen(0.4, () => { while (x < b - 0.1) { const w = 0.07 + r() * 0.07, h = 0.3 + r() * 0.16, c = paints[Math.floor(r() * paints.length)]; if (r() < 0.12 && x < b - 0.6) { for (let i = 0; i < 3; i++) box(x, x + 0.44 - i * 0.04, y + i * 0.09, y + 0.085 + i * 0.09, z - 0.16, z + 0.14, paints[(i * 3 + 1) % 9]); x += 0.5; continue; } box(x, x + w, y, y + h, z - 0.15, z + 0.12, c); t.quiet(() => face([[x, y + h * 0.7, z + 0.123], [x + w, y + h * 0.7, z + 0.123], [x + w, y + h * 0.78, z + 0.123], [x, y + h * 0.78, z + 0.123]], [0, 0, 1], C.cream)); x += w + 0.008; } });
    },
    flowers(a, b, y, z) { for (let i = 0; i < 4; i++) { const x = mix(a, b, (i + 0.5) / 4); t.pen(0.5, () => turned(x, z, [[0.11, y], [0.16, y + 0.28], [0.13, y + 0.28]], [C.steel, C.white][i % 2], { n: 12 })); M.blooms(x, y + 0.36, z, 0.36, 0.14, i + 2, 0.2); } },
    parcels(a, b, y, z) { const r = dice(9); t.pen(0.45, () => { for (let x = a + 0.05; x < b - 0.4;) { const w = 0.34 + r() * 0.26, h = 0.24 + r() * 0.2, c = [C.wood, "#e6b77c", C.yellow][Math.floor(r() * 3)]; box(x, x + w, y, y + h, z - 0.2, z + 0.12, c); t.quiet(() => { face([[x + w * 0.44, y, z + 0.124], [x + w * 0.56, y, z + 0.124], [x + w * 0.56, y + h, z + 0.124], [x + w * 0.44, y + h, z + 0.124]], [0, 0, 1], C.red); }); if (r() < 0.6) box(x + 0.05, x + w * 0.72, y + h, y + h + 0.18, z - 0.14, z + 0.08, C.cream); x += w + 0.07; } }); },
    ice(a, b, y, z) { const paints = [C.pink, C.cream, "#8b5a3c", C.leaf3, C.yellow, C.lilac, C.orange], n = Math.floor((b - a) / 0.34); t.pen(0.45, () => { box(a, b, y, y + 0.12, z - 0.2, z + 0.2, C.steel); for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; ball(x, y + 0.13, z, 0.145, paints[i % 7], { sy: 0.85, n: 10, rows: 6 }); } }); },
    bottles(a, b, y, z) { const paints = [C.green, C.white, C.orange, C.blue, C.pink], r = dice(3); t.pen(0.45, () => { for (let i = 0, x = a + 0.14; x < b - 0.1; i++, x += 0.27) { const h = 0.2 + r() * 0.16, c = paints[i % 5]; if (i % 4 === 3) { box(x - 0.1, x + 0.1, y, y + h, z - 0.08, z + 0.08, c); t.quiet(() => { face([[x - 0.02, y + 0.05, z + 0.084], [x + 0.02, y + 0.05, z + 0.084], [x + 0.02, y + 0.17, z + 0.084], [x - 0.02, y + 0.17, z + 0.084]], [0, 0, 1], C.red); face([[x - 0.06, y + 0.09, z + 0.084], [x + 0.06, y + 0.09, z + 0.084], [x + 0.06, y + 0.13, z + 0.084], [x - 0.06, y + 0.13, z + 0.084]], [0, 0, 1], C.red); }); } else turned(x, z, [[0.085, y], [0.085, y + h * 0.7], [0.035, y + h * 0.86], [0.035, y + h], [0.05, y + h], [0.05, y + h + 0.05], [0, y + h + 0.05]], c, { n: 10 }); } }); },
  };

  /* ---------- Houses ---------- */
  const HOUSES = [
    { sign: "HOTEL", x: -5.6, w: 5.6, up: 1, c: C.yellow, top: "bell", trim: C.white, shut: C.orange, drape: C.cream, box: C.white, side: [[-1, [[1.5, 1.25], [4.2, 1.25], [1.5, 4.7], [4.2, 4.7]]]] },
    { sign: "PANADERÍA", x: 0, w: 6.2, up: 2, c: C.salmon, top: "tile", trim: C.white, shut: C.cream, drape: C.yellow, down: 6.08, side: [[-1, [[3, 7.75], [3, 10.2, "eye"]]]], shop: { wood: "#9c4522", board: INK, awn: [C.orange, C.cream], back: "bakery", room: "#ffd59c", goods: goods.bread, side: -1 } },
    { x: 6.2, w: 5.2, up: 3, c: C.white, top: "flat", trim: C.salmon, shut: C.blue, drape: C.pink, bal: { 1: "wide", 2: "own" }, quoins: "#fbd5c8", side: [[1, [[1.7, 8.1], [4.1, 8.1], [1.7, 10.4], [4.1, 10.4]]], [-1, [[1.7, 10.4], [4.1, 10.4]]]] },
    { sign: "FLORES", x: 11.4, w: 5, up: 1, c: C.pink, top: "wave", trim: C.white, shut: C.white, drape: C.yellow, side: [[1, [[1.6, 4.7], [4.1, 4.7]]]], shop: { wood: C.green, board: INK, awn: [C.white, C.green], back: "florist", late: false, room: "#d8f0d4", goods: goods.flowers, side: 1 } },
    { sign: "LIBRERÍA", x: 18.4, w: 7, up: 2, c: C.orange, top: "tile", trim: C.cream, shut: C.cream, drape: C.blue, rise: 0.32, down: 25.28, side: [[-1, [[1.6, 4.7], [4.1, 4.7], [1.6, 7.45], [4.1, 7.45], [3, 10.2, "eye"]]]], shop: { wood: C.navy, board: C.cream, ink: INK, awn: [C.navy, C.cream], back: "books", room: "#8a5a33", goods: goods.books, side: -1 } },
    { sign: "CORREOS", x: 25.4, w: 5, up: 3, c: C.cream, top: "flat", trim: C.orange, shut: C.orange, drape: C.yellow, bal: { 2: "wide" }, side: [[1, [[1.7, 8.2], [4.1, 8.2], [1.7, 10.4], [4.1, 10.4]]]], shop: { wood: "#e0a92c", board: C.yellow, ink: INK, lamps: 3, back: "post", late: false, room: "#fbe3b4", goods: goods.parcels, side: 1 } },
    { sign: "HELADOS", x: 30.4, w: 5.6, up: 1, c: C.blue, top: "scoops", trim: C.white, shut: C.white, drape: C.pink, shop: { wood: "#e77fbf", board: C.orange, awn: [C.pink, C.white], back: "gelato", room: "#ffe6f4", goods: goods.ice, side: -1 } },
    { sign: "FARMACIA", x: 36, w: 6.2, up: 2, c: C.yellow, top: "tile", trim: C.white, shut: C.green, drape: C.white, bal: { 2: "wide" }, down: 42.06, side: [[-1, [[3, 7.75], [3, 10.2, "eye"]]]], shop: { wood: C.green, board: C.green, lamps: 3, back: "pharmacy", room: "#def3e3", goods: goods.bottles, side: 1, shift: -0.42, less: 1 } },
    { sign: "CINE", x: 42.2, w: 5.4, up: 3, c: C.salmon, top: "flat", trim: C.cream, shut: C.white, drape: C.plum, bal: { 2: "own" }, quoins: C.cream, side: [[1, [[2.9, 7.7, "mural"], [1.7, 10.3], [4.1, 10.3]]]] },
  ];
  /* The tops of the narrow houses, from the right foot over the top to the left one, above the last floor. */
  const mirror = (p) => [...p, ...[...p].reverse().filter(([x]) => x > 1e-6).map(([x, y]) => [-x, y])];
  const TOPS = {
    bell: (w) => mirror([[w / 2, 0], [w / 2, 0.42], [w / 2 - 0.35, 0.42], [w / 2 - 0.62, 0.56], [w / 2 - 0.95, 0.84], [w / 2 - 1.15, 1.2], [w / 2 - 1.2, 1.55], [1.22, 1.55], ...round(6, 1.22, 1.05, 0, 1.55, 0.14, Math.PI / 2)]),
    wave: (w) => mirror(Array.from({ length: 13 }, (_, i) => { const x = (w / 2) * (1 - i / 12), k = Math.cos((x / w) * Math.PI); return [x, i ? 0.42 + 1.75 * k * k + 0.1 * Math.cos(x * 5.2) : 0]; })),
    scoops: (w) => mirror([[w / 2, 0], ...round(10, w * 0.19, 0.98, w * 0.31, 0.3, 0, Math.PI * 0.56), ...round(10, w * 0.25, 1.32, 0, 1.06, 0.16, Math.PI / 2)]),
  };
  /** A band of stone along the top of a gable. */
  const coping = (p, th, z0, z1, c) => { const N = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; }); for (let i = 0; i + 1 < p.length; i++) { const e = [p[i], p[i + 1], [p[i + 1][0] + N[i + 1][0] * th, p[i + 1][1] + N[i + 1][1] * th], [p[i][0] + N[i][0] * th, p[i][1] + N[i][1] * th]]; pull("z", e, z0, z1, c); } };

  /** Clothes on a rope between two points of one height. */
  const laundry = (a, b, y, z, seed) => {
    const r = dice(seed), sag = (k) => y - Math.sin(k * Math.PI) * 0.16; t.airy(() => { t.quiet(() => tube(Array.from({ length: 9 }, (_, i) => [mix(a, b, i / 8), sag(i / 8), z]), 0.012, INK, { n: 4 }));
    const paints = [C.white, C.pink, C.blue, C.yellow, C.orange, C.lilac]; let x = a + 0.24;
    t.pen(0.5, () => { while (x < b - 0.3) { const kind = Math.floor(r() * 4), c = paints[Math.floor(r() * 6)], w = [0.5, 0.42, 0.36, 0.24][kind], k = (x + w / 2 - a) / (b - a); if (x + w > b - 0.15) break; t.at([x + w / 2, sag(k), z], {}, () => t.wind((_, v) => Math.min(1, -v / 0.7) * 0.7, () => { const p = [rect(-w / 2, w / 2, -0.62, 0), [[-w * 0.3, -0.52], [w * 0.3, -0.52], [w * 0.3, -0.2], [w * 0.52, -0.27], [w * 0.6, -0.12], [w * 0.28, 0], [-w * 0.28, 0], [-w * 0.6, -0.12], [-w * 0.52, -0.27], [-w * 0.3, -0.2]], [[-w * 0.4, -0.6], [-w * 0.06, -0.6], [0, -0.2], [w * 0.06, -0.6], [w * 0.4, -0.6], [w * 0.38, 0], [-w * 0.38, 0]], [[-0.05, -0.3], [0.1, -0.3], [0.1, -0.22], [0.03, -0.2], [0.03, 0], [-0.05, 0]]][kind]; pull("z", p, -0.012, 0.012, c); if (kind === 0) t.quiet(() => face([[-w / 2, -0.52, 0.014], [w / 2, -0.52, 0.014], [w / 2, -0.44, 0.014], [-w / 2, -0.44, 0.014]], [0, 0, 1], C.orange)); })); x += w + 0.12 + r() * 0.12; } }); });
  };
  /** What people keep on a flat roof. */
  const terrace = (s, h) => {
    const r = s.x + s.w, z = -3.4; face([[s.x, h, 0], [r, h, 0], [r, h, -DEEP], [s.x, h, -DEEP]], [0, 1, 0], C.stone2);
    t.pen(0.8, () => { box(s.x + 0.5, s.x + 2.1, h, h + 1.95, z - 1, z + 0.6, s.c); box(s.x + 0.38, s.x + 2.22, h + 1.95, h + 2.08, z - 1.12, z + 0.74, s.trim); }); t.at([s.x + 1.3, h, z + 0.6], {}, () => plate(rect(-0.36, 0.36, 0, 1.5), 0, 0.05, s.shut === C.white ? C.navy : s.shut, { weight: 0.6 }));
    t.pen(0.6, () => { const x = r - 1, y = h + 0.62; for (const [a, b] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]]) t.bare(() => box(x + a - 0.03, x + a + 0.03, h, y, z + b - 0.03, z + b + 0.03, INK)); turned(x, z, [[0.52, y], [0.52, y + 1], [0.4, y + 1.14], [0, y + 1.2]], C.sky, { n: 16 }); });
    t.bare(() => { const x = s.x + 1.9; tube([[x, h + 2, z], [x, h + 3.5, z]], 0.022, INK, { n: 5 }); for (const [v, w] of [[3.4, 0.34], [3.2, 0.44], [3, 0.54]]) tube([[x - w, h + v, z], [x + w, h + v, z]], 0.014, INK, { n: 4 }); });
    for (const x of [s.x + 2.4, r - 0.22]) t.bare(() => tube([[x, h, -1.2], [x, h + 1.75, -1.2]], 0.026, INK, { n: 5 })); laundry(s.x + 2.4, r - 0.22, h + 1.68, -1.2, Math.round(s.x * 3) + 40);
  };

  const house = (s, no) => {
    const { x, w, up, c, trim } = s, r = x + w, mid = x + w / 2, h = GROUND + up * FLOOR, n = Math.max(2, Math.round(w / 2.25)), holes = [], back = [], rnd = dice(no * 31 + 7);
    for (let f = 1; f <= up; f++) for (let i = 0; i < n; i++) { const a = x + (w * (i + 0.5)) / n, y = GROUND + (f - 1) * FLOOR, bal = s.bal?.[f]; holes.push({ kind: bal ? "tall" : "win", f, i, x0: a - 0.44, x1: a + 0.44, y0: bal ? y + 0.14 : y + 0.68, y1: y + 2.24, d: 0.18, rise: f === up ? s.rise ?? 0 : 0, reveal: tone(c, 0.96) }); }
    if (s.shop) back.push({ x0: x + 0.46, x1: r - 0.46, y0: 0, y1: 3.08, d: 1.05, reveal: s.shop.wood, lit: s.shop.late ?? true }); else back.push(...FRONT[s.sign ?? "home"].holes(s));
    M.wall(x, r, 0, h, [...holes, ...back], c);
    // the body behind the front
    const prof = s.top === "tile" ? [[0, 0], [0, h], [-DEEP / 2, h + 2.2], [-DEEP, h], [-DEEP, 0]] : rect(-DEEP, 0, 0, h);
    t.bare(() => { for (const [a, d] of [[x, -1], [r, 1]]) face(prof.map(([z, y]) => [a, y, z]), [d, 0, 0], c); }); t.hull(() => pull("x", prof, x, r, INK));
    const prev = HOUSES[no - 1], from = prev && prev.x + prev.w === x ? GROUND + prev.up * FLOOR : 0; stroke("z", [[r, 0], [r, h]], 0.012, 0.5); if (from < h) stroke("z", [[x, from], [x, h]], 0.012, 0.5);
    for (const [dir, list] of s.side ?? []) t.at([dir < 0 ? x : r, 0, 0], { ry: (dir * Math.PI) / 2 }, () => t.mount(() => list.forEach(([deep, y, kind], i) => { if (kind === "eye") M.eye(dir * deep, y, 0.32, trim); else if (kind) print(kind, [dir * deep, y, 0.02], 4.3); else M.pane(dir * deep, y, trim, s.shut, rnd(), { h: 1.4, seed: (i + no) % 2 ? no * 3 + i + 1 : 0, paint: s.box }); })));

    t.mount(() => { for (const o of holes) {
      const q = rnd(), z = -o.d + 0.012, late = rnd(); t.light(late > 0.3 ? late : 0, () => { M.sash(o); if (q < 0.22 && o.kind === "win") M.blind(o, z, tone(C.green, 1.1), 0.3 + rnd() * 0.3); else M.curtains(o, z, s.drape, rnd()); }); M.surround(o, trim, 0.12, o.kind === "win");
      if (!o.rise) M.lintel(o, trim); if (o.kind === "win") M.sill(o, trim);
      const how = o.kind === "win" && q > 0.86 ? "left" : o.kind === "win" && q > 0.78 ? "right" : "open"; M.shutters(o, s.shut, how, rnd());
      if (o.kind === "win" && (o.i + o.f + no) % 2 === 0) M.flowerbox(o, no * 5 + o.f * 3 + o.i, s.box ?? C.terra); else if (o.kind === "win" && q < 0.5) M.pot(o.x0 + 0.2, o.y0, 0.08, 0.1, C.terra) && M.blooms(o.x0 + 0.2, o.y0 + 0.2, 0.08, 0.24, 0.08, no + o.i, 0);
    } });
    t.mount(() => { for (const [f, kind] of Object.entries(s.bal ?? {})) { const y = GROUND + (f - 1) * FLOOR + 0.12; if (kind === "wide") M.balcony(x + 0.3, r - 0.3, y, trim, { seed: no + +f, cloth: no % 2 ? null : C.blue }); else for (let i = 0; i < n; i++) { const a = x + (w * (i + 0.5)) / n; M.balcony(a - 0.86, a + 0.86, y, trim, { deep: 0.72, seed: no * 3 + i }); } } });

    if (s.top === "tile") {
      M.tiles(x - 0.12, r + 0.12, [0.56, h - 0.38], [-DEEP / 2, h + 2.24], no + 3); M.ridge(x - 0.12, r + 0.12, -DEEP / 2, h + 2.26); t.bare(() => { for (let a = x + 0.2; a < r; a += 0.5) box(a, a + 0.1, h - 0.44, h - 0.2, 0, 0.46, C.wood2); }); M.gutter(x + 0.04, r - 0.04, 0.63, h - 0.42, trim, s.down);
      const k = no % 2 ? r - 1.25 : x + 1.3; M.chimney(k, h + 2.55, -2.3, trim, 2); if (s.sign === "LIBRERÍA") dormer(mid - 0.6, h, c);
    } else if (s.top === "flat") {
      M.cornice(x - 0.1, r + 0.1, h - 0.05, trim); t.pen(0.85, () => { box(x, r, h + 0.2, h + 0.78, -0.18, 0, c); box(x - 0.06, r + 0.06, h + 0.78, h + 0.88, -0.24, 0.06, trim); for (const a of [x, r - 0.18]) box(a, a + 0.18, h + 0.05, h + 0.78, -DEEP, -0.18, c); }); { const m = Math.round(w / 1.3); for (let i = 0; i < m; i++) { const a = x + ((i + 0.5) * w) / m; plate(soft(a - 0.42, a + 0.42, h + 0.34, h + 0.66, 0.1, 3), 0, 0.03, tone(c, 0.94), { weight: 0.25 }); } } terrace(s, h + 0.06);
    } else {
      const p = TOPS[s.top](w).map(([a, y]) => [mid + a, h + y]); t.pen(0.9, () => { pull("z", p, -0.36, 0, c); pull("z", [[x + 0.06, h], [r - 0.06, h], [mid + 0.5, h + 1.5], [mid - 0.5, h + 1.5]], -DEEP, -0.36, C.tile2); }); t.pen(0.8, () => coping(p.slice(1, -1), 0.15, -0.46, 0.12, trim)); t.pen(0.85, () => box(x - 0.02, r + 0.02, h - 0.1, h + 0.06, 0, 0.14, trim));
      const y = h + (s.top === "bell" ? 1.42 : s.top === "wave" ? 1.08 : 1.2), R = s.top === "scoops" ? 0.62 : 0.56; t.at([mid, y, 0], {}, () => { trace("z", round(28, R + 0.13), 0.004, 0.75); t.bare(() => { t.rim("z", round(28, R + 0.13), round(28, R), 0, 0.07, trim); pull("z", round(28, R), 0, 0.02, C.glass, { k: GLASS, back: false }); for (const a of s.top === "wave" ? [0, 1, 2] : [0, 1]) t.at([0, 0, 0.02], { rz: (a * Math.PI) / (s.top === "wave" ? 3 : 2) }, () => box(-R, R, -0.026, 0.026, 0, 0.04, C.white, { back: false })); if (s.top === "wave") ball(0, 0, 0.03, 0.1, C.white, { n: 10, rows: 5 }); }); stroke("z", round(28, R), 0.074, 0.22, { loop: true }); });
      if (s.top === "bell") { t.pen(0.6, () => { turned(mid, -0.17, [[0.1, h + 2.7], [0.13, h + 2.86], [0.05, h + 2.94], [0.05, h + 3.02]], trim, { n: 10 }); tube([[mid, h + 3, -0.17], [mid, h + 4.9, -0.17]], 0.035, C.white, { n: 7 }); ball(mid, h + 4.95, -0.17, 0.08, C.brass, { n: 8, rows: 6 }); t.at([mid + 0.04, h + 4.3, -0.17], {}, () => t.wind((a) => a / 1.2, () => { for (let i = 0; i < 5; i++) pull("z", [[i * 0.24, 0], [i * 0.24 + 0.24, 0], [i * 0.24 + 0.24, 0.56], [i * 0.24, 0.56]], -0.012, 0.012, i % 2 ? C.white : C.orange, {}); })); }); }
      if (s.top === "scoops") cone(mid, h - 2.36);
    }
    t.mount(() => { if (s.quoins) for (const [a, d] of [[x, -1], [r, 1]]) M.quoins(a, d, 0.62, h - 0.4, s.quoins); if (s.shop) M.shop(x + 0.46, r - 0.46, { sign: s.sign, ...s.shop }); else FRONT[s.sign ?? "home"].fill(s, back); });
    M.bricks(x + 0.24, h - 0.95, c); M.bricks(r - 0.9, GROUND + FLOOR - 0.32, c, 0.9);
  };

  /** A window with its own little roof on the slope. */
  const dormer = (x, h, c) => { const z = -0.9, y = h + 0.42; t.pen(0.8, () => { pull("z", [[x - 0.62, y], [x + 0.62, y], [x + 0.62, y + 1.05], [x, y + 1.6], [x - 0.62, y + 1.05]], z - 1.6, z, c); for (const d of [-1, 1]) pull("z", [[x, y + 1.62], [x + d * 0.84, y + 0.88], [x + d * 0.84, y + 1.0], [x, y + 1.76]], z - 1.7, z + 0.16, C.tile); }); t.at([x, y, z], {}, () => { const o = { x0: -0.36, x1: 0.36, y0: 0.2, y1: 1.02, d: 0 }; M.surround(o, C.white, 0.09); t.bare(() => { pull("z", rect(-0.36, 0.36, 0.2, 1.02), 0, 0.02, C.glass, { k: GLASS, back: false }); box(-0.025, 0.025, 0.2, 1.02, 0, 0.05, C.white, { back: false }); box(-0.36, 0.36, 0.58, 0.63, 0, 0.05, C.white, { back: false }); }); }); };
  /** The giant ice cream between the windows. */
  const cone = (x, y) => t.at([x, y, 0.1], { rx: 0.06 }, () => { t.pen(0.8, () => { turned(0, 0.12, [[0, 0], [0.4, 1.05], [0.42, 1.05]], C.bread, { n: 18, sz: 0.6 }); turned(0, 0.12, [[0.44, 0.98], [0.47, 1.12], [0.4, 1.16]], C.crust, { n: 18, sz: 0.6 }); ball(0, 1.32, 0.12, 0.42, C.pink, { n: 18, rows: 10, sz: 0.65 }); ball(-0.16, 1.72, 0.1, 0.32, C.cream, { n: 16, rows: 9, sz: 0.7 }); ball(0.2, 1.78, 0.14, 0.27, C.leaf3, { n: 16, rows: 9, sz: 0.7 }); ball(0.02, 2.12, 0.14, 0.09, C.red, { n: 10, rows: 6 }); });
    // Follow the curved wafer so the crosshatch never floats outside the cone.
    t.fine(() => t.quiet(() => {
      for (let i = -2; i <= 2; i++) for (const d of [-1, 1]) {
        const points = [];
        for (let j = 0; j <= 12; j++) {
          const y = 0.24 + j * 0.06, a = i * 0.6 + d * (y - 0.6) * 3;
          if (Math.abs(a) > 1.5) continue;
          const r = y * 0.4 / 1.05 + 0.006;
          points.push([r * Math.sin(a), y, 0.12 + r * 0.6 * Math.cos(a)]);
        }
        tube(points, 0.006, C.crust, { n: 4 });
      }
    }));
  });

  /* ---------- Ground floors that are not shops ---------- */
  const FRONT = {
    HOTEL: {
      holes: (s) => [{ x0: s.x + 2.05, x1: s.x + 3.55, y0: 0.3, y1: 2.95, d: 0.3, rise: 0.42, reveal: C.white }, { x0: s.x + 0.55, x1: s.x + 1.45, y0: 0.95, y1: 2.62, d: 0.18, rise: 0.36 }, { x0: s.x + 4.15, x1: s.x + 5.05, y0: 0.95, y1: 2.62, d: 0.18, rise: 0.36 }],
      fill(s, [d, ...W]) {
        const m = (d.x0 + d.x1) / 2, r = s.x + s.w; M.door(d, C.navy, { step: false }); M.surround(d, C.white, 0.14, false); for (const o of W) { M.sash(o); M.surround(o, C.white, 0.11); M.sill(o, C.white); M.curtains(o, -0.168, C.orange, 0.3); }
        t.pen(0.8, () => { box(d.x0 - 0.5, d.x1 + 0.5, 0, 0.15, -0.3, 0.86, C.stone); box(d.x0 - 0.3, d.x1 + 0.3, 0.15, 0.3, -0.3, 0.5, C.stone); }); t.quiet(() => { const c = C.red, a = m - 0.42, b = m + 0.42; face([[a, 0.304, -0.28], [b, 0.304, -0.28], [b, 0.304, 0.5], [a, 0.304, 0.5]], [0, 1, 0], c); face([[a, 0.15, 0.504], [b, 0.15, 0.504], [b, 0.3, 0.504], [a, 0.3, 0.504]], [0, 0, 1], tone(c, 0.85)); face([[a, 0.154, 0.5], [b, 0.154, 0.5], [b, 0.154, 0.86], [a, 0.154, 0.86]], [0, 1, 0], c); face([[a, 0, 0.864], [b, 0, 0.864], [b, 0.15, 0.864], [a, 0.15, 0.864]], [0, 0, 1], tone(c, 0.85)); });
        for (const a of [d.x0 - 0.62, d.x1 + 0.62]) { M.potted(a, WALK, 1.12, 1.15, "ball", 2); M.lantern(a + (a < m ? 0.24 : -0.24), 2.2, 0, 1.1); }
        t.pen(0.85, () => { box(s.x + 0.35, r - 0.35, 3.18, 3.94, 0, 0.16, C.navy); box(s.x + 0.28, r - 0.28, 3.94, 4.05, 0, 0.28, C.white); }); stroke("z", rect(s.x + 0.45, r - 0.45, 3.27, 3.85), 0.166, 0.12, { loop: true, c: C.brass }); sign("HOTEL", [m - 0.62, 3.56, 0.172], 2.7, C.cream);
        for (let i = 0; i < 3; i++) t.at([m + 1.12 + i * 0.4, 3.56, 0.16], {}, () => plate(Array.from({ length: 10 }, (_, j) => { const a = Math.PI / 2 + (j * Math.PI) / 5, q = j % 2 ? 0.075 : 0.175; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0, 0.03, C.brass, { weight: 0.4 }));
        plinth(s.x, r, [[d.x0 - 0.14, d.x1 + 0.14]], C.white);
        // a trolley with luggage
        t.at([s.x + 0.98, WALK, 1.25], { ry: 0.12 }, () => { t.pen(0.6, () => { box(-0.52, 0.52, 0.16, 0.22, -0.28, 0.28, C.red); for (const a of [-0.48, 0.48]) tube([[a, 0.2, 0], [a, 1.35, 0], [a * 0.8, 1.6, 0], [0, 1.72, 0]], 0.028, C.brass, { n: 7 }); box(-0.4, 0.16, 0.22, 0.62, -0.18, 0.18, C.wood2); box(0.02, 0.44, 0.22, 0.86, -0.16, 0.14, C.sky); box(-0.34, 0.1, 0.62, 0.86, -0.14, 0.16, C.orange); tube([[-0.22, 0.86, 0.01], [-0.18, 0.95, 0.01], [-0.04, 0.95, 0.01], [0, 0.86, 0.01]], 0.018, INK, { n: 5 }); }); t.bare(() => { for (const a of [-0.4, 0.4]) for (const b of [-0.2, 0.2]) t.at([a, 0.08, b], { rx: Math.PI / 2 }, () => turned(0, 0, [[0, -0.03], [0.08, -0.03], [0.08, 0.03], [0, 0.03]], INK, { n: 10 })); }); t.fine(() => { for (const a of [-0.28, 0.04]) t.quiet(() => face([[a, 0.22, 0.184], [a + 0.05, 0.22, 0.184], [a + 0.05, 0.62, 0.184], [a, 0.62, 0.184]], [0, 0, 1], C.brass)); }); });
      },
    },
    home: {
      holes: (s) => [{ x0: s.x + 0.72, x1: s.x + 1.86, y0: 0.24, y1: 2.86, d: 0.24, rise: 0.4, reveal: C.salmon }, { x0: s.x + 2.72, x1: s.x + 4.12, y0: 0.95, y1: 2.6, d: 0.2 }],
      fill(s, [d, o]) {
        const r = s.x + s.w; M.door(d, C.sky); M.surround(d, s.trim, 0.15, false); M.lantern(d.x1 + 0.42, 2.28, 0, 1.1); print("number", [d.x0 - 0.36, 2.05, 0.02], 0.3); plinth(s.x, r, [[d.x0 - 0.15, d.x1 + 0.15]], s.trim); t.pen(0.8, () => box(s.x, r, GROUND - 0.5, GROUND - 0.36, 0, 0.12, s.trim));
        M.sash(o, { panes: 2 }); M.curtains(o, -0.188, C.yellow, 0.4); M.surround(o, s.trim, 0.12); M.sill(o, s.trim); // behind an iron grille that bellies out, with pots on its floor
        t.bare(() => { const a = o.x0 - 0.06, b = o.x1 + 0.06, y = o.y0 - 0.04, H = o.y1 + 0.1; for (let i = 0; i <= 9; i++) { const x = mix(a, b, i / 9); tube([[x, H, 0.05], [x, H - 0.1, 0.24], [x, y + 0.6, 0.28], [x, y + 0.3, 0.4], [x, y, 0.4]], 0.013, INK, { n: 5 }); } for (const [v, z] of [[H - 0.1, 0.24], [y + 0.6, 0.28], [y, 0.4]]) { tube([[a, v, 0.02], [a, v, z], [b, v, z], [b, v, 0.02]], 0.02, INK, { n: 5 }); } for (let i = 0; i < 9; i++) t.fine(() => { const x = mix(a, b, (i + 0.5) / 9); tube(round(8, 0.055, 0.055, x, H - 0.24).map(([p, q]) => [p, q, 0.255]), 0.009, INK, { n: 4, loop: true }); }); });
        for (const [x, i] of [[o.x0 + 0.24, 1], [o.x1 - 0.26, 4]]) { const y = M.pot(x, o.y0, 0.24, 0.12); M.blooms(x, y, 0.24, 0.3, 0.1, i, 0.8); }
        print("street", [o.x0 + 0.7, 3.12, 0.02], 0.86); t.pen(0.6, () => box(d.x0 - 0.52, d.x0 - 0.2, 1.12, 1.42, 0, 0.13, C.yellow)); t.fine(() => t.bare(() => box(d.x0 - 0.46, d.x0 - 0.26, 1.33, 1.35, 0.13, 0.136, INK)));
        M.vine([[r - 0.42, 0.12], [r - 0.32, 1.1], [r - 0.44, 2.1], [r - 0.3, 3.1], [r - 0.42, 4.0], [r - 0.3, 4.9], [r - 0.4, 5.8], [r - 0.55, 6.6], [r - 1.0, 7.1]], 21); t.pen(0.6, () => M.pot(r - 0.42, WALK, 0.2, 0.2, C.terra));
      },
    },
    CINE: {
      holes: (s) => [{ x0: s.x + 1.7, x1: s.x + 3.7, y0: 0.14, y1: 2.72, d: 0.5, reveal: C.plum }],
      fill(s, [d]) {
        const r = s.x + s.w, m = (d.x0 + d.x1) / 2; plinth(s.x, r, [[d.x0 - 0.1, d.x1 + 0.1]], C.plum);
        t.at([0, 0, -d.d], {}, () => { t.bare(() => face([[d.x0, d.y0, 0], [d.x1, d.y0, 0], [d.x1, d.y1, 0], [d.x0, d.y1, 0]], [0, 0, 1], C.plum, ROOM)); for (const a of [d.x0 + 0.08, m + 0.03]) { const b = a + 0.89; t.pen(0.5, () => t.rim("z", rect(a, b, d.y0, 2.36), rect(a + 0.12, b - 0.12, 0.6, 2.2), 0, 0.08, C.red)); t.quiet(() => face([[a + 0.12, 0.6, 0.02], [b - 0.12, 0.6, 0.02], [b - 0.12, 2.2, 0.02], [a + 0.12, 2.2, 0.02]], [0, 0, 1], C.glass, GLASS)); t.pen(0.4, () => tube([[a < m ? b - 0.07 : a + 0.07, 1.0, 0.13], [a < m ? b - 0.07 : a + 0.07, 1.5, 0.13]], 0.025, C.brass, { n: 6, caps: true })); } });
        M.surround(d, C.cream, 0.1, false); for (const [a, i] of [[s.x + 0.9, 1], [r - 0.86, 2]]) { plate(rect(a - 0.56, a + 0.56, 0.86, 2.46), 0, 0.09, C.brass, { weight: 0.8 }); print(`poster${i}`, [a, 1.66, 0.096], 0.96, { tall: 1.44, own: 0.65 }); }
        // the marquee: a deep box with bulbs all round its edges
        const a = s.x + 0.2, b = r - 0.2, y = 3.16, H = 4.0, z = 1.42; t.pen(1, () => box(a, b, y, H, 0, z, INK)); t.bare(() => { for (const v of [y + 0.06, H - 0.06]) { for (let i = 0, n = 17; i <= n; i++) ball(mix(a + 0.07, b - 0.07, i / n), v, z + 0.02, 0.052, C.glow, { n: 7, rows: 4, k: LAMP }); for (let i = 1; i < 5; i++) for (const e of [a - 0.01, b + 0.01]) ball(e, v, (z * i) / 5, 0.052, C.glow, { n: 7, rows: 4, k: LAMP }); } for (let i = 1; i < 4; i++) for (const e of [a + 0.07, b - 0.07]) ball(e, mix(y + 0.06, H - 0.06, i / 4), z + 0.02, 0.052, C.glow, { n: 7, rows: 4, k: LAMP }); }); t.quiet(() => face([[a + 0.16, y + 0.15, z + 0.006], [b - 0.16, y + 0.15, z + 0.006], [b - 0.16, H - 0.15, z + 0.006], [a + 0.16, H - 0.15, z + 0.006]], [0, 0, 1], C.red)); sign("CINE", [m, (y + H) / 2, z + 0.014], 2.3, C.cream, 0.66); t.bare(() => { for (const e of [a + 0.5, b - 0.5]) tube([[e, H, z - 0.12], [e, H + 1.5, 0.05]], 0.02, INK, { n: 5 }); });
      },
    },
  };
  /** The stone foot of a house, with gaps for its doors. */
  const plinth = (x0, x1, gaps, c) => { let a = x0; for (const [p, q] of [...gaps, [x1, x1]]) { if (p - a > 0.05) { plate(rect(a + 0.02, p - 0.02, 0, 0.56), 0, 0.1, c, { weight: 0.6 }); t.quiet(() => { const n = Math.max(1, Math.round((p - a) / 0.75)); for (let i = 1; i < n; i++) stroke("z", [[mix(a, p, i / n), 0], [mix(a, p, i / n), 0.56]], 0.106, 0.16, { c: tone(c, 0.6) }); }); } a = q; } };

  HOUSES.forEach((s, i) => t.chunk(s.sign ?? "home", () => house(s, i)));
  const tools = { t, M, print, sign, laundry, VAN, TABLE, CLOCK };
  street(tools); shore(tools);
  return { ...t.done(), prints, signs };
};
