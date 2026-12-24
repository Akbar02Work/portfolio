// The street in front of the houses: paving, promenade and quay, lamps, trees, the post van, the café with its terrace.
import { C, GLASS, INK, LAMP, ROOM, dice, mix, rect, round, soft, tone } from "./town-kit.js";

export const street = ({ t, M, print, sign, laundry, VAN, TABLE }) => {
  const { box, pull, puffy, tube, turned, ball, face, stroke, plate, rim, post } = t, PI = Math.PI;
  const flat = (p, y, c, k) => t.quiet(() => face(p.map(([x, z]) => [x, y, z]), [0, 1, 0], c, k)), slab = (x0, x1, z0, z1, y, c) => flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, c), line = (p, y, w, c) => stroke("y", p, y, w, { c });
  /** A lamp shines on the air round it and on the ground under it. */
  const shine = (x, y, z, w, floor) => { print("glow", [x, y, z + 0.05], w, { night: true }); if (floor !== undefined) t.at([x, floor, z], { rx: -PI / 2 }, () => print("glow", [0, 0, 0], w * 1.5, { night: true })); };

  /* ---------- The ground ---------- */
  const EDGE = 47.6, X0 = -9, X1 = 61, GAP = [38.9, 40.3]; // the pavement ends at the café; the gap in the parapet leads down to the boats
  const joint = tone(C.stone, 0.68), half = 0.24, zWall = 9.2 - half, corner = X1 - half;
  const pillars = [X0 + half, -3, 3, 9, 15, 21, 27, 33, ...GAP, 45, 50.35, 56, corner];
  t.chunk("quay", () => {
    box(X0, X1, -2.6, 0, -24, 9.2, C.sand); t.pen(0.8, () => { box(X0, EDGE, 0, 0.14, -0.2, 2.7, C.cream); pull("y", rect(X0, X1, 7, 9.2), 0, 0.14, C.cream, { back: false }); });
    // Each bay stops at the pillars. The coping sits inside their faces, including at the turn.
    t.pen(0.9, () => {
      for (let i = 1; i < pillars.length; i++) {
        if (pillars[i] === GAP[1]) continue;
        const a = pillars[i - 1] + half, b = pillars[i] - half;
        box(a, b, 0.14, 0.6, zWall - 0.15, zWall + 0.15, C.white);
        box(a, b, 0.6, 0.72, zWall - 0.2, zWall + 0.2, C.stone);
        const blocks = Math.round((b - a) / 2);
        t.fine(() => { for (let j = 1; j < blocks; j++) {
          const x = mix(a, b, j / blocks);
          stroke("z", [[x, 0.6], [x, 0.72]], zWall + 0.205, 0.14, { c: joint });
        } });
      }
      for (const [a, b] of [[6.95, zWall - half], [-24, 1.75]]) {
        box(corner - 0.15, corner + 0.15, 0, 0.6, a, b, C.white);
        box(corner - 0.2, corner + 0.2, 0.6, 0.72, a, b, C.stone);
      }
    });
    slab(X0, EDGE, 2.4, 2.7, 0.143, C.stone); slab(X0, X1, 7, 7.28, 0.143, C.stone); slab(X0, EDGE, 2.7, 3.02, 0.004, tone(C.sand, 0.92)); slab(X0, X1, 6.72, 7, 0.004, tone(C.sand, 0.92));
  });
  const seam = tone(C.cream, 0.8), wall = C.stone2;
  for (let no = 0; no < 5; no++) t.chunk(`ground${no}`, () => {
    const x0 = X0 + no * 14, x1 = x0 + 14, r = dice(no * 7 + 3), cafe = no === 4, end = Math.min(x1, EDGE);
    // kerb stones and paving
    for (let x = x0 + 0.5; x < x1; x += 1.12) { if (x < EDGE) { line([[x, 2.4], [x, 2.7]], 0.147, 0.17, joint); stroke("z", [[x, 0.01], [x, 0.13]], 2.704, 0.17, { c: joint }); } line([[x, 7], [x, 7.28]], 0.147, 0.17, joint); stroke("z", [[x, 0.01], [x, 0.13]], 6.996, 0.17, { c: joint, s: -1 }); }
    t.fine(() => { for (const z of [0.55, 1.2, 1.8]) if (end > x0) line([[x0, z], [end, z]], 0.147, 0.13, seam); if (end > x0) for (let i = 0; i < 4; i++) { const z = [0.02, 0.55, 1.2, 1.8, 2.4]; for (let x = x0 + (i % 2) * 0.6; x < end; x += 1.2) line([[x, z[i]], [x, z[i + 1]]], 0.147, 0.13, seam); } });
    if (end > x0) line([[x0, 2.4], [end, 2.4]], 0.147, 0.2, joint); line([[x0, 7.28], [x1, 7.28]], 0.147, 0.2, joint);
    // the promenade: waves of small stones
    for (const [c, off] of [[tone(C.blue, 1.32), 0], ["#f7cfa8", 0.62]]) for (let x = x0; x < x1 - 0.01; x += 0.5) { const w = (u) => 7.62 + off + Math.sin(u * 1.35) * 0.17; flat([[x, w(x)], [x + 0.5, w(x + 0.5)], [x + 0.5, w(x + 0.5) + 0.25], [x, w(x) + 0.25]], 0.144, c); }
    // cobbles here and there
    if (!cafe) for (let i = 0; i < 9; i++) { const cx = mix(x0 + 0.6, x1 - 1.6, (i + r() * 0.8) / 9), cz = 3.3 + r() * 3, k = 3 + Math.floor(r() * 5); for (let j = 0; j < k; j++) { const a = cx + (j % 3) * 0.4 + (Math.floor(j / 3) % 2) * 0.2, b = cz + Math.floor(j / 3) * 0.25; flat(soft(a, a + 0.35, b, b + 0.2, 0.07, 2), 0.006, tone(C.sand, j % 2 ? 0.93 : 0.955)); } }
    // the quay wall: blocks, a wet strip and foam
    for (const y of [0, -0.62, -1.18]) stroke("z", [[x0, y], [x1, y]], 9.206, 0.2, { c: tone(wall, 0.62) });
    for (let i = 0; i < 3; i++) for (let x = x0 + (i % 2) * 0.9 + 0.2; x < x1; x += 1.8) { stroke("z", [[x, [0, -0.62, -1.18][i]], [x, [-0.62, -1.18, -1.7][i]]], 9.206, 0.2, { c: tone(wall, 0.62) }); const right = Math.min(x + 1.8, x1); if (r() < 0.24) t.quiet(() => face([[x, [0, -0.62, -1.18][i], 9.203], [right, [0, -0.62, -1.18][i], 9.203], [right, [-0.62, -1.18, -1.7][i], 9.203], [x, [-0.62, -1.18, -1.7][i], 9.203]], [0, 0, 1], tone(wall, 0.94))); }
    t.quiet(() => face([[x0, -1.7, 9.204], [x1, -1.7, 9.204], [x1, -1.4, 9.204], [x0, -1.4, 9.204]], [0, 0, 1], "#9fae83"));
    for (let x = x0; x < x1 - 0.01; x += 0.5) { const w = (u) => 9.48 + Math.sin(u * 2.1) * 0.1 + Math.sin(u * 0.7) * 0.08; flat([[x, 9.15], [x + 0.5, 9.15], [x + 0.5, w(x + 0.5)], [x, w(x)]], -1.688, C.white); }
    // pillars of the parapet
    for (const x of pillars) if (x >= x0 && x < x1) t.pen(0.8, () => {
      const z = zWall;
      pull("y", rect(x - half, x + half, z - half, z + half), 0.14, 0.96, C.white, { back: false });
      // The adjacent stones hide the back-facing outline. Ink the join on the front as well.
      t.trace("z", rect(x - half, x + half, 0.14, 0.96), z + half + 0.005, 0.85);
      box(x - 0.31, x + 0.31, 0.96, 1.06, z - 0.31, z + 0.31, C.stone);
      turned(x, z, [[0.11, 1.06], [0.06, 1.11], [0.06, 1.16]], C.stone, { n: 16 });
      ball(x, 1.3, z, 0.16, C.stone, { n: 24, rows: 12 });
    });
  });
  const drain = (x) => { slab(x - 0.42, x + 0.42, 2.76, 3, 0.008, INK); t.quiet(() => { for (let i = 0; i < 6; i++) slab(x - 0.36 + i * 0.13, x - 0.3 + i * 0.13, 2.79, 2.97, 0.012, C.steel); }); };
  const hatch = (x, z) => { flat(round(22, 0.46, 0.46, x, z), 0.008, C.steel); stroke("y", round(22, 0.46, 0.46, x, z), 0.012, 0.35, { loop: true }); stroke("y", round(18, 0.33, 0.33, x, z), 0.012, 0.2, { loop: true, c: "#8f9bb8" }); for (const [a, b] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) slab(x + a - 0.07, x + a + 0.07, z + b - 0.07, z + b + 0.07, 0.012, "#8f9bb8"); };
  t.chunk("road", () => { for (const x of [-3.4, 9.9, 24.7, 38.4]) drain(x); hatch(10.6, 4.9); hatch(38.6, 4.7); for (let i = 0; i < 4; i++) slab(26.3, 29.5, 3.2 + i * 0.92, 3.68 + i * 0.92, 0.01, C.white); });
  // stairs from the promenade down to the boats
  t.chunk("stairs", () => {
    t.pen(0.85, () => { box(32.4, 36.2, -2.6, -1.25, 9.2, 10.9, C.stone2); for (let i = 0; i < 5; i++) box(36.2 + i * 0.56, i < 4 ? 36.76 + i * 0.56 : 40.3, -2.6, -1 + i * 0.25, 9.2, 10.5, i % 2 ? C.stone : tone(C.stone, 0.96)); });
    stroke("z", [[32.4, -1.42], [36.2, -1.42]], 10.905, 0.2, { c: tone(wall, 0.62) }); t.pen(0.6, () => { for (const x of [32.8, 35.6]) turned(x, 10.6, [[0.15, -1.25], [0.12, -1.2], [0.09, -1], [0.17, -0.94], [0.17, -0.86], [0, -0.84]], INK, { n: 12 }); });
    t.bare(() => { for (const x of [32.8, 35.6]) for (const y of [-1.02, -0.97]) tube(round(10, 0.115).map(([a, b]) => [x + a, y, 10.6 + b]), 0.024, "#f0dcb8", { n: 5, loop: true }); });
    t.bare(() => { tube([[36.3, -0.1, 10.42], [38.9, 1.02, 10.42], [40.2, 1.02, 10.42]], 0.035, INK, { n: 6 }); for (const [x, y, h] of [[36.4, -1, 0.95], [37.6, -0.5, 0.95], [38.8, 0, 1], [40.1, 0, 1.02]]) tube([[x, y, 10.42], [x, y + h, 10.42]], 0.03, INK, { n: 6 }); });
  });
  // what hangs on the quay wall, and the name of the harbour in old paint
  t.chunk("wall", () => {
    sign("PUERTO DE LA LUZ", [21.7, -0.84, 9.214], 5.3, C.navy, 0.66);
    t.bare(() => { for (const x of [11.6, 12.1]) tube([[x, 0.2, 9.3], [x, -2.2, 9.3]], 0.035, INK, { n: 6 }); for (let y = -1.6; y < 0.2; y += 0.3) tube([[11.6, y, 9.3], [12.1, y, 9.3]], 0.025, INK, { n: 5 }); });
    for (const x of [18, 46.5]) t.at([x, -0.72, 9.32], {}, () => { t.pen(0.7, () => tube(round(20, 0.36).map(([a, b]) => [a, b, 0]), 0.1, C.white, { n: 9, loop: true })); t.bare(() => { for (let i = 0; i < 4; i++) tube(round(4, 0.36, 0.36, 0, 0, (i * PI) / 2 + 0.55, (i * PI) / 2 + 1.02).map(([a, b]) => [a, b, 0]), 0.106, C.orange, { n: 9 }); }); });
    // old tyres on ropes, so that the boats do not scratch their sides
    for (const [x, y] of [[-4, -0.8], [6, -0.72], [7.1, -0.86], [26.6, -0.78], [52, -0.8]]) {
      t.pen(0.6, () => t.at([x, y, 9.35], { rx: PI / 2 }, () => turned(0, 0, [[0.16, -0.1], [0.3, -0.12], [0.33, -0.07], [0.33, 0.07], [0.3, 0.12], [0.16, 0.1]], INK, { n: 16 })));
      t.bare(() => { for (const s of [-1, 1]) tube([[x + s * 0.13, 0.06, 9.24], [x + s * 0.1, y + 0.24, 9.42], [x + s * 0.02, y + 0.12, 9.42]], 0.024, "#f0dcb8", { n: 5 }); tube(round(16, 0.25).map(([a, b]) => [x + a, y + b, 9.462]), 0.012, "#6d6256", { n: 4, loop: true }); });
    }
  });

  /* ---------- Things that stand in the street ---------- */
  const pit = (x, z, y) => { t.pen(0.6, () => rim("y", rect(x - 0.52, x + 0.52, z - 0.42, z + 0.42), rect(x - 0.4, x + 0.4, z - 0.3, z + 0.3), y, y + 0.09, C.stone)); slab(x - 0.4, x + 0.4, z - 0.3, z + 0.3, y + 0.03, C.soil); };
  /** An orange tree: a trunk that forks, a crown of several heads, leaves that stick out of it, fruit. */
  const orange = (x, z, s, seed, y = 0.14) => {
    const r = dice(seed); if (y < 0.2) pit(x, z, y);
    t.at([x, y, z], { s }, () => {
      t.pen(0.8, () => { tube([[0, 0, 0], [0.05, 0.5, 0.02], [-0.02, 1, 0], [0.02, 1.35, 0]], (k) => mix(0.13, 0.085, k), C.bark, { n: 8 }); tube([[-0.01, 0.95, 0], [-0.3, 1.35, 0.06], [-0.48, 1.7, 0.08]], (k) => mix(0.075, 0.04, k), C.bark, { n: 7 }); tube([[0.01, 1.1, 0], [0.34, 1.45, 0.05], [0.5, 1.75, 0.08]], (k) => mix(0.07, 0.04, k), C.bark, { n: 7 }); });
      const H = [[0, 2.25, 0, 0.78], [-0.58, 1.9, 0.12, 0.55], [0.62, 1.95, 0.1, 0.55], [-0.36, 2.52, 0.05, 0.5], [0.42, 2.56, 0.02, 0.48], [0.05, 1.82, 0.36, 0.5]];
      t.pen(0.9, () => H.forEach(([a, b, c, q], i) => M.bush(a, b, c, q, i % 3 === 1 ? C.leaf2 : C.leaf, seed + i, { n: 16, rows: 10, sy: 0.92, leaves: 0 })));
      t.pen(0.45, () => { for (let i = 0; i < 34; i++) { const [a, b, c, q] = H[i % 6], e = r() * PI * 2, f = r() * 1.1 - 0.15, d = [Math.cos(e) * Math.cos(f), Math.sin(f), Math.abs(Math.sin(e) * Math.cos(f))]; t.at([a + d[0] * q * 0.96, b + d[1] * q * 0.9, c + d[2] * q * 0.96], { rz: Math.atan2(d[1], d[0]) - PI / 2 + (r() - 0.5), ry: (r() - 0.5) * 0.8 }, () => pull("z", [[-0.055, 0.02], [0, -0.03], [0.055, 0.02], [0.06, 0.1], [0, 0.22], [-0.06, 0.1]], -0.01, 0.012, [C.leaf, C.leaf3, C.leaf2][i % 3])); } });
      t.pen(0.55, () => { for (const [a, b, c] of [[-0.62, 1.72, 0.6], [0.12, 1.62, 0.8], [0.72, 1.78, 0.55], [-0.3, 2.3, 0.68], [0.36, 2.3, 0.72], [-0.68, 2.3, 0.4], [0.02, 2.82, 0.44], [0.72, 2.42, 0.38]]) { ball(a, b, c, 0.105, C.orange, { n: 10, rows: 7 }); } });
      t.fine(() => t.bare(() => { for (const [a, b, c] of [[-0.62, 1.72, 0.6], [0.12, 1.62, 0.8], [0.72, 1.78, 0.55], [-0.3, 2.3, 0.68], [0.36, 2.3, 0.72]]) t.at([a, b + 0.1, c], { rz: 0.5 }, () => pull("z", [[0, 0], [0.09, 0.03], [0.14, 0.0], [0.09, -0.03]], 0.02, 0.03, C.leaf3)); }));
    });
  };
  /** A cast-iron street lamp with a glazed head and two baskets of flowers. */
  const lamp = (x, z, y = 0.14, baskets = true, seed = 1, s = 0.67) => {
    t.at([x, y, z], { s }, () => {
      t.pen(0.7, () => { turned(0, 0, [[0.25, 0], [0.25, 0.14], [0.19, 0.18], [0.16, 0.5], [0.1, 0.62], [0.12, 0.7], [0.075, 0.78]], C.iron, { n: 8 }); turned(0, 0, [[0.06, 0.78], [0.045, 3.3]], C.iron, { n: 8 }); for (const v of [1.5, 2.6, 3.2]) turned(0, 0, [[0.05, v], [0.085, v + 0.04], [0.05, v + 0.08]], C.iron, { n: 8 }); });
      t.pen(0.7, () => { turned(0, 0, [[0.05, 3.3], [0.17, 3.46], [0.17, 3.52]], C.iron, { n: 6 }); t.bare(() => turned(0, 0, [[0.15, 3.52], [0.25, 4.02]], C.glow, { n: 6, k: LAMP })); turned(0, 0, [[0.31, 4.02], [0.3, 4.07], [0.1, 4.26], [0.08, 4.36], [0, 4.38]], C.iron, { n: 6 }); ball(0, 4.45, 0, 0.055, C.brass, { n: 7, rows: 5 }); });
      t.bare(() => { for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2, c = Math.cos(a), s = Math.sin(a); tube([[c * 0.155, 3.5, s * 0.155], [c * 0.255, 4.04, s * 0.255]], 0.014, INK, { n: 4 }); } });
      if (baskets) for (const d of [-1, 1]) { t.bare(() => tube([[0, 2.95, 0], [d * 0.2, 3.02, 0], [d * 0.42, 2.98, 0], [d * 0.46, 2.88, 0]], 0.02, INK, { n: 5 })); t.pen(0.5, () => turned(d * 0.46, 0, [[0.05, 2.45], [0.17, 2.52], [0.21, 2.64]], C.wood2, { n: 10 })); t.bare(() => { for (const a of [-0.17, 0.17]) tube([[d * 0.46, 2.88, 0], [d * 0.46 + a, 2.64, 0]], 0.008, INK, { n: 4 }); }); M.blooms(d * 0.46, 2.66, 0, 0.4, 0.17, seed + (d > 0 ? 1 : 3), 1); }
    });
    shine(x, y + 3.8 * s, z, 3, y + 0.03);
  };
  /** A clipped hedge with flowers in a long stone box. */
  const hedge = (x, z, w, y, seed, c = C.terra) => {
    const r = dice(seed), a = x - w / 2, b = x + w / 2, paints = [[C.pink, C.white], [C.yellow, C.white], [C.red, C.pink], [C.lilac, C.white]][seed % 4]; t.pen(0.75, () => { pull("x", [[z - 0.24, y], [z + 0.24, y], [z + 0.3, y + 0.4], [z - 0.3, y + 0.4]], a, b, c); box(a - 0.05, b + 0.05, y + 0.4, y + 0.49, z - 0.34, z + 0.34, tone(c, 1.14)); });
    t.fine(() => { for (let u = a + 0.4; u < b - 0.2; u += 0.74) stroke("z", soft(u - 0.22, u + 0.22, y + 0.12, y + 0.3, 0.05, 2), z + 0.288, 0.16, { loop: true, c: tone(c, 0.66) }); });
    t.pen(0.8, () => t.warp((u, v, q) => [u, v > y + 0.7 ? v + Math.sin(u * 5.2 + seed) * 0.035 : v, q + Math.sin(u * 4.1 + v * 5) * 0.025], () => { const n = Math.max(2, Math.round(w / 0.55)); for (let i = 0; i < n; i++) puffy("x", soft(z - 0.27, z + 0.27, y + 0.45, y + 0.98 + (i % 2) * 0.05, 0.17, 4), mix(a + 0.05, b - 0.05, i / n) - 0.03, mix(a + 0.05, b - 0.05, (i + 1) / n) + 0.03, 0.13, i % 2 ? C.leaf : "#489463", { n: 3 }); }));
    t.fine(() => t.quiet(() => { for (let i = 0; i < w * 22; i++) { const u = mix(a + 0.12, b - 0.12, r()), v = y + 0.56 + r() * 0.36, s = 0.03 + r() * 0.02; face([[u - s, v, z + 0.3], [u, v - s * 0.7, z + 0.3], [u + s, v, z + 0.3], [u, v + s * 1.5, z + 0.3]], [0, 0, 1], r() < 0.5 ? C.leaf3 : C.leaf2); } }));
    t.pen(0.4, () => { for (let i = 0; i < w * 7; i++) { const u = mix(a + 0.1, b - 0.1, (i + r()) / (w * 7)), up = r() < 0.55; M.flower(u, up ? y + 1.0 + r() * 0.06 : y + 0.66 + r() * 0.26, z + (up ? 0.12 + r() * 0.1 : 0.31), 0.058 + r() * 0.025, paints[i % 2], r); } });
  };
  const bench = (x, z, y = 0.14) => t.at([x, y, z], {}, () => { t.pen(0.6, () => { for (const [v, w] of [[0.2, 0], [0.36, 0.005], [0.52, 0]]) box(-0.9, 0.9, 0.46 + w, 0.52 + w, v - 0.06, v + 0.07, C.wood); for (const [v, w] of [[0.66, 0.08], [0.82, 0.05], [0.98, 0.02]]) box(-0.9, 0.9, v - 0.06, v + 0.07, w, w + 0.05, C.wood); }); t.bare(() => { for (const a of [-0.72, 0.72]) { tube([[a, 0, 0.62], [a, 0.24, 0.5], [a, 0.45, 0.56], [a, 0.45, 0.1], [a, 1.06, 0]], 0.028, INK, { n: 6 }); tube([[a, 0, 0.02], [a, 0.25, 0.14], [a, 0.45, 0.1]], 0.028, INK, { n: 6 }); tube([[a, 0.72, 0.06], [a, 0.76, 0.4], [a, 0.6, 0.6], [a, 0.45, 0.56]], 0.022, INK, { n: 6 }); } }); });
  const board = (x, z, y, turn, name = "menu") => t.at([x, y, z], { ry: turn }, () => { t.at([0, 0, 0.26], { rx: -0.2 }, () => { t.pen(0.6, () => box(-0.36, 0.36, 0, 1.06, -0.04, 0, C.wood)); print(name, [0, 0.55, 0.008], 0.66); }); t.at([0, 0, -0.18], { rx: 0.22 }, () => t.pen(0.6, () => box(-0.36, 0.36, 0, 1.06, 0, 0.04, C.wood2))); });
  /** A small round bird that walks about. */
  const pigeon = (x, y, z, turn, c = C.steel, s = 1) => t.at([x, y, z], { ry: turn, s }, () => { t.pen(0.55, () => { t.at([0, 0.2, 0], { rz: 0.25 }, () => ball(0, 0, 0, 0.13, c, { sx: 1.45, n: 10, rows: 7 })); ball(0.16, 0.36, 0, 0.075, tone(c, 0.72), { n: 9, rows: 6 }); t.at([-0.16, 0.18, 0], { rz: 0.5 }, () => box(-0.2, 0, -0.02, 0.02, -0.06, 0.06, tone(c, 0.8))); }); t.bare(() => { t.at([0.23, 0.35, 0], {}, () => pull("z", [[0, 0.02], [0, -0.025], [0.07, -0.01]], -0.015, 0.015, C.orange)); for (const a of [-0.045, 0.045]) { box(0.0, 0.02, 0, 0.1, a - 0.008, a + 0.008, C.orange); ball(0.2, 0.38, a * 1.35, 0.014, INK, { n: 5, rows: 4 }); } }); });

  t.chunk("lamps", () => { lamp(-0.05, 2.1, 0.14, true, 1); lamp(25.45, 2.42, 0.14, false, 2); lamp(47.5, 2.1, 0.14, true, 3); lamp(60.1, 3.1, 0, true, 0); });
  t.chunk("treeA", () => orange(-7.3, 1.2, 1.22, 4)); t.chunk("treeB", () => orange(37.1, 1.75, 1, 8)); t.chunk("treeC", () => orange(59.4, 0.7, 1.15, 12, 0.02));
  t.chunk("hedges", () => { hedge(-6, 8.05, 2.3, 0.14, 3); hedge(4.6, 8.05, 2.2, 0.14, 5, C.sky); hedge(24, 8.05, 2.4, 0.14, 7); hedge(30.2, 8.05, 2.2, 0.14, 9, C.sky); hedge(42.6, 8.05, 2.2, 0.14, 11); });
  t.chunk("post", () => { // the yellow letter box
    t.at([27, 0.14, 2.05], {}, () => { t.pen(0.8, () => { turned(0, 0, [[0.36, 0], [0.36, 0.12], [0.31, 0.16]], INK, { n: 20 }); turned(0, 0, [[0.31, 0.16], [0.31, 1.16]], C.yellow, { n: 20 }); turned(0, 0, [[0.38, 1.16], [0.38, 1.24], [0.33, 1.36], [0.18, 1.45], [0, 1.48]], C.yellow, { n: 20 }); }); t.bare(() => { turned(0, 0, [[0.316, 0.42], [0.316, 0.5]], C.red, { n: 20 }); turned(0, 0, [[0.316, 0.53], [0.316, 0.58]], C.navy, { n: 20 }); box(-0.19, 0.19, 0.98, 1.04, 0.24, 0.325, INK); }); print("card", [0, 0.79, 0.325], 0.3); });
    pigeon(27.05, 1.62, 2.05, -0.5); pigeon(28.9, 0.14, 1.9, 2.6, C.white);
  });
  t.chunk("bench", () => { bench(39.3, 1.55); t.at([38.75, 0.68, 1.92], { ry: 0.3 }, () => t.pen(0.4, () => { for (const d of [-1, 1]) t.at([0, 0, 0], { rz: d * 0.12 }, () => box(d < 0 ? -0.2 : 0, d < 0 ? 0 : 0.2, 0, 0.035, -0.14, 0.14, C.white)); })); pigeon(39.9, 0.66, 1.94, 0.6); pigeon(38.1, 0.14, 2.35, 3.4, C.white); });
  t.chunk("board", () => { board(2.25, 1.55, 0.14, 0.3); });
  t.chunk("baskets", () => { // fresh bread beside the bakery door
    const r = dice(6); for (const [x, z, h] of [[2.05, 0.42, 0.62], [2.62, 0.5, 0.42]]) { t.pen(0.6, () => { turned(x, z, [[0.2, 0.14], [0.27, 0.14 + h], [0.24, 0.14 + h]], C.wood, { n: 14 }); }); t.fine(() => { for (let v = 0.24; v < h; v += 0.1) turned(x, z, [[0.21 + v * 0.1, 0.14 + v], [0.225 + v * 0.1, 0.155 + v], [0.21 + v * 0.1, 0.17 + v]], C.wood2, { n: 14 }); }); t.pen(0.5, () => { for (let i = 0; i < 7; i++) t.at([x + (r() - 0.5) * 0.26, 0.14 + h, z + (r() - 0.5) * 0.22], { rz: (r() - 0.5) * 0.5, rx: (r() - 0.5) * 0.4 }, () => ball(0, 0.18, 0, 0.062, i % 2 ? C.bread : C.crust, { sy: 5.4, n: 8, rows: 7 })); }); }
  });
  t.chunk("bike", () => t.at([9.72, 0.14, 0.62], { rx: -0.1, ry: 0.06 }, () => {
    const R = 0.37, wheel = (x) => { t.pen(0.5, () => t.bare(() => tube(round(30, R).map(([a, b]) => [x + a, R + b, 0]), 0.028, INK, { n: 6, loop: true }))); t.fine(() => { for (let i = 0; i < 6; i++) { const a = (i / 6) * PI, c = Math.cos(a) * R, s = Math.sin(a) * R; stroke("z", [[x - c, R - s], [x + c, R + s]], 0, 0.08, { c: "#8f9bb8" }); } }); t.bare(() => t.at([x, R, 0], { rx: PI / 2 }, () => post(0, 0, 0.05, -0.05, 0.05, C.steel, { n: 8 }))); };
    wheel(-0.58); wheel(0.58); const pipe = (p, r = 0.028, c = C.red) => t.pen(0.45, () => tube(p, r, c, { n: 7 }));
    pipe([[-0.58, R, 0.03], [-0.12, 0.34, 0.03]]); pipe([[-0.58, R, 0.03], [-0.22, 0.82, 0]]); pipe([[-0.12, 0.34, 0], [-0.25, 0.98, 0]]); pipe([[-0.12, 0.34, 0], [0.4, 0.82, 0]]); pipe([[-0.22, 0.82, 0], [0.38, 0.9, 0]]); pipe([[0.58, R, 0], [0.42, 0.78, 0], [0.36, 1.06, 0]]); pipe([[0.36, 1.06, 0], [0.36, 1.1, 0.24], [0.2, 1.08, 0.3]], 0.02, INK); pipe([[0.36, 1.06, 0], [0.36, 1.1, -0.24], [0.2, 1.08, -0.3]], 0.02, INK);
    t.pen(0.5, () => { t.at([-0.27, 1, 0], {}, () => puffy("y", [[-0.17, -0.09], [0.05, -0.05], [0.17, -0.02], [0.17, 0.02], [0.05, 0.05], [-0.17, 0.09]], 0, 0.075, 0.03, C.wood2)); t.at([0.62, 0.86, 0], {}, () => { pull("y", soft(-0.18, 0.18, -0.15, 0.15, 0.04, 2), 0, 0.24, C.wood); }); }); M.blooms(0.62, 1.14, 0, 0.36, 0.14, 3, 0.4); t.bare(() => t.at([-0.12, 0.34, 0.05], { rx: PI / 2 }, () => post(0, 0, 0.1, -0.01, 0.01, C.steel, { n: 12 })));
  }));
  t.chunk("stand", () => { // buckets of flowers on three steps in front of the florist
    for (let i = 0; i < 3; i++) { const y = 0.14 + (2 - i) * 0.3, z = 0.42 + i * 0.36; t.pen(0.6, () => box(11.9, 14.3, 0.14, y + 0.26, z - 0.18, z + 0.18, i % 2 ? C.wood : C.wood2)); for (let j = 0; j < 5; j++) { const x = 12.14 + j * 0.48 + (i % 2) * 0.04; t.pen(0.5, () => turned(x, z, [[0.11, y + 0.26], [0.155, y + 0.5], [0.13, y + 0.5]], [C.steel, C.white, C.sky][(i + j) % 3], { n: 10 })); M.blooms(x, y + 0.56, z, 0.34, 0.15, i * 5 + j * 3, 0); } }
    t.at([14.5, 0.14, 1.2], { ry: -0.3 }, () => { t.pen(0.6, () => { turned(0, 0, [[0.16, 0], [0.18, 0.34], [0.15, 0.34]], C.green, { n: 12 }); tube([[0.14, 0.1, 0], [0.36, 0.3, 0], [0.42, 0.36, 0]], 0.035, C.green, { n: 6 }); tube([[-0.16, 0.08, 0], [-0.32, 0.2, 0], [-0.16, 0.32, 0]], 0.022, C.green, { n: 6 }); }); });
  });
  t.chunk("cross", () => { // the pharmacy cross
    const x = 41.38;
    t.at([x, 3.53, 0.16], {}, () => { const a = 0.105, b = 0.27, p = [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]; plate(p, 0, 0.16, C.white, { weight: 0.8 }); t.bare(() => pull("z", p.map(([x, y]) => [x * 0.72, y * 0.84]), 0.16, 0.18, "#7be29a", { k: LAMP, back: false })); stroke("z", p.map(([x, y]) => [x * 0.72, y * 0.84]), 0.185, 0.2, { loop: true }); }); print("glow", [x, 3.53, 0.4], 1.7, { night: true });
  });
  t.chunk("scope", () => t.at([-3.4, 0.14, 8.1], { ry: 0.5 }, () => { t.pen(0.7, () => { turned(0, 0, [[0.2, 0], [0.2, 0.08], [0.08, 0.14], [0.06, 1]], C.iron, { n: 10 }); puffy("x", soft(-0.13, 0.13, 1, 1.36, 0.1, 3), -0.2, 0.24, 0.05, C.sky); for (const z of [-0.075, 0.075]) t.at([0.24, 1.2, z], { rz: -PI / 2 }, () => turned(0, 0, [[0.055, 0], [0.07, 0.12], [0.05, 0.12]], INK, { n: 10 })); }); }));

  /* ---------- The lane between the houses ---------- */
  t.chunk("lane", () => {
    const a = 16.4, b = 18.4; for (let i = 0; i < 5; i++) t.pen(0.7, () => box(a, b, 0, 0.14 + i * 0.17, -6, -0.5 - i * 0.95, i % 2 ? C.stone : C.cream));
    t.at([0, 0, -5.6], {}, () => { M.wall(a, b, 0.7, 5.4, [{ x0: a + 0.36, x1: b - 0.36, y0: 0.7, y1: 3.5, d: 0.6, rise: 0.6 }], C.stone); stroke("z", [[a, 3.98], [b, 3.98]], 0.01, 0.25, { c: joint }); const o = { x0: a + 0.36, x1: b - 0.36, y0: 0.82, y1: 3.5, d: 0, rise: 0.6 }; M.surround(o, C.cream, 0.16, false); M.lantern((a + b) / 2, 3.72, 0.02, 0.95); t.pen(0.7, () => { for (let i = 0; i < 5; i++) pull("z", round(6, 0.22, 0.13, a + 0.2 + i * 0.4, 5.4, 0, PI), -0.5, 0.16, i % 2 ? C.tile : C.tile3, { smooth: true }); }); });
    M.potted(a + 0.3, 0.31, -1.05, 0.9, "ball", 1); M.potted(b - 0.3, 0.48, -2, 0.8, "flowers", 2); M.potted(a + 0.28, 0.65, -2.95, 0.8, "blades", 4);
    // a line runs from window to window: a pulley under each sill, so that the clothes can be pulled in
    for (const [z, seed] of [[-1.6, 14], [-4.1, 31]]) {
      const y = 4.34; t.pen(0.5, () => { for (const [x, s] of [[a, 1], [b, -1]]) { box(Math.min(x, x + s * 0.04), Math.max(x, x + s * 0.04), y - 0.13, y + 0.13, z - 0.07, z + 0.07, C.iron); t.bare(() => tube([[x, y + 0.06, z], [x + s * 0.17, y + 0.06, z]], 0.022, INK, { n: 6 })); t.at([x + s * 0.2, y, z - 0.03], { rx: PI / 2 }, () => turned(0, 0, [[0.085, 0], [0.085, 0.06], [0, 0.06]], C.brass, { n: 12 })); } });
      laundry(a + 0.2, b - 0.2, y + 0.07, z, seed);
    }
    // a black cat that has seen everything
    t.at([17.6, 0.31, -1.02], { ry: 0.5, s: 0.9 }, () => { t.pen(0.6, () => { const c = "#3a3350"; ball(0, 0.24, 0, 0.2, c, { sy: 1.2, n: 12, rows: 8 }); ball(0, 0.56, 0.05, 0.15, c, { n: 12, rows: 8 }); for (const d of [-1, 1]) t.at([d * 0.085, 0.66, 0.04], { rz: -d * 0.25 }, () => pull("z", [[-0.05, 0], [0.05, 0], [0, 0.11]], -0.02, 0.02, c)); tube([[0.16, 0.08, -0.05], [0.34, 0.06, 0.02], [0.4, 0.14, 0.12], [0.32, 0.2, 0.18]], 0.035, c, { n: 7, caps: true }); ball(0, 0.16, 0.13, 0.1, C.white, { n: 8, rows: 6 }); }); t.bare(() => { for (const d of [-1, 1]) ball(d * 0.055, 0.58, 0.185, 0.026, C.yellow, { n: 7, rows: 5, k: LAMP }); }); });
  });
  t.chunk("yard", () => orange(17.45, -8.2, 0.95, 21, 0.7));

  /* ---------- Flags across the street ---------- */
  const rope = (a, b, sag, r = 0.016, n = 16) => { const at = (u) => a.map((v, j) => mix(v, b[j], u) - (j === 1 ? sag * 4 * u * (1 - u) : 0)); t.quiet(() => tube(Array.from({ length: n + 1 }, (_, i) => at(i / n)), r, INK, { n: 4 })); return at; };
  const pole = (x, z, y, h, paints = [C.white, C.orange]) => t.airy(() => { t.pen(0.7, () => { turned(x, z, [[0.2, y], [0.2, y + 0.1], [0.12, y + 0.2], [0.07, y + 0.34]], C.iron, { n: 10 }); post(x, z, 0.062, y + 0.3, y + h, paints[0], { n: 9 }); ball(x, y + h + 0.1, z, 0.12, C.brass, { n: 10, rows: 7 }); }); t.bare(() => { const n = Math.round(h / 0.55); for (let i = 0; i < n; i++) if (i % 2 === 0) turned(x, z, [[0.066, y + 0.34 + (i * (h - 0.34)) / n], [0.066, y + 0.34 + ((i + 1) * (h - 0.34)) / n]], paints[1], { n: 9 }); }); });
  const hook = ([x, y, z]) => t.pen(0.5, () => { plate(round(10, 0.09, 0.09, x, y), z - 0.12, z - 0.08, INK, { weight: 0.4 }); t.bare(() => tube([[x, y, z - 0.1], [x, y, z]], 0.02, INK, { n: 5 })); });
  for (const [i, [x0, x1, y, z]] of [[6.5, 11.7, 6.72, 0.14], [31.1, 36.5, 6.5, 0.14], [-1.1, -6.9, 6.5, 0.14]].entries()) t.chunk(`flags${i}`, () => {
    const a = [x0, y, z], b = [x1, y - 0.5, 8.2], turn = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), at = rope(a, b, 0.75); hook(a); pole(x1, 8.2, 0.14, y - 0.68);
    t.airy(() => t.wind((_, v) => Math.min(1, -v / 0.6), () => t.pen(0.6, () => { const n = 13; for (let j = 1; j < n; j++) t.at(at(j / n), { ry: turn }, () => pull("z", j % 2 ? [[-0.24, 0], [-0.24, -0.5], [0, -0.36], [0.24, -0.5], [0.24, 0]] : [[-0.25, 0], [0, -0.58], [0.25, 0]], -0.01, 0.01, [C.orange, C.yellow, C.pink, C.white, C.blue][j % 5])); })));
  });

  /* ---------- The post van ---------- */
  t.chunk("van", () => t.at([VAN.x, 0, VAN.z], {}, () => {
    const w = 0.84, side = tone(C.yellow, 0.72), P = [[-1.96, 0.42], [2, 0.42], [2.12, 0.52], [2.17, 0.72], [2.15, 1.02], [2.06, 1.2], [1.68, 2.05], [1.52, 2.27], [1.26, 2.38], [-1.8, 2.42], [-2, 2.36], [-2.1, 2.2], [-2.1, 0.62], [-2.06, 0.48]];
    puffy("z", P, -w, w, 0.13, C.yellow, { n: 4 }); t.pen(0.7, () => { puffy("z", [[-1.86, 2.4], [1.24, 2.36], [1.1, 2.5], [-1.74, 2.52]], -w + 0.12, w - 0.12, 0.05, C.white); });
    const S = w + 0.004, cut = (p, o) => stroke("z", p, S, 0.24, o), pane = (p) => { t.quiet(() => face(p.map(([x, y]) => [x, y, S]), [0, 0, 1], C.glass, GLASS)); cut(p, { loop: true }); stroke("z", p.map(([x, y], i) => [x + [0.05, -0.06, -0.05, 0.05][i], y + [0.05, 0.05, -0.05, -0.05][i]]), S + 0.003, 0.1, { loop: true, c: C.white }); };
    // the side: a blue band, a cab door with its window, a sliding door, ribs
    t.quiet(() => { face([[-2.0, 1.04, S], [2.02, 1.04, S], [1.98, 1.17, S], [-2.0, 1.17, S]], [0, 0, 1], C.navy); }); cut([[-2.03, 1.04], [2.06, 1.04]], {}); cut([[-2.03, 1.17], [2.0, 1.17]], {});
    pane([[0.86, 1.3], [1.84, 1.3], [1.54, 1.98], [0.86, 1.98]]); cut([[0.74, 0.5], [0.74, 2.1], [1.46, 2.1]]); cut([[1.82, 1.18], [1.92, 0.9]]); cut([[-0.12, 0.52], [-0.12, 2.22], [0.64, 2.22], [0.64, 0.52]]);
    t.fine(() => { for (const y of [0.62, 0.74, 0.86]) stroke("z", [[-0.06, y], [0.36, y]], S, 0.15, { c: side }); for (const x of [-0.12, 0.64]) for (const y of [1.36, 2.02]) stroke("z", [[x, y], [x, y + 0.08]], S + 0.002, 0.5); }); t.pen(0.35, () => { box(0.84, 1.02, 0.9, 0.95, w, w + 0.05, C.steel); box(0.42, 0.57, 0.9, 0.95, w, w + 0.05, C.steel); });
    sign("CORREOS", [-1.03, 1.68, w + 0.012], 1.62, INK, 0.5);
    // wheels under their arches
    for (const x of [-1.3, 1.24]) for (const d of [1, -1]) t.at([x, 0.4, d * (w - 0.02)], { ry: d < 0 ? PI : 0 }, () => { const arc = (r, a, b) => round(12, r, r, 0, 0, a, b); t.bare(() => pull("z", [...arc(0.5, 0.02, PI - 0.02)], -0.02, 0.028, INK, { back: false })); t.pen(0.6, () => pull("z", [...arc(0.6, 0.02, PI - 0.02), ...arc(0.5, 0.02, PI - 0.02).reverse()], 0, 0.09, C.yellow)); t.pen(0.7, () => pull("z", round(22, 0.4), -0.22, 0.07, INK)); t.bare(() => { pull("z", round(20, 0.25), 0.07, 0.085, C.steel, { back: false }); pull("z", round(16, 0.13), 0.085, 0.11, C.yellow, { back: false }); }); stroke("z", round(20, 0.25), 0.09, 0.2, { loop: true }); stroke("z", round(16, 0.13), 0.115, 0.16, { loop: true }); });
    // the face: windscreen, wipers, lamps, grille, number plate, bumper
    t.at([2.06, 1.2, 0], { ry: PI / 2, rx: -0.43 }, () => { const p = soft(-0.66, 0.66, 0.08, 0.88, 0.1, 3); t.quiet(() => face(p.map(([x, y]) => [x, y, 0.012]), [0, 0, 1], C.glass, GLASS)); stroke("z", p, 0.018, 0.5, { loop: true }); stroke("z", [[0, 0.08], [0, 0.88]], 0.02, 0.4); for (const a of [-0.36, 0.3]) stroke("z", [[a, 0.08], [a + 0.24, 0.42]], 0.024, 0.26); });
    t.at([2.16, 0, 0], { ry: PI / 2 }, () => { for (const a of [-0.58, 0.58]) { t.pen(0.6, () => t.at([a, 0.84, -0.04], { rx: PI / 2 }, () => turned(0, 0, [[0.17, 0], [0.17, 0.07], [0.13, 0.08]], C.steel, { n: 16 }))); t.bare(() => pull("z", round(16, 0.13, 0.13, a, 0.84), 0.02, 0.045, C.glow, { k: LAMP, back: false })); stroke("z", round(16, 0.13, 0.13, a, 0.84), 0.05, 0.2, { loop: true }); t.pen(0.4, () => ball(a, 0.63, -0.01, 0.055, C.orange, { n: 8, rows: 5 })); } for (const y of [0.76, 0.84, 0.92]) stroke("z", [[-0.32, y], [0.32, y]], 0.012, 0.3); stroke("z", soft(-0.38, 0.38, 0.69, 0.99, 0.06, 2), 0.012, 0.3, { loop: true }); t.pen(0.7, () => puffy("y", [[-0.88, -0.16], [0.88, -0.16], [0.84, 0.05], [0.6, 0.13], [-0.6, 0.13], [-0.84, 0.05]], 0.36, 0.52, 0.04, C.steel)); print("plate", [0, 0.6, 0.03], 0.5); });
    // the back: two doors with windows, lamps
    t.at([-2.1, 0, 0], { ry: -PI / 2 }, () => { stroke("z", [[0, 0.52], [0, 2.24]], 0.006, 0.28); stroke("z", soft(-0.68, 0.68, 0.52, 2.22, 0.08, 2), 0.006, 0.24, { loop: true }); for (const a of [-0.36, 0.36]) { const p = soft(a - 0.24, a + 0.24, 1.36, 1.98, 0.06, 2); t.quiet(() => face(p.map(([x, y]) => [x, y, 0.006]), [0, 0, 1], C.glass, GLASS)); stroke("z", p, 0.012, 0.3, { loop: true }); } for (const a of [-0.74, 0.74]) t.pen(0.45, () => { box(a - 0.05, a + 0.05, 0.7, 0.9, -0.02, 0.03, C.red); box(a - 0.05, a + 0.05, 0.92, 1, -0.02, 0.03, C.orange); }); t.pen(0.7, () => puffy("y", [[-0.86, -0.12], [0.86, -0.12], [0.82, 0.1], [-0.82, 0.1]], 0.36, 0.5, 0.04, C.steel)); print("plate", [0, 0.66, 0.02], 0.5); t.pen(0.35, () => box(0.05, 0.09, 1.0, 1.2, 0, 0.05, C.steel)); });
    // mirrors, rails on the roof, an aerial
    t.pen(0.5, () => { for (const d of [1, -1]) { t.bare(() => tube([[1.72, 1.5, d * (w - 0.02)], [1.8, 1.56, d * (w + 0.2)]], 0.018, INK, { n: 5 })); t.at([1.8, 1.56, d * (w + 0.24)], {}, () => puffy("x", soft(-0.09, 0.09, -0.16, 0.14, 0.05, 2), -0.03, 0.05, 0.02, INK)); } }); t.bare(() => { for (const z of [-0.62, 0.62]) { tube([[-1.7, 2.6, z], [1, 2.58, z]], 0.02, INK, { n: 5 }); for (const x of [-1.6, -0.4, 0.8]) tube([[x, 2.5, z], [x, 2.6, z]], 0.02, INK, { n: 5 }); } });
  }));

  /* ---------- The café ---------- */
  const A = 47.9, B = 57.6, TOP = 4.72;
  t.chunk("cafe", () => {
    const O = { x0: 48.5, x1: 57, y0: 0, y1: 3.1, d: 2.7, reveal: "#ffcf87" }, dx0 = 52.05, dx1 = 53.75, foot = 0.62, beam = 2.46; M.wall(A, B, 0, TOP, [O], C.cream);
    t.bare(() => { face([[A, 0, 0], [A, TOP, 0], [A, TOP, -6], [A, 0, -6]], [-1, 0, 0], C.cream); }); t.hull(() => t.pull("x", [[-6, 0], [0, 0], [0, TOP - 0.14], [-0.3, TOP - 0.14], [-0.3, TOP], [-6, TOP]], A, B, INK)); /* the outline steps back behind the parapet */ t.mount(() => { M.quoins(A, -1, 0.1, TOP - 0.3, C.salmon); M.quoins(B, 1, 0.1, TOP - 0.3, C.salmon); });
    // the room behind the glass
    t.light(0.06, () => t.quiet(() => { face([[O.x0, 0, -2.7], [O.x1, 0, -2.7], [O.x1, 3.1, -2.7], [O.x0, 3.1, -2.7]], [0, 0, 1], "#ffd08a", ROOM); for (let x = O.x0, i = 0; x < O.x1 - 0.1; x += 0.85, i++) for (let z = -2.7, j = 0; z < -0.1; z += 0.9, j++) face([[x, 0.1, z], [x + 0.85, 0.1, z], [x + 0.85, 0.1, z + 0.9], [x, 0.1, z + 0.9]], [0, 1, 0], (i + j) % 2 ? C.cream : C.salmon, ROOM); })); print("bar", [52.75, 1.37, -2.68], 8.3, { own: 0.86 });
    t.pen(0.7, () => { box(54.1, 56.7, 0.1, 1.06, -2.2, -1.6, C.orange); box(54, 56.8, 1.06, 1.16, -2.3, -1.5, C.cream); for (let i = 0; i < 4; i++) ball(54.5 + i * 0.32, 1.26, -1.86, 0.12, i % 2 ? C.bread : C.crust, { sy: 0.7, n: 9, rows: 6 }); turned(56.2, -1.9, [[0.2, 1.16], [0.24, 1.2], [0.24, 1.5], [0.05, 1.66], [0, 1.7]], C.glow, { n: 14 }); });
    for (const x of [49.6, 51, 54.8, 56.2]) { t.bare(() => { tube([[x, 3.1, -1], [x, 2.62, -1]], 0.012, INK, { n: 4 }); ball(x, 2.36, -1, 0.09, C.glow, { n: 8, rows: 6, k: LAMP }); }); t.pen(0.5, () => turned(x, -1, [[0.24, 2.38], [0.2, 2.44], [0.05, 2.62], [0, 2.64]], C.orange, { n: 14 })); }
    // the front: posts, panels, panes, a pair of doors, one of them open
    const wood = C.orange, light = tone(wood, 1.2), dark = tone(wood, 0.62);
    t.bare(() => { for (const a of [O.x0, 50.2, dx0 - 0.12, dx1, 55.36, O.x1 - 0.12]) box(a, a + 0.12, 0, 3.1, -0.14, 0.05, wood); box(O.x0, O.x1, 2.98, 3.1, -0.14, 0.05, wood); box(O.x0, O.x1, beam, beam + 0.09, -0.14, 0.05, wood); for (const [a, b] of [[O.x0, dx0], [dx1, O.x1]]) box(a, b, 0, foot, -0.14, 0.03, wood); for (let x = O.x0 + 0.5; x < O.x1; x += 0.47) t.fine(() => box(x - 0.016, x + 0.016, beam + 0.09, 2.98, -0.1, -0.03, wood)); });
    for (const [a, b] of [[O.x0 + 0.12, 50.2], [50.32, dx0 - 0.12], [dx1 + 0.12, 55.36], [55.48, O.x1 - 0.12]]) { t.pen(0.55, () => box(a - 0.04, b + 0.04, foot, foot + 0.07, -0.16, 0.11, light)); t.quiet(() => face([[a + 0.1, 0.16, 0.034], [b - 0.1, 0.16, 0.034], [b - 0.1, foot - 0.1, 0.034], [a + 0.1, foot - 0.1, 0.034]], [0, 0, 1], light)); stroke("z", rect(a + 0.1, b - 0.1, 0.16, foot - 0.1), 0.04, 0.18, { loop: true, c: dark }); stroke("z", rect(a, b, foot + 0.07, beam), 0.054, 0.24, { loop: true }); stroke("z", rect(a, b, beam + 0.09, 2.98), 0.054, 0.2, { loop: true }); print("glass", [(a + b) / 2, (foot + beam) / 2, -0.06], b - a, { own: 0.5, tall: beam - foot - 0.07 }); }
    const leaf = (x, d, turn) => t.at([x, 0.1, -0.05], { ry: turn }, () => { const w = 0.83, a = d < 0 ? 0 : -w, b = a + w, e = beam - 0.12; t.pen(0.55, () => t.bare(() => rim("z", rect(a, b, 0, e), rect(a + 0.12, b - 0.12, 0.5, e - 0.13), -0.05, 0, wood, { back: true }))); stroke("z", rect(a, b, 0, e), 0.006, 0.28, { loop: true }); stroke("z", rect(a + 0.12, b - 0.12, 0.5, e - 0.13), 0.006, 0.2, { loop: true }); t.pen(0.4, () => tube([[d < 0 ? b - 0.06 : a + 0.06, 0.86, 0.05], [d < 0 ? b - 0.06 : a + 0.06, 1.3, 0.05]], 0.022, C.brass, { n: 6, caps: true })); print("glass", [(a + b) / 2, (0.5 + e - 0.13) / 2, -0.02], w - 0.24, { own: 0.5, tall: e - 0.63 }); if (d > 0) print("open", [(a + b) / 2, 1.5, 0.02], 0.5, { own: 0.3 }); });
    leaf(dx0, -1, -1.15); leaf(dx1, 1, 0); t.pen(0.7, () => box(dx0 - 0.15, dx1 + 0.15, 0, 0.1, -0.2, 0.42, C.stone));
    t.mount(() => { M.awning(48.3, 57.2, 3.38, 1.72, 0.66, [C.orange, C.cream]); M.cornice(A - 0.12, B + 0.12, TOP - 0.3, C.orange); });
    // The parapet is not mounted: its front would be moved into the very plane of the sign's outline. The backs of the cornice and of the coping are inside it, so their lines on the wall are drawn by hand.
    t.pen(0.85, () => { box(A, B, TOP - 0.05, TOP + 0.42, -0.2, 0, C.cream); box(A - 0.06, B + 0.06, TOP + 0.42, TOP + 0.52, -0.26, 0.06, C.orange); for (const y of [TOP - 0.04, TOP + 0.42]) stroke("z", [[A, y], [B, y]], 0.006, 1); });
    t.mount(() => {
    for (const x of [A + 0.35, B - 0.35]) { t.pen(0.7, () => { box(x - 0.24, x + 0.24, TOP + 0.5, TOP + 0.72, -0.34, 0.12, C.orange); turned(x, -0.1, [[0.1, TOP + 0.72], [0.22, TOP + 0.95], [0.24, TOP + 1.02], [0.18, TOP + 1.02]], C.white, { n: 14 }); }); M.blooms(x, TOP + 1.06, -0.1, 0.4, 0.2, Math.round(x), 0.3); }
    M.lantern(A + 0.34, 2.5, 0, 1.1); M.lantern(B - 0.34, 2.5, 0, 1.1);
    });
    // the sign with bulbs all round it: it stands out well beyond the cornice (0.3) behind it, or that would show between the sign and its outline
    const s0 = 50.3, s1 = 55.2, y0 = 3.68, y1 = 4.86, front = 0.5, P = soft(s0, s1, y0, y1, 0.24, 4); t.mount(() => t.pen(1, () => pull("z", P, 0, front, INK))); t.quiet(() => face(soft(s0 + 0.15, s1 - 0.15, y0 + 0.15, y1 - 0.15, 0.14, 4).map(([x, y]) => [x, y, front + 0.006]), [0, 0, 1], "#3a2a1c")); sign("CAFÉ LUZ", [(s0 + s1) / 2, (y0 + y1) / 2 - 0.02, front + 0.02], 4.35, C.yellow, 0.95);
    t.bare(() => { const n = 18; for (let i = 0; i <= n; i++) for (const y of [y0 + 0.08, y1 - 0.08]) if (i && i < n) ball(mix(s0 + 0.08, s1 - 0.08, i / n), y, front + 0.03, 0.052, C.glow, { n: 8, rows: 5, k: LAMP }); for (let i = 1; i < 5; i++) for (const x of [s0 + 0.08, s1 - 0.08]) ball(x, mix(y0, y1, i / 5), front + 0.03, 0.052, C.glow, { n: 8, rows: 5, k: LAMP }); }); print("glow", [(s0 + s1) / 2, 4.2, 0.6], 8.5, { night: true, tall: 4 });
    // the right-hand wall can be seen from the sea
    t.at([B, 0, 0], { ry: PI / 2 }, () => { t.bare(() => face([[0, 0, 0], [6, 0, 0], [6, TOP, 0], [0, TOP, 0]], [0, 0, 1], C.cream)); for (const a of [1.2, 3.7]) { const o = { x0: a, x1: a + 1.2, y0: 1, y1: 2.8, d: 0.01, rise: 0.4 }; M.sash(o); M.curtains(o, 0.004, C.orange, 0.5); M.surround(o, C.salmon, 0.13); M.sill(o, C.salmon); M.flowerbox(o, Math.round(a) + 4); } });
  });
  t.chunk("giant", () => { // the cup on the roof
    t.at([53, TOP + 0.45, -2.5], { ry: -0.5 }, () => {
      t.pen(0.9, () => { box(-1.3, 1.3, -0.45, 0.1, -1.3, 1.3, C.orange); turned(0, 0, [[1.1, 0.1], [1.9, 0.24], [2.25, 0.44], [2.18, 0.5], [1.1, 0.36], [0, 0.36]], C.white, { n: 36, smooth: true }); turned(0, 0, [[0.72, 0.36], [0.76, 0.5], [1.12, 0.8], [1.42, 1.35], [1.52, 2.2], [1.56, 2.5], [1.46, 2.5], [1.4, 2.2]], C.white, { n: 36, smooth: true }); tube([[1.44, 2.05, 0], [1.95, 2.12, 0], [2.18, 1.72, 0], [1.98, 1.24, 0], [1.42, 1.08, 0]], 0.15, C.white, { n: 10 }); });
      t.bare(() => { turned(0, 0, [[1.43, 2.24], [0, 2.26]], "#8a4b23", { n: 36 }); turned(0, 0, [[1.545, 1.72], [1.56, 1.95]], C.orange, { n: 36 }); });
      for (const [x, z, h, k] of [[-0.5, 0.1, 1.5, 0], [0.12, -0.2, 2.1, 1.7], [0.62, 0.15, 1.3, 3]]) t.wind((_, y) => Math.max(0, (y - 2.6) / 2), () => t.pen(0.8, () => tube(Array.from({ length: 12 }, (_, i) => [x + Math.sin(i * 0.62 + k) * 0.17, 2.6 + (i / 11) * h, z]), (q) => 0.13 * Math.sin(Math.PI * Math.min(1, 0.12 + q * 0.9)), C.white, { n: 8 })));
    });
  });
  const seat = (x, z, turn, c, tall = 0) => t.at([x, 0, z], { ry: turn }, () => { t.pen(0.6, () => { turned(0, 0, [[0.29, 0.55 + tall], [0.31, 0.58 + tall], [0.29, 0.62 + tall], [0, 0.62 + tall]], c, { n: 18 }); t.at([0, 0.62 + tall, -0.27], { rx: -0.1 }, () => { tube([[-0.27, 0, 0], [-0.27, 0.46, 0], [-0.16, 0.66, 0], [0, 0.72, 0], [0.16, 0.66, 0], [0.27, 0.46, 0], [0.27, 0, 0]], 0.026, C.wood2, { n: 7 }); tube([[-0.13, 0, 0], [-0.13, 0.36, 0], [0, 0.5, 0], [0.13, 0.36, 0], [0.13, 0, 0]], 0.02, C.wood2, { n: 6 }); }); }); t.bare(() => { for (const [a, b] of [[-0.21, -0.2], [0.21, -0.2], [-0.2, 0.2], [0.2, 0.2]]) tube([[a, 0.56 + tall, b], [a * 1.22, 0, b * 1.25]], 0.022, C.wood2, { n: 6 }); }); });
  const table = (x, z, y, c = C.white) => { t.pen(0.75, () => { turned(x, z, [[0.4, 0], [0.38, 0.05], [0.1, 0.12], [0.06, 0.2], [0.06, y - 0.1], [0.2, y - 0.06]], C.iron, { n: 16 }); turned(x, z, [[0.7, y - 0.06], [0.72, y - 0.03], [0.7, y], [0, y]], c, { n: 26 }); }); stroke("y", round(26, 0.61, 0.61, x, z), y + 0.004, 0.14, { loop: true, c: C.brass }); };
  t.chunk("terrace", () => {
    for (let x = 47.9, i = 0; x < 60.4; x += 0.9, i++) for (let z = 0.45, j = 0; z < 6.5; z += 0.9, j++) if ((i + j) % 2) slab(x, x + 0.9, z, z + 0.9, 0.006, "#ffcfa0"); stroke("y", rect(47.9, 60.5, 0.45, 6.75), 0.01, 0.3, { loop: true, c: tone(C.sand, 0.7) });
    table(TABLE[0], TABLE[2], TABLE[1] - 0.02); seat(49.66, 4.5, PI / 2 + 0.1, C.orange); t.pen(0.5, () => { const [x, y, z] = TABLE; turned(x + 0.4, z - 0.3, [[0.06, y - 0.02], [0.09, y + 0.06], [0.05, y + 0.18], [0.07, y + 0.22]], C.sky, { n: 10 }); t.at([x - 0.3, y - 0.01, z - 0.38], { ry: 0.3 }, () => box(-0.1, 0.1, 0, 0.13, -0.035, 0.035, C.steel)); }); M.blooms(TABLE[0] + 0.4, TABLE[1] + 0.26, TABLE[2] - 0.3, 0.2, 0.06, 2, 0);
    table(55.5, 3.5, 0.98); seat(54.35, 3.65, PI / 2 + 0.2, C.orange); seat(56.7, 3.45, -PI / 2 - 0.15, C.orange); t.pen(0.45, () => { turned(55.2, 3.7, [[0.12, 0.98], [0.15, 1.0], [0, 1.0]], C.white, { n: 14 }); turned(55.2, 3.7, [[0.05, 1], [0.085, 1.1], [0.075, 1.1]], C.white, { n: 12 }); turned(55.75, 3.75, [[0.16, 0.98], [0.2, 1.01], [0, 1.01]], C.white, { n: 16 }); t.at([55.75, 1.05, 3.75], { ry: 0.4 }, () => tube([[-0.12, 0, 0.05], [-0.07, 0.03, -0.02], [0, 0.045, -0.045], [0.07, 0.03, -0.02], [0.12, 0, 0.05]], (k) => 0.018 + 0.04 * Math.sin(k * PI), C.bread, { n: 8 })); });
    // the parasol: eight panels with a valance
    t.at([55.5, 0, 3.5], {}, () => { t.pen(0.6, () => { post(0, 0, 0.035, 0.96, 3.3, C.wood2, { n: 8 }); ball(0, 3.42, 0, 0.07, C.brass, { n: 9, rows: 6 }); }); const n = 8, R = 1.72; t.pen(0.9, () => t.hull(() => turned(0, 0, [[R, 2.5], [R * 0.5, 3.02], [0, 3.34]], INK, { n, from: PI / 8 }))); t.bare(() => { for (let i = 0; i < n; i++) { const p = (r, y, k) => [Math.cos(PI / 8 + (k / n) * PI * 2) * r, y, Math.sin(PI / 8 + (k / n) * PI * 2) * r], c = i % 2 ? C.orange : C.cream, g = [Math.cos(PI / 8 + ((i + 0.5) / n) * PI * 2) * 0.35, 0.94, Math.sin(PI / 8 + ((i + 0.5) / n) * PI * 2) * 0.35]; face([p(R, 2.5, i), p(R, 2.5, i + 1), p(R * 0.5, 3.02, i + 1), p(R * 0.5, 3.02, i)], g, c); face([p(R * 0.5, 3.02, i), p(R * 0.5, 3.02, i + 1), [0, 3.34, 0]], g, c); face([p(R, 2.5, i), p(R, 2.5, i + 1), p(R * 0.5, 3.02, i + 1), p(R * 0.5, 3.02, i)], g.map((v) => -v), tone(c, 0.9)); const o = [g[0] * 2.7, 0, g[2] * 2.7]; t.wind((_, y) => (y < 2.4 ? 0.2 : 0), () => { face([p(R, 2.5, i), p(R, 2.5, i + 1), p(R, 2.32, i + 0.75), p(R, 2.28, i + 0.5), p(R, 2.32, i + 0.25)], o, c); face([p(R, 2.5, i), p(R, 2.5, i + 1), p(R, 2.32, i + 0.75), p(R, 2.28, i + 0.5), p(R, 2.32, i + 0.25)], o.map((v) => -v), tone(c, 0.9)); }); tube([[0, 2.95, 0], p(R * 0.96, 2.48, i)], 0.014, C.wood2, { n: 4 }); } }); });
    hedge(54.6, 6.35, 3.4, 0, 15, C.orange); hedge(58.9, 6.1, 1.5, 0, 17, C.orange); board(54.45, 1.75, 0, -0.25); pigeon(52.6, 0, 5.9, 1.2); pigeon(57.7, 0, 5.4, 2.8, C.white);
  });
  t.chunk("@cup", () => { // the coffee that Lumi orders: a heart on the milk, a spoon and a biscuit
    t.pen(0.85, () => { turned(0, 0, [[0.19, 0], [0.23, 0.02], [0.45, 0.075], [0.46, 0.1], [0.24, 0.06], [0, 0.06]], C.white, { n: 32 }); turned(0, 0, [[0.13, 0.06], [0.15, 0.1], [0.23, 0.16], [0.29, 0.28], [0.31, 0.43], [0.285, 0.43], [0.27, 0.3]], C.white, { n: 32, smooth: true }); tube([[0.28, 0.36, 0], [0.4, 0.385, 0], [0.455, 0.3, 0], [0.41, 0.2, 0], [0.24, 0.17, 0]], 0.034, C.white, { n: 9 }); });
    t.bare(() => { turned(0, 0, [[0.292, 0.385], [0, 0.386]], "#8a4b23", { n: 32 }); turned(0, 0, [[0.296, 0.25], [0.3065, 0.32]], C.orange, { n: 32 }); }); flat(round(28, 0.235, 0.235), 0.39, "#c98a55"); flat([[0, 0.17], [-0.13, 0.05], [-0.165, -0.04], [-0.13, -0.115], [-0.065, -0.125], [0, -0.06], [0.065, -0.125], [0.13, -0.115], [0.165, -0.04], [0.13, 0.05]].map(([a, b]) => [a, b + 0.01]), 0.394, C.cream);
    t.pen(0.45, () => { tube([[-0.36, 0.11, 0.2], [-0.12, 0.125, 0.37], [0.1, 0.12, 0.41]], 0.014, C.steel, { n: 6 }); t.at([0.16, 0.122, 0.41], {}, () => ball(0, 0, 0, 0.045, C.steel, { sy: 0.35, sx: 1.5, n: 10, rows: 5 })); t.at([-0.33, 0.1, -0.12], { ry: 0.5 }, () => puffy("y", soft(-0.1, 0.1, -0.055, 0.055, 0.04, 3), 0, 0.05, 0.015, C.bread)); });
  });
  t.chunk("@puff", () => t.pen(0.55, () => { for (const [x, y, q] of [[0, 0, 0.8], [0.62, -0.2, 0.52], [-0.62, -0.16, 0.56]]) ball(x, y, 0, q, C.white, { n: 14, rows: 8 }); }));
  t.chunk("bulbs", () => t.airy(() => { // strings of lamps over the terrace
    const T = [59.5, 5.3, 8.05]; pole(T[0], T[2], 0.14, 5.16, [C.white, C.orange]); for (const a of [[55.6, 4.55, 0.16], [B - 0.1, 5.02, -3.4]]) { const at = rope(a, T, 0.55, 0.014, 18), n = 10; for (let i = 1; i < n; i++) { const [x, y, z] = at(i / n); t.bare(() => tube([[x, y, z], [x, y - 0.09, z]], 0.025, INK, { n: 5 })); t.pen(0.5, () => ball(x, y - 0.19, z, 0.095, C.glow, { n: 9, rows: 6, sy: 1.15, k: LAMP })); print("glow", [x, y - 0.19, z + 0.1], 1.1, { night: true }); } }
  }));
};
