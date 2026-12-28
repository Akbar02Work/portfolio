// Everything in the town that is drawn with a pen and not built: signs, posters, clock, what stands on the shelves behind the shop windows. One sheet holds it all.
import { C, INK } from "./town-kit.js";

/** The drawings and their sizes on the sheet. */
export const SHEET = {
  glass: [256, 128], open: [260, 96], closed: [260, 96], number: [110, 130], street: [430, 200], poster1: [230, 380], poster2: [230, 380], clock: [300, 300], menu: [210, 320], card: [120, 84], plate: [210, 58], latte: [120, 120], glow: [128, 128], mural: [560, 420],
  // the far walls of the shops, whole: about 140 dots to a metre, from the floor to the ceiling
  bakery: [700, 417], florist: [571, 417], books: [800, 417], post: [571, 417], gelato: [655, 417], pharmacy: [700, 417], bar: [1004, 354],
};
const font = (s) => `900 ${s}px Unbounded, sans-serif`;
const tools = (g, lettering) => {
  const ink = (l, c = INK) => { if (l) { g.lineWidth = l; g.strokeStyle = c; g.stroke(); } }, fill = (c) => { if (c) { g.fillStyle = c; g.fill(); } };
  return {
    box(x, y, w, h, c, r = 0, l = 3) { g.beginPath(); if (r && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); fill(c); ink(l); },
    dot(x, y, r, c, l = 3, ry = r) { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); fill(c); ink(l); },
    poly(p, c, l = 3) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); fill(c); ink(l); },
    line(p, l = 3, c = INK) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); ink(l, c); },
    path(d, c, l = 3) { const p = new Path2D(d); if (c) { g.fillStyle = c; g.fill(p); } if (l) { g.lineWidth = l; g.strokeStyle = INK; g.stroke(p); } },
    text(s, x, y, size, c, wide) { s = lettering(s); g.font = font(size); g.letterSpacing = `${-size * 0.04}px`; const w = g.measureText(s).width; if (wide && w > wide) g.font = font((size * wide) / w); g.fillStyle = c; g.textAlign = "center"; g.fillText(s, x, y); },
  };
};
/** Shelves from wall to wall; `fn(i, y)` puts things on each. */
const shelves = (p, w, rows, fn, c = C.wood) => rows.forEach((y, i) => { fn(i, y); p.box(-6, y, w + 12, 9, c, 0, 3); });
/** The cupboards under the lowest shelf. */
const cupboards = (p, w, h, y, c, door, step = 92) => { p.box(-6, y, w + 12, h - y + 6, c, 0, 4); for (let x = 8; x < w; x += step) p.box(x, y + 12, step - 14, h - y - 24, door, 5, 3); };

const DRAW = {
  glass(g, w, h) { g.fillStyle = "rgba(190,214,255,.2)"; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.34)"; for (const [a, b] of [[0.16, 0.13], [0.33, 0.045], [0.74, 0.09]]) { g.beginPath(); g.moveTo(w * a + h * 0.5, 0); g.lineTo(w * (a + b) + h * 0.5, 0); g.lineTo(w * (a + b) - h * 0.5, h); g.lineTo(w * a - h * 0.5, h); g.fill(); } },
  open(g, w, h, p) { p.line([[w * 0.2, 26], [w / 2, 5], [w * 0.8, 26]], 4); p.box(5, 24, w - 10, h - 30, C.cream, 12, 5); p.text("ABIERTO", w / 2, 73, 38, C.orange, w - 34); },
  closed(g, w, h, p) { p.line([[w * 0.2, 26], [w / 2, 5], [w * 0.8, 26]], 4); p.box(5, 24, w - 10, h - 30, C.navy, 12, 5); p.text("CERRADO", w / 2, 73, 38, C.cream, w - 34); },
  number(g, w, h, p) { p.dot(w / 2, h / 2, w / 2 - 5, C.navy, 5, h / 2 - 5); p.text("15", w / 2, h / 2 + 18, 48, C.cream); },
  street(g, w, h, p) { p.box(5, 5, w - 10, h - 10, C.white, 14, 6); g.lineWidth = 7; g.strokeStyle = C.navy; g.strokeRect(22, 22, w - 44, h - 44); for (const x of [40, w - 40]) for (const y of [40, h - 40]) p.dot(x, y, 8, C.yellow, 0); p.text("CALLE DE", w / 2, 90, 44, C.navy); p.text("LA LUZ", w / 2, 146, 56, C.navy); },
  poster1(g, w, h, p) { p.box(4, 4, w - 8, h - 8, C.sky, 4, 5); p.dot(w / 2, 178, 82, C.yellow, 0); p.path("M52 306V214l-6-62 38 26q31-10 62 0l38-26-6 62v92z", C.white, 5); p.box(62, 206, 46, 24, INK, 9, 0); p.box(122, 206, 46, 24, INK, 9, 0); p.line([[104, 212], [126, 212]], 6); p.dot(115, 244, 6, C.orange, 0); p.box(7, 300, w - 14, h - 307, C.orange, 0, 0); p.text("EL GATO", w / 2, 336, 32, C.cream, w - 34); p.text("QUE VOLVIÓ", w / 2, 361, 17, INK, w - 60); },
  poster2(g, w, h, p) { p.box(4, 4, w - 8, h - 8, "#3a2c6e", 4, 5); for (const [x, y] of [[40, 60], [190, 40], [170, 150], [52, 180], [120, 34], [200, 220]]) p.dot(x, y, 4, C.yellow, 0); p.dot(w / 2, 312, 118, C.cream, 0); for (const [x, y, r] of [[76, 262, 13], [150, 246, 9], [120, 290, 16]]) p.dot(x, y, r, "#e6d3bd", 0); p.path("M115 54q34 40 30 104H85q-4-64 30-104z", C.red, 5); p.dot(115, 116, 14, C.blue, 5); p.path("M85 132l-24 34 26-6zM145 132l24 34-26-6z", C.yellow, 5); p.path("M98 162h34l-17 40z", C.orange, 5); p.box(7, 308, w - 14, h - 315, INK, 0, 0); p.text("LA LUNA", w / 2, 348, 36, C.yellow, w - 34); },
  clock(g, w, h, p) { p.dot(w / 2, h / 2, w / 2 - 6, C.cream, 10); p.dot(w / 2, h / 2, w / 2 - 26, C.white, 3); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), k = i % 3 ? 18 : 30; p.line([[w / 2 + s * 118, h / 2 + c * 118], [w / 2 + s * (118 - k), h / 2 + c * (118 - k)]], i % 3 ? 6 : 13); } },
  menu(g, w, h, p) { p.box(5, 5, w - 10, h - 10, C.wood, 10, 5); p.box(20, 20, w - 40, h - 40, "#2c3b36", 4, 4); p.text("MENÚ", w / 2, 66, 36, C.yellow); for (const [y, a, b] of [[96, 70, 20], [122, 92, 20], [148, 56, 20]]) { p.line([[36, y], [36 + a, y]], 6, C.cream); p.line([[w - 36 - b, y], [w - 36, y]], 6, C.pink); } g.lineCap = "round"; p.path("M66 196h72v34q0 32-36 32t-36-32z", C.cream, 0); g.lineWidth = 8; g.strokeStyle = C.cream; g.beginPath(); g.arc(141, 220, 15, -1.4, 1.5); g.stroke(); p.line([[88, 184], [94, 172]], 5, C.cream); p.line([[110, 184], [116, 172]], 5, C.cream); p.line([[52, 276], [152, 276]], 6, C.cream); },
  card(g, w, h, p) { p.box(5, 5, w - 10, h - 10, C.cream, 8, 6); p.line([[8, 12], [w / 2, h * 0.6], [w - 8, 12]], 6); },
  plate(g, w, h, p) { p.box(4, 4, w - 8, h - 8, C.white, 8, 5); p.box(7, 7, 22, h - 14, C.navy, 3, 0); p.text("LUMI 15", w / 2 + 11, 42, 33, INK, w - 56); },
  latte(g, w, h, p) { p.dot(60, 60, 57, "#7a4320", 0); p.dot(60, 60, 47, "#a9683a", 0); p.path("M60 92C20 62 30 34 47 34q9 0 13 10 4-10 13-10c17 0 27 28-13 58z", C.cream, 0); },
  glow(g, w, h) { const r = g.createRadialGradient(64, 64, 4, 64, 64, 63); r.addColorStop(0, "rgba(255,226,140,.62)"); r.addColorStop(0.45, "rgba(255,206,110,.3)"); r.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); },
  mural(g, w, h, p) { p.box(5, 5, w - 10, h - 10, C.sky, 10, 6); p.dot(w * 0.72, 150, 74, C.yellow, 5); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(8, 250 + i * 54); for (let x = 8; x <= w - 8; x += 8) g.lineTo(x, 250 + i * 54 + Math.sin(x / 34 + i * 1.7) * 16); g.lineTo(w - 8, h - 8); g.lineTo(8, h - 8); g.closePath(); g.fillStyle = [C.blue, "#7fabf5", C.navy][i]; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); } p.path("M96 262l22-86 120 66q-14 34-40 40h-74q-22-4-28-20z", C.orange, 5); p.text("BUENOS", w * 0.36, 86, 58, C.cream); p.text("DÍAS", w * 0.32, 146, 58, C.cream, w * 0.58); },
  bakery(g, w, h, p) {
    p.box(0, 0, w, h, "#ffd59c", 0, 0); for (let y = 0; y < h; y += 28) p.line([[0, y], [w, y]], 2, "#f2bd7c");
    const loaf = (x, y, r, c) => { p.dot(x, y - r * 0.62, r, c, 4, r * 0.62); for (const d of [-0.4, 0, 0.4]) p.line([[x + d * r - 5, y - r * 0.86], [x + d * r + 5, y - r * 0.42]], 3, C.cream); };
    shelves(p, w, [50, 137, 225, 311], (n, y) => { const i = [1, 0, 1, 2][n]; if (i === 0) for (let x = 40; x < w; x += 72) loaf(x, y, 30, x % 3 ? C.bread : C.crust); if (i === 1) for (let x = 24; x < w - 20; x += 19) { p.box(x, y - 58 - ((x * 7) % 11), 13, 60 + ((x * 7) % 11), x % 2 ? C.bread : C.crust, 6, 3); p.line([[x + 3, y - 44], [x + 10, y - 38]], 2, C.cream); p.line([[x + 3, y - 28], [x + 10, y - 22]], 2, C.cream); } if (i === 2) for (let x = 48; x < w; x += 104) { p.box(x - 34, y - 34, 68, 34, C.cream, 6, 4); p.dot(x, y - 40, 32, C.pink, 4, 11); p.dot(x, y - 56, 8, C.red, 3); } });
    cupboards(p, w, h, 320, C.crust, C.bread);
  },
  florist(g, w, h, p) {
    p.box(0, 0, w, h, "#d8f0d4", 0, 0); for (let x = 30; x < w; x += 62) { const y = 74 + (x % 40); p.line([[x, 0], [x, y]], 3); for (let i = 0; i < 6; i++) p.dot(x + ((i * 17) % 40) - 20, y + 10 + ((i * 13) % 26), 11, i % 2 ? C.leaf : C.leaf3, 3); }
    shelves(p, w, [232, 316], (i, y) => { for (let x = 36; x < w - 10; x += 58) { const c = [C.pink, C.yellow, C.red, C.lilac, C.white, C.orange][(x / 58 + i * 2) % 6 | 0]; p.poly([[x - 13, y - 30], [x + 13, y - 30], [x + 9, y], [x - 9, y]], i ? C.steel : C.terra, 3); for (const [a, b] of [[-14, -44], [0, -56], [14, -44], [-6, -38], [8, -38]]) { p.line([[x, y - 30], [x + a, y + b]], 3, C.leaf2); p.dot(x + a, y + b, 9, c, 3); p.dot(x + a, y + b, 3, C.yellow, 0); } } });
    cupboards(p, w, h, 325, C.leaf, C.leaf3);
  },
  books(g, w, h, p) { p.box(0, 0, w, h, "#7a4a26", 0, 0); const paints = [C.red, C.navy, C.yellow, C.green, C.pink, C.orange, C.blue, C.cream, C.plum, C.sky]; shelves(p, w, [66, 154, 242, 330], (i, y) => { let x = 4, n = i * 4; while (x < w) { n += 7; const b = 12 + (n * 5) % 13, a = 46 + (n * 11) % 26, c = paints[n % 10]; if (n % 23 === 0) { p.poly([[x, y], [x + 20, y - a], [x + 34, y - a + 6], [x + 15, y]], c, 3); x += 38; continue; } p.box(x, y - a, b, a, c, 1, 3); p.line([[x + 2, y - a + 13], [x + b - 2, y - a + 13]], 3, n % 3 ? C.cream : INK); x += b + 1; } }, C.wood); cupboards(p, w, h, 339, "#8f5a30", "#a56b3b"); },
  post(g, w, h, p) { p.box(0, 0, w, h, "#fbe3b4", 0, 0); for (let r = 0; r < 6; r++) for (let c = 0; c < 14; c++) { if (r > 0 && c > 4 && c < 9) continue; const x = 6 + c * 40, y = 14 + r * 42; p.box(x, y, 38, 40, "#c08a4c", 0, 3); if ((r * 3 + c * 5) % 4) { p.box(x + 6, y + 16, 26, 22, [C.white, C.cream, C.blue, C.pink][(r + c) % 4], 0, 2); p.line([[x + 7, y + 17], [x + 19, y + 27], [x + 31, y + 17]], 2); } } for (const [x, y, a, b, c] of [[214, 196, 84, 74, C.wood], [302, 216, 60, 54, "#e6b77c"], [224, 142, 60, 54, C.yellow], [300, 168, 54, 48, C.wood]]) { p.box(x, y, a, b, c, 2, 4); p.box(x + a * 0.42, y, a * 0.16, b, C.red, 0, 2); } p.dot(286, 98, 25, C.white, 4); p.line([[286, 98], [286, 82]], 4); p.line([[286, 98], [297, 104]], 4); cupboards(p, w, h, 270, C.orange, "#f28a42", 116); },
  gelato(g, w, h, p) { p.box(0, 0, w, h, "#ffe6f4", 0, 0); for (let y = 0; y < h; y += 34) for (let x = y % 68 ? 17 : 0; x < w; x += 34) p.box(x, y, 34, 34, (x + y) % 3 ? "#ffd9ef" : "#fff3fb", 0, 2); const paint = [C.pink, C.leaf3, C.yellow, "#8b5a3c", C.lilac, C.orange, C.cream]; g.save(); g.translate(0, 87); for (let i = 0; i < 7; i++) { const x = 56 + i * 90; if (i % 2) { p.box(x - 22, 40, 44, 84, paint[i % 7], 22, 4); p.box(x - 5, 124, 10, 30, C.wood, 3, 3); p.line([[x - 9, 58], [x - 9, 104]], 5, C.white); } else { p.poly([[x - 24, 96], [x + 24, 96], [x, 164]], C.bread, 4); p.dot(x - 11, 82, 20, paint[i], 4); p.dot(x + 13, 80, 20, paint[(i + 1) % 7], 4); p.dot(x, 56, 20, paint[(i + 3) % 7], 4); } } g.restore(); p.box(-6, 263, w + 12, h - 257, C.white, 0, 4); for (let x = 0; x < w; x += 56) p.box(x, 281, 56, h - 275, x % 112 ? C.pink : C.white, 0, 3); },
  pharmacy(g, w, h, p) { p.box(0, 0, w, h, "#def3e3", 0, 0); const paint = [C.green, C.white, C.orange, C.blue, C.pink, C.yellow]; shelves(p, w, [66, 154, 242, 330], (i, y) => { for (let x = 14, n = i; x < w; x += 34, n++) { const c = paint[n % 6]; if (n % 5 === 4) { p.box(x - 14, y - 42, 28, 42, C.white, 2, 3); p.box(x - 3, y - 32, 6, 20, C.red, 0, 0); p.box(x - 10, y - 25, 20, 6, C.red, 0, 0); } else { const a = 34 + (n * 13) % 18; p.box(x - 11, y - a, 22, a, c, 5, 3); p.box(x - 5, y - a - 12, 10, 12, INK, 1, 0); p.box(x - 10, y - a * 0.62, 20, 12, C.cream, 0, 2); } } }, C.white); cupboards(p, w, h, 339, C.white, C.leaf3); },
  bar(g, w, h, p) {
    p.box(0, 0, w, h, "#ffd08a", 0, 0); for (let x = 0; x < w; x += 44) p.line([[x, 0], [x, 246]], 2, "#f3ba6a");
    g.save(); g.translate(12, 54);
    p.box(26, 26, 232, 130, "#2c3b36", 4, 5); p.text("CAFÉ", 142, 66, 32, C.yellow, 212); for (const [y, a] of [[88, 96], [108, 72], [128, 112]]) { p.line([[46, y], [46 + a, y]], 5, C.cream); p.line([[208, y], [236, y]], 5, C.pink); }
    for (const y of [88, 170]) { for (let x = 306, n = y; x < 640; x += 30, n += 3) { if (y === 88) { p.box(x - 10, y - 22, 20, 20, [C.white, C.orange, C.pink, C.blue][n % 4], 3, 3); p.dot(x + 13, y - 13, 5, null, 3); } else { const a = 40 + (n * 7) % 18; p.box(x - 8, y - a, 16, a, [C.green, C.orange, C.red, C.navy, C.yellow][n % 5], 4, 3); p.box(x - 4, y - a - 10, 8, 10, C.cream, 0, 2); } } p.box(290, y, 362, 9, C.wood, 2, 3); }
    p.box(700, 74, 226, 120, C.red, 14, 5); p.box(700, 74, 226, 30, C.steel, 12, 5); for (const x of [738, 790, 842, 890]) p.dot(x, 89, 6, C.yellow, 3); p.box(722, 122, 182, 14, C.steel, 4, 4); for (const x of [760, 860]) { p.box(x - 20, 136, 40, 12, INK, 3, 0); p.line([[x - 24, 142], [x - 48, 150]], 7); p.box(x - 13, 166, 26, 18, C.white, 3, 3); }
    p.box(-20, 194, w + 20, 16, C.cream, 0, 5); p.box(-20, 210, w + 20, 100, C.orange, 0, 4); for (let x = 0; x < w; x += 98) p.box(x + 10, 226, 78, 60, "#f27f33", 6, 3);
    g.restore();
  },
};

/** Draws the sheet. `texts`: words of the street with their ink; `words`: the giant letters; `pets`: pictures of Lumi. Returns the canvas, the place of everything on it and a way to read one drawing. */
export const paper = (texts, words, pets, scale, lettering) => {
  const W = 4096, probe = document.createElement("canvas").getContext("2d"), jobs = [], track = (g, s, k) => { g.font = font(s); g.letterSpacing = `${s * k}px`; };
  for (const w of words) {
    const text = w.label.toUpperCase(), size = Math.min(330, 2100 / text.length), edge = Math.ceil(size * 0.09);
    track(probe, size, -0.04);
    const { width, actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = probe.measureText(text);
    jobs.push({ key: w.id, w: width + edge * 2, h: above + below + edge * 2, draw(g, a) {
      track(g, size, -0.04); g.textAlign = "center"; g.strokeStyle = INK; g.lineWidth = edge * 1.5;
      g.strokeText(text, a / 2, above + edge); g.fillStyle = w.face; g.fillText(text, a / 2, above + edge);
    } });
  }
  for (const p of pets) jobs.push({ key: p.n, w: 420, h: 420, draw(g) { const m = p.m.naturalWidth ? p.m : pets.find((o) => o.m.naturalWidth)?.m; if (m) g.drawImage(m, 0, 0, 420, 420); } });
  for (const [key, text, ink] of texts) { track(probe, 116, -0.03); jobs.push({ key, w: probe.measureText(text).width + 14, h: 132, draw(g, w) { track(g, 116, -0.03); g.textAlign = "center"; g.fillStyle = ink; g.fillText(text, w / 2, 108); } }); }
  for (const [key, [w, h]] of Object.entries(SHEET)) jobs.push({ key, w, h, draw: (g) => DRAW[key](g, w, h, tools(g, lettering)) });
  // Tall drawings first; each goes to the first row that still has room at its end.
  const gap = 8, rows = []; let end = 0;
  for (const j of [...jobs].sort((a, b) => b.h - a.h)) { j.w = Math.ceil(j.w); j.h = Math.ceil(j.h); let row = rows.find((r) => r.x + j.w <= W); if (!row) { rows.push(row = { x: 0, y: end }); end += j.h + gap; } j.x = row.x; j.y = row.y; row.x += j.w + gap; }
  const H = 2048, cv = document.createElement("canvas"), g = cv.getContext("2d"), cells = new Map(); cv.width = W * scale; cv.height = H * scale;
  if (end - gap > H) console.warn("The sheet is full", end - gap);
  for (const j of jobs) { g.save(); g.scale(scale, scale); g.translate(j.x, j.y); g.beginPath(); g.rect(0, 0, j.w, j.h); g.clip(); g.lineJoin = "round"; g.textBaseline = "alphabetic"; j.draw(g, j.w, j.h); g.restore(); cells.set(j.key, { u: j.x / W, v: j.y / H, w: j.w / W, h: j.h / H, ratio: j.w / j.h }); }
  /** The pixels of one drawing, from a small canvas of its own: the sheet itself never has to come back from the graphics card. */
  const read = (key) => { const j = jobs.find((o) => o.key === key), c = document.createElement("canvas"), q = c.getContext("2d", { willReadFrequently: true }); c.width = Math.round(j.w * scale); c.height = Math.round(j.h * scale); q.scale(scale, scale); q.lineJoin = "round"; j.draw(q, j.w, j.h); return q.getImageData(0, 0, c.width, c.height); };
  return { cv, cells, read };
};
