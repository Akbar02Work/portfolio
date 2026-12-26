// Everything round the street: the sea and its boats, the pier, the bridge and the island, the streets behind, the clock tower, hills and clouds. What moves is made as parts of its own ("@name").
import { C, GLASS, INK, LAMP, ROOM, SEA, arch, dice, mix, rect, round, soft, tone } from "./town-kit.js";
import { ISLAND, PIER, PLANKS, WATER } from "./town-plan.js";

export const shore = ({ t, M, print, sign, laundry, CLOCK }) => {
  const { box, pull, puffy, tube, turned, ball, face, stroke, plate, skin, post } = t, PI = Math.PI;
  const flat = (p, y, c, k) => t.quiet(() => face(p.map(([x, z]) => [x, y, z]), [0, 1, 0], c, k));
  /** Foam round something in the water: a few crescents with pointed ends. */
  const foam = (x, z, rx, rz, w, seed, arcs = 4, n = 8) => { for (let k = 0; k < arcs; k++) { const from = (k / arcs) * PI * 2 + seed * 1.3, long = (PI * 2 / arcs) * (0.62 + 0.24 * Math.sin(seed * 3 + k * 2)), at = (i, s) => { const u = i / n, a = from + u * long, g = Math.sin(u * PI) * w * s + (k % 2) * w * 0.5; return [x + Math.cos(a) * (rx + g), z + Math.sin(a) * (rz + g)]; }; for (let i = 0; i < n; i++) flat([at(i, -0.35), at(i + 1, -0.35), at(i + 1, 0.65), at(i, 0.65)], WATER + 0.014, C.white); } };
  /** A thin sheet with an outline: a sail or a flag. `rows` of points, thick along z. */
  const sheet = (rows, c, th = 0.03) => skin(rows.map((r) => [...r.map(([x, y, z]) => [x, y, z + th / 2]), ...[...r].reverse().map(([x, y, z]) => [x, y, z - th / 2])]), c, { smooth: false, caps: true });

  t.chunk("sea", () => flat([[-420, 90], [520, 90], [520, -320], [-420, -320]], WATER, C.blue, SEA));

  /* ---------- The pier and the piles of the bridge ---------- */
  const pile = (x, z, top, r = 0.13) => { t.pen(0.7, () => { tube([[x + (z > 4 ? 0.03 : -0.03), -2.7, z + (z > 4 ? 0.12 : -0.12)], [x, top, z]], r, C.wood2, { n: 9 }); turned(x, z, [[r + 0.015, top], [r + 0.03, top + 0.06], [0, top + 0.13]], C.wood, { n: 9 }); }); t.bare(() => turned(x, z + (z > 4 ? 0.09 : -0.09), [[r + 0.012, -1.75], [r + 0.012, -1.35]], "#7c8a5c", { n: 9 })); foam(x, z + (z > 4 ? 0.09 : -0.09), r + 0.08, r + 0.07, 0.1, Math.round(x), 2, 6); };
  t.chunk("pier", () => {
    t.pen(0.85, () => { for (let i = 0; i < 6; i++) box(61 + i * 0.5 + 0.015, 61.5 + i * 0.5 - 0.015, -0.16, 0, 2.2 - (i % 2) * 0.05, 6.6 + (i % 3) * 0.04, i % 2 ? C.wood : "#e9b176"); for (const z of [2.55, 6.2]) box(61, 64, -0.42, -0.16, z - 0.12, z + 0.12, C.wood2); });
    for (const x of [62.2, 63.7]) for (const z of [2.3, 6.5]) pile(x, z, 0.95, 0.15);
    for (const z of [2.3, 6.5]) t.bare(() => tube([[60.8, 0.85, z], [61.5, 0.72, z], [62.2, 0.86, z], [62.95, 0.7, z], [63.7, 0.86, z]], 0.028, "#f0dcb8", { n: 6 }));
    // the way to the island, on a board
    t.pen(0.8, () => { for (const x of [61.35, 63.35]) { post(x, 1.95, 0.085, -0.3, 3.35, C.wood2, { n: 9 }); ball(x, 3.42, 1.95, 0.12, C.orange, { n: 10, rows: 7 }); } pull("z", [[61.05, 2.4], [63.3, 2.4], [63.95, 2.82], [63.3, 3.24], [61.05, 3.24]], 1.98, 2.12, C.navy); }); stroke("z", [[61.15, 2.49], [63.27, 2.49], [63.78, 2.82], [63.27, 3.15], [61.15, 3.15]], 2.13, 0.14, { loop: true, c: C.cream }); sign("B1", [62.1, 2.83, 2.135], 1.3, C.cream, 0.62); t.quiet(() => { for (const [a, b] of [[[62.72, 2.79], [63.1, 2.86]]]) face([[a[0], a[1], 2.135], [b[0], a[1], 2.135], [b[0], b[1], 2.135], [a[0], b[1], 2.135]], [0, 0, 1], C.orange); face([[63.02, 2.68, 2.135], [63.4, 2.825, 2.135], [63.02, 2.97, 2.135]], [0, 0, 1], C.orange); });
  });
  t.chunk("piles", () => { for (let i = 1; i < PLANKS; i += 3) { const x = PIER + 0.5 + i; for (const z of [2.55, 6.25]) pile(x, z, 1.05); t.pen(0.65, () => box(x - 0.1, x + 0.1, -0.36, -0.17, 2.25, 6.55, C.wood2)); t.quiet(() => { tube([[x + 0.14, -1.55, 2.5], [x + 0.14, -0.4, 6.2]], 0.045, C.wood2, { n: 6 }); tube([[x - 0.14, -1.55, 6.3], [x - 0.14, -0.4, 2.6]], 0.045, C.wood2, { n: 6 }); }); } });
  for (let i = 0; i < PLANKS; i++) t.chunk(`@plank${i}`, () => {
    const r = dice(i + 60), post3 = i % 3 === 1; for (const [a, b] of [[-0.485, -0.015], [0.015, 0.485]]) { const d = r() * 0.12; t.pen(0.8, () => box(a, b, -0.16, 0, 2.42 + d, 6.38 + d - r() * 0.1, [C.wood, "#e9b176", "#cf8f50"][Math.floor(r() * 3)])); t.fine(() => t.quiet(() => { for (const z of [2.72, 6.08]) for (const x of [a + 0.12, b - 0.12]) face(round(6, 0.026, 0.026, x, z).map(([u, v]) => [u, 0.004, v]), [0, 1, 0], INK); })); }
    if (post3) { const from = i === 1 ? -1.8 : -3; for (const z of [2.55, 6.25]) { t.bare(() => tube(Array.from({ length: 9 }, (_, j) => [from + (j / 8) * -from, 0.98 - Math.sin((j / 8) * PI) * 0.26, z]), 0.03, "#f0dcb8", { n: 6 })); if (i % 6 === 1) { t.pen(0.6, () => { turned(0, z, [[0.05, 1.16], [0.11, 1.2], [0.11, 1.24]], C.iron, { n: 8 }); t.bare(() => turned(0, z, [[0.1, 1.24], [0.13, 1.5]], C.glow, { n: 8, k: LAMP })); turned(0, z, [[0.17, 1.5], [0.15, 1.55], [0.04, 1.68], [0, 1.74]], C.iron, { n: 8 }); }); } } }
  });

  /* ---------- The island ---------- */
  const IX = ISLAND, IZ = 4.4, coastSteps = 44;
  const coast = (k, y) => Array.from({ length: coastSteps }, (_, i) => {
    const a = (i / coastSteps) * PI * 2;
    const radius = 6.6 + 0.42 * Math.sin(2 * a + 1) + 0.3 * Math.sin(3 * a + 0.4) + 0.16 * Math.sin(5 * a + 2);
    return [IX + Math.cos(a) * radius * k, y, IZ + Math.sin(a) * radius * k];
  });
  const palm = (x, y, z, h, bend, seed) => {
    const r = dice(seed), top = [x + bend, y + h, z]; t.pen(0.8, () => tube(Array.from({ length: 23 }, (_, i) => { const k = i / 22; return [x + bend * k * k, y + h * k, z]; }), (k) => mix(0.24, 0.13, k) * (Math.round(k * 22) % 2 ? 1.12 : 0.92), C.wood2, { n: 9 }));
    t.at(top, {}, () => {
      const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + r() * 0.3, l = 2.2 + r() * 0.5, up = 0.55 + r() * 0.45, S = 13; t.at([0, 0, 0], { ry: a }, () => t.wind((u) => Math.min(1, u / 2.4) * 0.7, () => t.pen(0.65, () => skin(Array.from({ length: S }, (_, j) => { const k = j / (S - 1), u = l * Math.sin(k * 1.5) * 1.0, v = up * Math.sin(k * 2.1) - k * k * 1.5, w = 0.36 * Math.sin(PI * Math.min(1, 0.12 + k * 0.88)) * (j % 2 ? 1 : 0.62) + 0.015; return [[u, v - 0.12 * w, -w], [u, v + 0.055, 0], [u, v - 0.12 * w, w], [u, v - 0.02, 0]]; }), i % 3 === 1 ? C.leaf3 : i % 2 ? C.leaf : C.leaf2, { smooth: false, caps: false })))); }
      t.pen(0.55, () => { for (const [a, b, c] of [[0.14, -0.14, 0.14], [-0.16, -0.12, 0.1], [0.02, -0.17, -0.15]]) ball(a, b, c, 0.13, C.bark, { n: 9, rows: 7 }); ball(0, 0, 0, 0.16, C.leaf2, { n: 9, rows: 6 }); });
    });
  };
  const rock = (x, y, z, s, seed) => { const r = dice(seed), n = 7; t.pen(0.8, () => skin([1, 0.94, 0.55, 0.08].map((k, i) => Array.from({ length: n }, (_, j) => { const a = (j / n) * PI * 2 + i * 0.2, q = s * k * (0.85 + r() * 0.3); return [x + Math.cos(a) * q, y + s * [-0.3, 0.25, 0.62, 0.72][i] * (0.9 + r() * 0.2), z + Math.sin(a) * q * 0.8]; })), ["#b9b3c9", "#cdc6da", "#a79fbb"][seed % 3], { smooth: false, caps: true })); };
  t.chunk("island", () => {
    t.pen(0.9, () => { skin([coast(1.16, -2.7), coast(1.03, -1.62), coast(0.97, -1.2)], tone(C.sand, 0.86), {}); skin([coast(0.97, -1.2), coast(0.9, -0.42), coast(0.82, -0.08), coast(0.72, 0)], C.sand, {}); }); t.bare(() => face(coast(0.72, 0), [0, 1, 0], C.sand));
    const shoreline = coast(1, 0);
    const at = (i, k) => {
      const p = shoreline[i % coastSteps], g = 1.06 + k * (0.035 + 0.02 * Math.sin(i * 1.3));
      return [IX + (p[0] - IX) * g, IZ + (p[2] - IZ) * g];
    };
    for (let i = 0; i < coastSteps; i++) flat([at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)], WATER + 0.016, C.white);
    for (let i = 0; i < coastSteps; i++) if (i % 5) flat([at(i, 2.4), at(i + 1, 2.4), at(i + 1, 3), at(i, 3)], WATER + 0.013, tone(C.blue, 1.5));
    // grass, tufts, rocks and shells
    const grass = [1, 0.93, 0.7, 0.35].map((k, i) => Array.from({ length: 26 }, (_, j) => { const a = (j / 26) * PI * 2, q = (3.1 + 0.3 * Math.sin(a * 3 + 1) + 0.2 * Math.sin(a * 5)) * k; return [IX + 1.7 + Math.cos(a) * q * 1.12, [-0.02, 0.2, 0.4, 0.5][i], 2.5 + Math.sin(a) * q * 0.8]; }));
    t.pen(0.7, () => skin(grass, "#6db37c"));
    t.bare(() => face(grass.at(-1), [0, 1, 0], "#6db37c"));
    const r = dice(77); t.pen(0.45, () => { for (let i = 0; i < 16; i++) { const a = r() * PI * 2, q = r() * 2.7, x = IX + 1.7 + Math.cos(a) * q, z = 2.7 + Math.sin(a) * q * 0.75; for (const d of [-0.3, 0, 0.3]) t.at([x, 0.12 + (1 - q / 3) * 0.3, z], { rz: d, ry: d * 2 }, () => pull("z", [[-0.04, 0], [0.04, 0], [0, 0.34]], -0.01, 0.01, i % 2 ? C.leaf : C.leaf3)); } });
    rock(IX - 4.6, -1.15, 9.3, 0.85, 1); rock(IX - 3.6, -1.2, 9.9, 0.55, 2); rock(IX + 5.7, -0.9, 7.2, 1.0, 3); rock(IX + 6.5, -1.3, 6.0, 0.6, 4); rock(IX + 5.4, -0.4, 0.4, 0.8, 5); rock(IX - 5.2, -0.6, 0.2, 0.7, 7);
    for (const [x, z, c, s] of [[IX - 2.2, 7.6, C.orange, 0.2], [IX + 3.6, 7.3, C.pink, 0.17]]) t.at([x, 0.02, z], { rx: -PI / 2, rz: 0.4 }, () => t.pen(0.45, () => pull("z", Array.from({ length: 10 }, (_, j) => { const a = (j * PI) / 5, q = j % 2 ? s * 0.42 : s; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0, 0.05, c)));
    palm(IX + 3.7, 0.3, 0.9, 4.9, 0.8, 5); palm(IX - 2.6, 0, 0.7, 3.5, -0.7, 9);
    // a fire for the evening
    { const x = IX + 0.9, z = 7.2; t.pen(0.55, () => { for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; ball(x + Math.cos(a) * 0.46, 0.05, z + Math.sin(a) * 0.4, 0.13, ["#b9b3c9", "#cdc6da"][i % 2], { sy: 0.8, n: 7, rows: 5 }); } for (const a of [0.4, 1.5, 2.6]) tube([[x - Math.cos(a) * 0.34, 0.08, z - Math.sin(a) * 0.3], [x + Math.cos(a) * 0.12, 0.34, z + Math.sin(a) * 0.1]], 0.06, C.bark, { n: 7, caps: true }); }); t.wind((_, y) => y * 0.5, () => t.pen(0.5, () => { for (const [a, b, h, c] of [[0, 0, 0.95, "#ff8a3d"], [0.16, 0.06, 0.6, C.yellow], [-0.15, 0.08, 0.68, C.yellow]]) turned(x + a, z + b, [[0.04, 0.1], [0.17, 0.26], [0.13, 0.46], [0.05, h * 0.82], [0, h]], c, { n: 8, k: LAMP }); })); print("glow", [x, 0.6, z + 0.4], 4.6, { night: true }); }
    t.at([IX - 1.0, 0, 7.7], { ry: 0.5 }, () => t.pen(0.6, () => { tube([[-0.75, 0.16, 0], [0.75, 0.16, 0]], 0.17, C.bark, { n: 9, caps: true }); })); // a log to sit on
  });
  t.chunk("flag", () => {
    const x = IX - 1.55, z = 2.6, H = 6.7; t.pen(0.75, () => { t.bare(() => { for (let i = 0; i < 12; i++) turned(x, z, [[0.095, (i * H) / 12], [0.095, ((i + 1) * H) / 12]], i % 2 ? C.white : C.orange, { n: 10 }); }); t.hull(() => turned(x, z, [[0.095, 0], [0.095, H]], INK, { n: 10 })); ball(x, H + 0.13, z, 0.19, C.brass, { n: 12, rows: 8 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; ball(x + Math.cos(a) * 0.24, 0.06, z + Math.sin(a) * 0.22, 0.15, ["#b9b3c9", "#cdc6da"][i % 2], { sy: 0.8, n: 7, rows: 5 }); } });
    const w = 3.7, h = 2.2, y = H - 0.25, n = 12; t.wind((a) => Math.min(1, Math.max(0, (a - x - 0.08) / w) * 1.7), () => sheet(Array.from({ length: n + 1 }, (_, i) => [[x + 0.08 + (w * i) / n, y - h, z], [x + 0.08 + (w * i) / n, y, z]]), C.orange, 0.04)); sign("B1", [x + 0.08 + w * 0.5, y - h * 0.5, z + 0.075], 3, C.cream, 1.65, { w });
  });
  t.chunk("hut", () => t.at([IX + 0.7, 0.34, -0.3], { ry: -0.12 }, () => { // a bar under a straw roof
    t.pen(0.85, () => { box(-1.7, 1.7, -0.4, 0.1, -1.1, 1.1, C.wood2); box(-1.45, 1.45, 0.1, 1.05, -0.85, 0.75, C.salmon); box(-1.6, 1.6, 1.05, 1.15, -0.95, 0.98, C.white); for (const a of [-1.36, 1.36]) for (const b of [-0.8, 0.68]) post(a, b, 0.07, 1.1, 2.4, C.wood2, { n: 8 }); });
    t.quiet(() => { t.light(0.25, () => { face([[-1.36, 1.15, -0.84], [1.36, 1.15, -0.84], [1.36, 2.4, -0.84], [-1.36, 2.4, -0.84]], [0, 0, 1], "#ffcf87", ROOM); }); for (let i = 0; i < 6; i++) face([[-1.4 + i * 0.48, 0.14, 0.756], [-1.16 + i * 0.48, 0.14, 0.756], [-1.16 + i * 0.48, 1.02, 0.756], [-1.4 + i * 0.48, 1.02, 0.756]], [0, 0, 1], C.cream); });
    t.pen(0.45, () => { box(-1.2, 1.2, 1.72, 1.78, -0.84, -0.6, C.wood); for (let i = 0; i < 9; i++) turned(-1.05 + i * 0.26, -0.72, [[0.055, 1.78], [0.055, 1.98], [0.02, 2.06], [0.02, 2.14], [0, 2.14]], [C.green, C.orange, C.navy, C.red][i % 4], { n: 8 }); for (const [a, c] of [[-0.7, C.orange], [0.1, C.yellow], [0.8, C.pink]]) { turned(a, 0.5, [[0.04, 1.15], [0.09, 1.36], [0.08, 1.36]], c, { n: 10 }); ball(a + 0.08, 1.38, 0.5, 0.045, C.orange, { n: 7, rows: 5 }); } });
    const straw = [[2.15, 2.2], [1.72, 2.62], [1.6, 2.6], [1.15, 3.08], [1.02, 3.06], [0.42, 3.62], [0, 3.86]]; t.pen(0.85, () => turned(0, -0.05, straw, "#eec06a", { n: 18, sz: 0.74 })); t.fine(() => { for (let i = 0; i < 26; i++) { const a = (i / 26) * PI, c = Math.cos(a), s = Math.sin(a) * 0.74; for (const [r0, y0, r1, y1] of [[2.12, 2.23, 1.8, 2.54], [1.58, 2.63, 1.22, 3.0], [1.0, 3.09, 0.55, 3.5]]) t.bare(() => tube([[c * r0, y0 + 0.02, s * r0 - 0.05], [c * r1, y1 + 0.02, s * r1 - 0.05]], 0.012, "#c98f3a", { n: 3 })); } });
    t.pen(0.5, () => { for (let i = 0; i < 9; i++) { const a = (i / 8) * PI; ball(Math.cos(a) * 2.05, 2.06, Math.sin(a) * 2.05 * 0.74 - 0.05, 0.09, C.glow, { n: 8, rows: 6, k: LAMP }); } }); print("glow", [0, 1.8, 1.7], 4.4, { night: true });
    for (const a of [-0.8, 0.2]) t.pen(0.55, () => { turned(a, 1.45, [[0.2, 0.62], [0.22, 0.68], [0, 0.68]], C.orange, { n: 12 }); t.bare(() => { for (const b of [-0.13, 0.13]) tube([[a + b, 0.62, 1.45], [a + b * 1.5, -0.3, 1.45 + b]], 0.025, C.wood2, { n: 5 }); }); });
  }));

  /* ---------- Boats ---------- */
  /** A hull: length, beam, height of the side; `open`: one can look into it. */
  const hull = (L, B, H, c, rim, open) => {
    const n = 13, half = (u) => (B / 2) * (u < 0.45 ? mix(0.74, 1, Math.sin((u / 0.45) * PI * 0.5)) : Math.pow(Math.max(0, 1 - ((u - 0.45) / 0.55) ** 2.2), 0.72)), top = (u) => H * (0.86 + 0.5 * Math.max(0, u - 0.35) ** 1.8), keel = (u) => -0.34 * H + H * 0.9 * Math.max(0, u - 0.62) ** 2 * 3.2, X = (u) => (u - 0.5) * L + (u > 0.9 ? 0.1 * L * (u - 0.9) : 0);
    const ring = (u, k = 1, lift = 0) => { const b = half(u) * k + 0.004, y = top(u), q = Math.min(keel(u) + lift, y - 0.02); return [[X(u), y, -b], [X(u), mix(q, y, 0.55), -b * 0.97], [X(u), mix(q, y, 0.18), -b * 0.72], [X(u), q, 0], [X(u), mix(q, y, 0.18), b * 0.72], [X(u), mix(q, y, 0.55), b * 0.97], [X(u), y, b]]; }, U = Array.from({ length: n }, (_, i) => i / (n - 1));
    t.pen(0.9, () => { skin(U.map((u) => ring(u)), c, { loop: false }); face(ring(0), [-1, 0, 0], c); }); const line = [...U.map((u) => [X(u), top(u), -half(u)]), ...[...U].reverse().map((u) => [X(u), top(u), half(u)])];
    if (open) { t.quiet(() => { const inner = U.map((u) => ring(Math.min(u, 0.985), 0.93, H * 0.16)); for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 6; j++) { const a = inner[i][j], b = inner[i][j + 1], d = inner[i + 1][j + 1], e = inner[i + 1][j]; face([a, b, d, e], [0, 0.7, j < 3 ? 0.7 : -0.7], j === 2 || j === 3 ? tone(C.wood, 0.9) : C.wood); } }); } else t.bare(() => { for (let i = 0; i + 1 < n; i++) face([line[i], line[i + 1], line[line.length - 2 - i], line[line.length - 1 - i]].map(([x, y, z]) => [x, y - 0.06, z]), [0, 1, 0], C.wood); });
    t.pen(0.7, () => tube(line, 0.05, rim, { n: 7, loop: true })); return { half, top, X };
  };
  const sailboat = (name, c, sail, band) => t.chunk(name, () => {
    const h = hull(4.8, 1.7, 0.95, c, C.white, false); t.quiet(() => { for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = i / 10 * 0.86, b = (i + 1) / 10 * 0.86, p = (u, y) => [h.X(u), y + h.top(u) - 0.36, s * (h.half(u) * 0.995 + 0.012)]; face([p(a, 0), p(b, 0), p(b, 0.1), p(a, 0.1)], [0, 0, s], C.white); } });
    t.pen(0.75, () => { puffy("z", [[-1.3, 0.72], [0.5, 0.78], [0.32, 1.22], [-1.3, 1.22]], -0.46, 0.46, 0.08, C.white); tube([[0.62, 0.7, 0], [0.62, 6.1, 0]], (k) => mix(0.065, 0.04, k), C.wood, { n: 8 }); tube([[0.6, 1.62, 0], [-2.1, 1.5, 0.28]], 0.045, C.wood, { n: 7, caps: true }); tube([[-2.35, 0.86, 0], [-1.75, 1.2, 0.1]], 0.03, C.wood2, { n: 6 }); });
    for (const x of [-0.95, -0.45, 0.05]) t.at([x, 0.99, 0.46], {}, () => { plate(round(12, 0.105), -0.01, 0.012, C.glass, { k: GLASS, weight: 0.5 }); });
    const main = (y0, y1, paint) => { const R = 7, at = (y) => { const k = (y - 1.68) / 4.2, l = 2.55 * (1 - k) ** 0.86; return Array.from({ length: 7 }, (_, j) => { const q = j / 6; return [0.55 - l * q, y - q * 0.06, 0.28 * q * (1 - k) + Math.sin(q * PI) * 0.3 * (1 - k * 0.6)]; }); }; t.pen(0.8, () => sheet(Array.from({ length: R }, (_, i) => at(mix(y0, y1, i / (R - 1)))), paint)); };
    main(1.68, 3.5, sail); main(3.5, 4.3, band); main(4.3, 5.84, sail); t.pen(0.8, () => sheet(Array.from({ length: 8 }, (_, i) => { const k = i / 7, y = mix(1.1, 5.1, k), a = mix(2.42, 0.72, k), l = 1.62 * (1 - k); return Array.from({ length: 5 }, (_, j) => { const q = j / 4; return [a - l * q, y + q * 0.12, Math.sin(q * PI) * 0.24 * (1 - k)]; }); }), band));
    t.bare(() => { tube([[2.46, 0.98, 0], [0.64, 5.9, 0]], 0.012, INK, { n: 4 }); tube([[-2.36, 0.88, 0], [0.62, 6.05, 0]], 0.012, INK, { n: 4 }); }); t.wind((x) => Math.min(1, (0.62 - x) / 0.6), () => t.pen(0.5, () => pull("z", [[0.6, 5.98], [-0.05, 6.13], [0.6, 6.3]], -0.012, 0.012, c)));
    t.pen(0.5, () => { for (const x of [-1.5, 0.9]) t.at([x, 0.4, 0.92], {}, () => turned(0, 0, [[0.03, -0.2], [0.1, -0.12], [0.1, 0.12], [0.03, 0.2]], C.orange, { n: 9 })); });
  });
  sailboat("@boat0", C.orange, C.white, C.yellow); sailboat("@boat1", C.white, C.cream, C.orange); sailboat("@boat2", C.pink, C.white, C.pink);
  const seat = (h, u) => { const w = Math.min(h.half(u - 0.05), h.half(u + 0.05)) - 0.09; return [-w, w]; };
  const dinghy = (name, c, rim, rope) => t.chunk(name, () => t.at(rope.at(-1).map((v) => -v), {}, () => { const h = hull(3.1, 1.34, 0.62, c, rim, true); t.pen(0.6, () => { for (const u of [0.24, 0.5, 0.74]) box(h.X(u) - 0.11, h.X(u) + 0.11, h.top(u) - 0.17, h.top(u) - 0.11, ...seat(h, u), C.wood); }); t.pen(0.5, () => { for (const s of [-1, 1]) { tube([[-1.02, 0.54, s * 0.17], [0.4, 0.62, s * 0.24]], 0.026, C.wood2, { n: 6 }); t.at([0.57, 0.63, s * 0.25], { ry: -s * 0.05 }, () => puffy("y", soft(-0.24, 0.24, -0.08, 0.08, 0.06, 3), -0.015, 0.02, 0.01, C.wood2)); } }); t.pen(0.3, () => t.airy(() => tube([[1.56, 0.6, 0], ...rope], 0.022, "#f0dcb8", { n: 6 }))); }));
  dinghy("@dinghy0", C.navy, C.white, [[1.95, 0.42, -0.2], [2.35, 0.36, -0.42], [2.78, 0.42, -0.62], [3.17, 0.59, -0.8]]); dinghy("@dinghy1", C.orange, C.cream, [[1.52, 0.42, -0.45], [1.3, 0.36, -0.98], [1.05, 0.43, -1.42], [0.825, 0.59, -1.79]]); // the rope ends at the bollard on the landing, and that is the point each boat swings about
  t.chunk("@fisher", () => { const h = hull(4.6, 1.8, 0.92, C.sky, C.white, false); t.pen(0.75, () => { puffy("z", [[-1.1, 0.72], [0.35, 0.76], [0.28, 1.95], [-1.1, 1.95]], -0.5, 0.5, 0.08, C.white); box(-1.25, 0.5, 1.95, 2.05, -0.62, 0.62, C.orange); tube([[-0.4, 2, 0], [-0.4, 3, 0]], 0.035, C.wood, { n: 6 }); }); for (const x of [-0.78, -0.1]) t.at([x, 1.46, 0.5], {}, () => plate(soft(-0.2, 0.2, -0.2, 0.2, 0.05, 2), -0.01, 0.012, C.glass, { k: GLASS, weight: 0.5 })); t.pen(0.5, () => { for (const [x, c] of [[1.1, C.wood], [1.5, "#e6b77c"]]) box(x - 0.18, x + 0.18, h.top(0.7) - 0.1, h.top(0.7) + 0.2, -0.25, 0.25, c); for (const [x, z] of [[-1.6, 0.2], [-1.9, -0.2]]) ball(x, 0.86, z, 0.17, C.orange, { n: 9, rows: 7 }); ball(-0.4, 3.02, 0, 0.07, C.glow, { n: 7, rows: 5, k: LAMP }); }); t.wind((x) => Math.min(1, (-0.4 - x) / 0.5), () => t.pen(0.5, () => pull("z", [[-0.42, 2.6], [-0.95, 2.62], [-0.95, 2.95], [-0.42, 2.95]], -0.01, 0.01, C.yellow))); });
  t.chunk("wakes", () => { for (const [x, z, a, b, s] of [[71, -13, 2.5, 0.95, 1], [88, -19, 2.5, 0.95, 2], [108, -24, 2.5, 0.95, 3], [29.8, 11.9, 1.6, 0.72, 4], [34.6, 12.3, 1.6, 0.72, 5], [45.2, 13.4, 2.4, 1, 6]]) foam(x, z, a, b, 0.2, s); });

  /* ---------- Gulls and clouds ---------- */
  t.chunk("@gull", () => { // the body looks along z; the wings are parts of their own and turn about it
    t.pen(0.75, () => { t.at([0, 0, 0], { rx: PI / 2 - 0.25 }, () => turned(0, 0, [[0, -0.42], [0.1, -0.26], [0.15, 0], [0.11, 0.24], [0, 0.36]], C.white, { n: 10, smooth: true })); ball(0, 0.13, 0.33, 0.1, C.white, { n: 10, rows: 7 }); });
    t.bare(() => { t.at([0, 0.11, 0.42], { rx: PI / 2 }, () => turned(0, 0, [[0.035, 0], [0, 0.13]], C.orange, { n: 6 })); for (const s of [-1, 1]) ball(s * 0.06, 0.16, 0.405, 0.018, INK, { n: 5, rows: 4 }); });
  });
  for (const [name, s] of [["@wingr", 1], ["@wingl", -1]]) t.chunk(name, () => t.pen(0.75, () => { for (const [a, b, c] of [[0, 5, C.white], [4, 7, INK]]) { const W = [[0.04, 0.05, 0.17], [0.26, 0.2, 0.19], [0.5, 0.29, 0.18], [0.76, 0.27, 0.15], [1.0, 0.18, 0.12], [1.2, 0.07, 0.08], [1.36, -0.03, 0.03]].slice(a, b); skin(W.map(([x, y, w]) => [[s * x, y, w], [s * x, y + 0.03, 0], [s * x, y - 0.03, -w * 1.3], [s * x, y - 0.025, 0]]), c, { smooth: false, caps: true }); } }));
  const cloud = (name, B) => t.chunk(name, () => t.pen(1.1, () => { for (const [x, y, r, s = 0.74] of B) ball(x, y, 0, r, C.white, { sy: s, n: 18, rows: 9, sz: 0.6 }); }));
  cloud("@cloud0", [[0, 0, 2.6], [-3, -0.4, 1.7], [3.1, -0.3, 2], [1.2, 1.1, 1.7], [-1.5, 0.8, 1.5]]); cloud("@cloud1", [[0, 0, 2.1], [2.3, -0.3, 1.5], [-2.2, -0.3, 1.3], [0.7, 0.7, 1.4]]);

  /* ---------- The streets behind and the clock tower ---------- */
  const back = ([x, w, h, c, roof], j) => t.chunk(`back${j}`, () => {
    const z = -10.5, d = 5.5, r = x + w, m = x + w / 2, rnd = dice(j + 200), trim = c === C.white || c === C.cream ? C.salmon : C.cream; t.pen(0.9, () => box(x, r, 0, h, z - d, z, c));
    if (roof === "tile") { M.tiles(x - 0.15, r + 0.15, [z + 0.45, h - 0.25], [z - d / 2, h + 1.75], j + 70); M.ridge(x - 0.15, r + 0.15, z - d / 2, h + 1.78); t.pen(0.85, () => pull("x", [[z, h - 0.1], [z - d / 2, h + 1.6], [z - d, h - 0.1]], x + 0.02, r - 0.02, c)); M.chimney(j % 2 ? x + 0.9 : r - 0.9, h + 1.9, z - 1.7, trim, 1); }
    else { t.pen(0.85, () => { box(x - 0.12, r + 0.12, h, h + 0.22, z - d - 0.1, z + 0.14, trim); box(x, r, h + 0.22, h + 0.7, z - 0.16, z, c); }); t.pen(0.7, () => { box(m - 0.8, m + 0.8, h + 0.2, h + 1.9, z - 3.4, z - 1.9, c); box(m - 0.95, m + 0.95, h + 1.9, h + 2.03, z - 3.55, z - 1.75, trim); }); t.bare(() => { for (const a of [x + 0.4, r - 0.4]) tube([[a, h, z - 1.1], [a, h + 1.7, z - 1.1]], 0.03, INK, { n: 5 }); }); laundry(x + 0.4, r - 0.4, h + 1.62, z - 1.1, j + 9); }
    const n = Math.max(2, Math.round(w / 1.9)); for (let y = h - 2.05; y > 4.6; y -= 2.5) for (let i = 0; i < n; i++) { const a = x + (w * (i + 0.5)) / n, lit = rnd(); t.at([a, y, z], {}, () => { const o = { x0: -0.36, x1: 0.36, y0: 0, y1: 1.3, d: 0 }; M.surround(o, trim, 0.09); t.light(lit > 0.4 ? lit : 0, () => t.quiet(() => face([[-0.36, 0, 0.01], [0.36, 0, 0.01], [0.36, 1.3, 0.01], [-0.36, 1.3, 0.01]], [0, 0, 1], C.glass, GLASS))); t.bare(() => { box(-0.022, 0.022, 0, 1.3, 0, 0.04, C.white, { back: false }); box(-0.36, 0.36, 0.78, 0.82, 0, 0.04, C.white, { back: false }); }); const p = [C.sky, C.green, C.orange, C.navy][(j + 1) % 4]; if (rnd() < 0.85) for (const s of [-1, 1]) plate(rect(s < 0 ? -0.82 : 0.47, s < 0 ? -0.47 : 0.82, -0.02, 1.32), 0, 0.05, p, { weight: 0.5 }); }); }
  });
  [[-7.4, 5, 8.6, C.salmon, "tile"], [-1.6, 5.6, 11.4, C.white, "flat"], [4.8, 4.8, 9.6, C.yellow, "tile"], [10, 5, 12.2, C.cream, "tile"], [20.4, 5.2, 12.8, C.pink, "flat"], [26.4, 6, 10.4, C.white, "tile"], [33, 5, 12.4, C.orange, "tile"], [38.6, 5.2, 13.2, C.cream, "flat"], [44.6, 4.8, 10.6, C.blue, "tile"], [50.2, 5.6, 9.4, C.salmon, "tile"], [56.2, 4.2, 7.2, C.yellow, "flat"]].forEach(back);
  t.chunk("tower", () => {
    const [cx, cy, cz] = CLOCK, w = 1.9, z = cz - 0.06, T = 13.4, h = T + 2.7; t.pen(1, () => { box(cx - w, cx + w, 0, T, z - 2 * w, z, C.cream); box(cx - w - 0.2, cx + w + 0.2, T, T + 0.3, z - 2 * w - 0.2, z + 0.2, C.orange); box(cx - w - 0.1, cx + w + 0.1, 9.75, 10, z - 2 * w - 0.1, z + 0.12, C.orange); });
    for (const d of [-1, 1]) { let i = 0; for (let y = 6; y < T - 0.4; y += 0.46, i++) { const l = i % 2 ? 0.3 : 0.5; if (y < 9.3 || y > 9.95) t.at([0, 0, z], {}, () => plate(rect(d < 0 ? cx - w : cx + w - l, d < 0 ? cx - w + l : cx + w, y, y + 0.4), 0, 0.05, tone(C.cream, 0.92), { weight: 0.35 })); } }
    t.at([0, 0, z], {}, () => { plate(round(40, 1.46, 1.46, cx, cy), 0, 0.05, C.orange, { weight: 1 }); }); print("clock", [cx, cy, cz + 0.004], 2.56, { own: 0.3 });
    // the belfry: four open arches and a bell
    const b = 1.5, zc = z - w; for (let i = 0; i < 4; i++) t.at([cx, 0, zc], { ry: (i * PI) / 2 }, () => t.at([0, 0, b], {}, () => { const o = { x0: -0.8, x1: 0.8, y0: T + 0.55, y1: h - 0.35, d: 0.42, rise: 0.8 }; M.wall(-b, b, T + 0.3, h, [o], C.cream); M.surround(o, C.orange, 0.13, false); })); t.hull(() => box(cx - b, cx + b, T + 0.3, h, zc - b, zc + b, INK)); t.bare(() => box(cx - b + 0.4, cx + b - 0.4, T + 0.3, T + 0.5, zc - b + 0.4, zc + b - 0.4, C.stone2));
    t.pen(0.7, () => { turned(cx, zc, [[0.6, T + 0.86], [0.58, T + 0.93], [0.4, T + 1.24], [0.34, T + 1.58], [0.15, T + 1.75], [0, T + 1.78]], C.brass, { n: 18 }); ball(cx, T + 0.82, zc, 0.12, INK, { n: 8, rows: 6 }); tube([[cx - b, T + 1.86, zc], [cx + b, T + 1.86, zc]], 0.07, C.wood2, { n: 6 }); });
    t.pen(0.95, () => { box(cx - b - 0.2, cx + b + 0.2, h, h + 0.28, zc - b - 0.2, zc + b + 0.2, C.orange); turned(cx, zc, [[2.05, h + 0.28], [1.95, h + 0.5], [1.5, h + 0.9], [0.75, h + 1.5], [0.24, h + 2.3]], C.tile, { n: 8, from: PI / 8 }); turned(cx, zc, [[0.3, h + 2.3], [0.3, h + 2.4], [0.1, h + 2.52]], C.brass, { n: 10 }); tube([[cx, h + 2.4, zc], [cx, h + 3.5, zc]], 0.045, INK, { n: 6 }); ball(cx, h + 2.75, zc, 0.13, C.brass, { n: 9, rows: 6 }); });
    // a weathervane in the shape of a cat
    t.at([cx, h + 3.2, zc], {}, () => { t.bare(() => { box(-0.72, 0.72, -0.03, 0.03, -0.03, 0.03, INK); pull("z", [[0.72, -0.14], [0.98, 0], [0.72, 0.14]], -0.02, 0.02, INK); }); t.pen(0.7, () => pull("z", [[-0.52, 0.1], [0.36, 0.1], [0.4, 0.42], [0.58, 0.5], [0.6, 0.78], [0.55, 0.98], [0.44, 0.84], [0.32, 0.84], [0.2, 0.98], [0.16, 0.7], [0.06, 0.56], [-0.3, 0.52], [-0.52, 0.72], [-0.62, 1.04], [-0.74, 1.0], [-0.66, 0.6]], -0.025, 0.025, C.orange)); });
    t.pen(0.7, () => { for (const [y, l] of [[5.4, 0.7], [7.9, 0.3]]) t.at([cx, y, z], {}, () => { const o = { x0: -0.3, x1: 0.3, y0: 0, y1: 1.25, d: 0, rise: 0.3 }; M.surround(o, C.orange, 0.12); t.light(l, () => t.quiet(() => face(arch(-0.3, 0.3, 0, 1.25, 0.3, 8).map(([a, e]) => [a, e, 0.01]), [0, 0, 1], C.glass, GLASS))); }); });
  });
  for (const [name, l, w] of [["@hour", 0.66, 0.085], ["@minute", 1.0, 0.055]]) t.chunk(name, () => t.bare(() => { pull("z", [[-w, -0.18], [w, -0.18], [w * 0.7, l * 0.82], [w * 1.9, l * 0.82], [0, l], [-w * 1.9, l * 0.82], [-w * 0.7, l * 0.82]], 0, 0.03, INK); pull("z", round(14, 0.12), 0.02, 0.05, C.orange); }));

  /* ---------- Far away: hills with cypresses and white houses, a lighthouse ---------- */
  t.chunk("hills", () => {
    const H = [[-64, -126, 48, 0.5, "#8fbfa0"], [4, -156, 62, 0.42, "#a4cba6"], [92, -148, 54, 0.46, "#8fbfa0"], [168, -132, 44, 0.42, "#a4cba6"], [-20, -118, 26, 0.5, "#b3d3a4"], [54, -128, 30, 0.44, "#b3d3a4"]], y0 = -9;
    for (const [x, z, r, s, c] of H) t.quiet(() => ball(x, y0, z, r, c, { sy: s, n: 44, rows: 14, sz: 0.6 })); for (const [x, z, r, s] of H) t.hull(() => ball(x, y0, z, r, INK, { sy: s, n: 44, rows: 14, sz: 0.6 }));
    const r = dice(5), on = ([x, z, q, s], a, f) => { const u = Math.cos(a) * q * f, k = Math.sqrt(1 - f * f); return [x + u, y0 + k * q * s, z + Math.sin(a) * q * f * 0.6]; };
    for (const h of H) for (let i = 0; i < 9; i++) { const [x, y, z] = on(h, r() * PI, 0.12 + r() * 0.5); if (i % 4 === 3) { t.pen(0.8, () => { box(x - 1.3, x + 1.3, y - 1.4, y + 1.5, z - 1, z + 1, C.white); pull("z", [[x - 1.6, y + 1.45], [x + 1.6, y + 1.45], [x, y + 2.5]], z - 1.2, z + 1.2, C.tile); }); } else t.pen(0.8, () => turned(x, z, [[0.35, y - 1], [0.8, y + 0.8], [0.62, y + 2.4], [0, y + 4.4 + r()]], i % 2 ? C.leaf2 : C.leaf, { n: 8 })); }
  });
  t.chunk("lighthouse", () => t.at([120, WATER, -75], { s: 1.33 }, () => {
    t.pen(1, () => { skin([[11, -1, 6.4], [10, 1, 5.8], [7.4, 2.6, 4.3], [4.2, 3.4, 2.6]].map(([a, y, b], i) => Array.from({ length: 16 }, (_, j) => { const q = (j / 16) * PI * 2, k = 1 + 0.1 * Math.sin(q * 3 + i) + 0.07 * Math.sin(q * 5 + i * 2); return [2 + Math.cos(q) * a * k, y, Math.sin(q) * b * k]; })), "#c9bfae", { smooth: false, caps: true }); ball(2, 3.0, 0, 4.4, "#8fbfa0", { sy: 0.2, n: 20, rows: 8 }); });
    t.bare(() => { const b = 5, r0 = 1.35, r1 = 0.95; for (let i = 0; i < b; i++) turned(0, 0, [[mix(r0, r1, i / b), 3.4 + i * 1.5], [mix(r0, r1, (i + 1) / b), 3.4 + (i + 1) * 1.5]], i % 2 ? C.white : C.orange, { n: 18 }); }); t.hull(() => turned(0, 0, [[1.35, 3.4], [0.95, 10.9]], INK, { n: 18 }));
    t.pen(0.8, () => { turned(0, 0, [[0.9, 10.8], [1.35, 11.0], [1.35, 11.16], [0.7, 11.16]], C.white, { n: 18 }); t.bare(() => turned(0, 0, [[0.62, 11.16], [0.62, 12.3]], C.glow, { n: 10, k: LAMP })); turned(0, 0, [[0.86, 12.3], [0.8, 12.42], [0.3, 13], [0, 13.2]], C.orange, { n: 14 }); box(3, 6.2, 3.2, 5.2, -1.2, 1.2, C.white); pull("z", [[2.6, 5.1], [6.6, 5.1], [4.6, 6.6]], -1.5, 1.5, C.tile); }); print("glow", [0, 11.7, 0.8], 15, { night: true });
  }));
};
