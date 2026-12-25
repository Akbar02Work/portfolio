// Lumingo's 13-inch MacBook Air M4, lit by the same studio as the phone (WebGL 2).
import { breathe, clamp, lookUp } from "./core.js";
import { STUDIO, adaptiveViewport, linear } from "./body.js";
import { isDark, onTheme } from "./theme.js";

/* Units: the laptop is 1 wide (304 mm). x to the right, y up, z towards you, the deck is y = 0 and the hinge is z = 0. The lid has its own axes: y along it from the hinge, z out of the screen. */
const D = 0.707, T = 0.023, TL = 0.011, R = 0.035, EYE = 2.9;
// The bottom of the display wraps behind the deck and meets the clutch on its axis.
const PIVOT = [-0.005, 0.0005], LID = [0, 0.707];
// The axis is below the deck, so a closing lid is raised by this much and lies on the deck instead of sinking into it.
const LIFT = 0.0054;
const SCREEN = { x: 0.481, y0: 0.0627, y1: 0.688 }, NOTCH = [0.05, 0.0195];
const U = 0.0624, WELL = [-0.459, 0.041, 0.459, 0.418], PAD = [-0.211, 0.426, 0.211, 0.69], GAP = 0.006;
const BASE = 0, DECK = 1, FOOT = 2, SHELL = 3, GLASS = 4, HINGE = 5;

/* The keys of a 13-inch Air, row by row: label and width in units; every row adds up to 14.5. */
const f = (n) => Array.from({ length: n }, (_, i) => [`F${i + 1}`]), abc = (s) => s.split(" ").map((c) => [c]);
const ROWS = [
  [["esc", 1.5, -1], ...f(12), ["Touch ID"]],
  [...abc("~` !1 @2 #3 $4 %5 ^6 &7 *8 (9 )0 _- +="), ["delete", 1.5, 1]],
  [["tab", 1.5, -1], ...abc("Q W E R T Y U I O P {[ }]"), ["|\\"]],
  [["caps lock", 1.75, -1], ...abc("A S D F G H J K L :; \"'"), ["return", 1.75, 1]],
  [["shift", 2.25, -1], ...abc("Z X C V B N M <, >. ?/"), ["shift", 2.25, 1]],
  [["fn"], ["control"], ["option"], ["command", 1.25], ["", 5], ["command", 1.25], ["option"], ["◀", 1, 0, 2], ["▲▼", 1, 0, 3], ["▶", 1, 0, 2]],
];
const KEYS = ROWS.flatMap((row, r) => {
  const h = 0.061, z = WELL[1] + 0.0055 + r * h;
  let x = -7.25 * U;
  return row.flatMap(([label, w = 1, side = 0, low = 0]) => {
    const a = x + GAP / 2, b = (x += w * U) - GAP / 2, z0 = z + GAP / 2, z1 = z + h - GAP / 2, m = (z0 + z1) / 2, cut = GAP / 4;
    if (low === 3) return [{ label: "▲", side, box: [a, z0, b, m - cut] }, { label: "▼", side, box: [a, m + cut, b, z1] }];
    return [{ label, side, box: [a, low ? m + cut : z0, b, z1] }];
  });
});

const CAPS = (weight, px) => `${weight} ${px}px -apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif`;

/* ---------- The mesh ---------- */
let geometry; // a context that is opened again takes the ready one
const mesh = () => {
  const V = [], I = [], Q = Math.PI / 2;
  const put = (p, n, mat, lid) => V.push(...p, ...n, mat, lid) / 8 - 1;
  /** A plate with round corners. `rows` go down its side: how far in from the outline, height, and the direction out and up. `to` puts (across, along, height) into the axes of the part. */
  const plate = ([x0, y0, x1, y1], r, n, rows, to, mats, lid) => {
    const ring = [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]].flatMap(([x, y], c) => Array.from({ length: n + 1 }, (_, i) => [x, y, Math.cos((c + i / n) * Q), Math.sin((c + i / n) * Q)])), w = ring.length, from = V.length / 8;
    for (const [inset, h, out, up] of rows) for (const [x, y, c, s] of ring) put(to(x + c * (r - inset), y + s * (r - inset), h), to(c * out, s * out, up), mats[1], lid);
    // The deck is in XZ, the lid in XY. Keep both wound outwards for back-face culling.
    const tri = (a, b, c) => lid ? I.push(a, c, b) : I.push(a, b, c);
    for (let v = 0; v + 1 < rows.length; v++) for (let u = 0; u < w; u++) { const a = from + v * w + u, b = from + v * w + ((u + 1) % w); tri(a, b, a + w); tri(b, b + w, a + w); }
    [rows[0], rows.at(-1)].forEach(([inset, h], k) => { // the two faces
      const mat = mats[k * 2]; if (mat === undefined) return;
      const nn = to(0, 0, k ? -1 : 1), o = put(to((x0 + x1) / 2, (y0 + y1) / 2, h), nn, mat, lid);
      for (const [x, y, c, s] of ring) put(to(x + c * (r - inset), y + s * (r - inset), h), nn, mat, lid);
      for (let i = 0; i < w; i++) {
        const a = o + 1 + i, b = o + 1 + ((i + 1) % w);
        if (k) tri(o, a, b); else tri(o, b, a);
      }
    });
  };
  /** The side of a plate `t` thick: the upper edge is rounded by `a`, the lower one by `b`. */
  const side = (t, a, b, n = 3) => [...Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Q, s = Math.sin(q), c = Math.cos(q); return [a * (1 - s), -a * (1 - c), s, c]; }), ...Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Q, s = Math.sin(q), c = Math.cos(q); return [b * (1 - c), -t + b * (1 - s), c, -s]; })];
  const horizontal = (x, y, h) => [x, h, y];
  plate([-0.5, 0, 0.5, D], R, 9, side(T, 0.0018, 0.01), horizontal, [DECK, BASE, BASE], 0);
  plate([-0.5, LID[0], 0.5, LID[1]], R, 9, side(TL, 0.0013, 0.004), (x, y, h) => [x, y, h], [GLASS, SHELL, SHELL], 1);
  const foot = [[0, -T + 0.0005, 1, 0], [0.003, -T - 0.0035, 0.65, -0.76]];
  for (const x of [-0.425, 0.425]) for (const z of [0.08, D - 0.08]) {
    plate([x - 0.032, z - 0.032, x + 0.032, z + 0.032], 0.031, 4, foot, horizontal, [undefined, FOOT, FOOT], 0);
  }
  const from = V.length / 8, N = 12;
  for (const x of [-0.39, 0.39]) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; put([x, PIVOT[0] + Math.cos(a) * 0.008, PIVOT[1] + Math.sin(a) * 0.008], [0, Math.cos(a), Math.sin(a)], HINGE, 0); }
  for (let i = 0; i < N; i++) I.push(from + i, from + i + 1, from + N + 1 + i, from + i + 1, from + N + 2 + i, from + N + 1 + i);
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};

/* ---------- Shaders ---------- */
const v2 = (...a) => `vec2(${a.map((n) => n.toFixed(5)).join()})`, fl = (n) => n.toFixed(5), box = ([a, b, c, d], r) => `(P.xz - ${v2((a + c) / 2, (b + d) / 2)}, ${v2((c - a) / 2, (d - b) / 2)}, ${fl(r)})`;
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 m;
uniform mat3 Q; uniform vec3 O; uniform vec4 A; uniform vec2 S; out vec3 P, N, W; flat out int K;
vec3 lid(vec3 v){ return vec3(v.x, v.y * A.y - v.z * A.x, v.y * A.x + v.z * A.y); }
void main(){ vec3 a = p, b = n; if (m.y > .5) { a = lid(p) + vec3(0, ${fl(PIVOT[0])} + A.w, ${fl(PIVOT[1])}); b = lid(n); }
  W = Q * (a - O) * A.z; N = Q * b; P = p; K = int(m.x + .5); float q = 1. - W.z / ${fl(EYE)}; gl_Position = vec4(W.xy / S, -W.z / 4., q); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 P, N, W; flat in int K; out vec4 C;
uniform vec3 tint; uniform sampler2D mark, keys, view; uniform float lit; uniform vec3 eve;
${STUDIO}
float slab(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float fres(float c, float f0){ return f0 + (1. - f0) * pow(1. - c, 5.); }
vec3 metal; vec3 V;
/* Anodised aluminium: blasted, so it answers softly, with a wide sheen and hardly any mirror. What looks down at you gets the light the page throws back. */
vec3 alu(vec3 n, float bend){ vec3 r = reflect(-V, n); float ca = max(dot(n, V), 0.); return (studio(r, .34 + bend) * .5 + studio(r, .9) * .34 + studio(n, 1.2) * .3 + .05 + .34 * (1. - smoothstep(-.35, .25, n.y)) * smoothstep(-.3, .7, n.z)) * mix(metal, vec3(1), fres(ca, 0.) * .35); }
void hole(inout vec3 c, vec2 p, vec2 h, float r, float w){ float d = slab(p, h, r); c = mix(c * 1.35, c, smoothstep(.0002, .0011 + w, d)); c = mix(vec3(.004) + metal * .03 * smoothstep(-.4, 1., p.y / h.y), c, smoothstep(-w, w, d)); }
void main(){
  V = normalize(vec3(0, 0, ${fl(EYE)}) - W); vec3 n = normalize(N), c = vec3(0); metal = mix(tint, vec3(.95, .84, .78), .12) * 1.02 + .012;
  float w = length(fwidth(P)) * .6 + 1e-5, bend = min(length(fwidth(n)) * .7, .5); vec4 decal = vec4(0);
  if (K == ${BASE}) {
    c = alu(n, bend); float up = P.y + ${fl(T)};
    if (abs(P.x) > .49 && P.z < .3) {
      vec2 q = vec2(P.z, P.y + .009);
      if (P.x < 0.) { // MagSafe with its five pins, and two USB-C
        vec2 g = q - vec2(.077, 0);
        float slot = slab(g, vec2(.028, .0063), .0063);
        c = mix(metal * (.28 + .36 * smoothstep(.005, .012, g.y + .006)), c, smoothstep(-w, w, slot));
        float a = abs(g.x), d = min(min(length(g), length(vec2(a - .0075, g.y))), length(vec2(a - .015, g.y)));
        c = mix(vec3(.78, .7, .52), c, smoothstep(.0016 - w, .0016 + w, d));
        for (int i = 0; i < 2; i++) { vec2 u = q - vec2(.138 + .049 * float(i), 0); hole(c, u, vec2(.0148, .0047), .0047, w); c = mix(vec3(.05), c, smoothstep(-w, w, slab(u, vec2(.0105, .0011), .0011))); }
      } else hole(c, q - vec2(.07, 0), vec2(.0064), .0064, w); // headphones
    }
    if (P.z > ${fl(D - 0.02)}) {
      float d = slab(P.xy, vec2(.081, .009), .007);
      vec3 scoop = metal * (.46 + .74 * smoothstep(-.009, -.002, P.y)) * (1. - .67 * smoothstep(.072, .081, abs(P.x)));
      c = mix(scoop, c, smoothstep(-w, w, d));
    } // the scoop to open it with
    c *= mix(.55, 1., smoothstep(-.002, .012, up));
  } else if (K == ${DECK}) {
    n = normalize(n + (vec3(P.x * .16, 0., (P.z - .35) * .22))); c = alu(n, bend);
    float well = slab${box(WELL, 0.012)}, pad = slab${box(PAD, 0.015)};
    c *= (1.12 - .18 * P.x + .12 * P.z) * (1. - .38 * exp(-P.z / .021));
    // A shallow recess in the same aluminium. The key texture is transparent between caps.
    c *= .91 + .09 * smoothstep(-w, w, well);
    c *= 1. - .32 * (1. - smoothstep(.0008, .002 + w, abs(well)));
    vec2 uv = (P.xz - ${v2(WELL[0], WELL[1])}) / ${v2(WELL[2] - WELL[0], WELL[3] - WELL[1])};
    decal = texture(keys, uv);
    decal.rgb *= .91 + .16 * abs(n.y);
    float seam = .55 * fwidth(pad) + .0001;
    c *= 1. + .045 * (1. - smoothstep(-seam, seam, pad));
    c *= 1. - .65 * (1. - smoothstep(.00025, .00065 + seam, abs(pad))) * min(1., .00085 / seam);
    c *= 1. - .5 * smoothstep(${fl(D - 0.008)}, ${fl(D)}, P.z) * (1. - smoothstep(.075, .082, abs(P.x)));
  } else if (K == ${SHELL}) {
    bool back = P.z < ${fl(-TL + 0.0004)}; if (back) n = normalize(N + vec3(-P.x * .14, (P.y - .35) * .2, 0.)); c = alu(n, bend);
    if (back) { vec4 k = texture(mark, vec2(-P.x, .355 - P.y) / .27 + .5); c = mix(c, pow(k.rgb, vec3(2.2)) * (studio(n, 1.) * .3 + studio(reflect(-V, n), .5) * .12 + .74), k.a); }
    else c = mix(c, c * .6, (1. - smoothstep(0., .02, P.y)) * .7);
  } else if (K == ${GLASS}) {
    vec3 r = reflect(-V, normalize(n + vec3(P.x * .03, (P.y - .35) * .03, 0.))); float ca = max(dot(n, V), 0.); vec3 glare = studio(r, .03) * fres(ca, .022);
    vec2 q = P.xy - ${v2(0, (SCREEN.y0 + SCREEN.y1) / 2)}, h = ${v2(SCREEN.x, (SCREEN.y1 - SCREEN.y0) / 2)};
    float d = slab(q, h, q.y > 0. ? .012 : .001);
    vec2 t = P.xy - ${v2(0, SCREEN.y1)};
    float cam = slab(t, ${v2(NOTCH[0], NOTCH[1])}, .004);
    float on = (1. - smoothstep(-w * .7, w * .7, d)) * smoothstep(-w * .7, w * .7, cam) * lit;
    vec2 uv = vec2(q.x, -q.y) / (2. * h) + .5;
    decal = vec4(texture(view, uv, -.6).rgb * eve * (.97 + .03 * ca) + glare * .55, on);
    if (on >= 1.) { C = vec4(decal.rgb, 1.); return; }
    float edge = -slab(P.xy - ${v2(0, (LID[0] + LID[1]) / 2)}, ${v2(0.5, (LID[1] - LID[0]) / 2)}, ${fl(R)});
    c = vec3(.001) + glare * .72;
    c += vec3(.006, .007, .009) * (1. - smoothstep(.037 - w, .037 + w, P.y));
    c = mix(metal * .48, c, smoothstep(.0018 - w, .0018 + w, edge));
    float eye = length(t + vec2(0, .0098)); c += (vec3(.012, .02, .05) * (1. - smoothstep(.0022, .0036, eye)) + vec3(.1, .16, .3) * (1. - smoothstep(.0002, .0011, length(t + vec2(.0007, .0091))))) * step(t.y, 0.); // the camera
  } else if (K == ${HINGE}) {
    c = (abs(P.x) > .34 ? metal * .5 : vec3(.006)) * (.6 + .4 * n.y);
  } else c = vec3(.017) + .08 * metal * max(n.z, 0.);
  c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
  C = vec4(mix(c, decal.rgb, decal.a), 1.);
}`;
/* What it stands on: the shadow of the base, seen through the same eye. */
const SVERT = `#version 300 es
uniform mat3 Q; uniform vec3 O; uniform vec4 A; uniform vec2 S; out vec2 p;
void main(){ p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * vec2(.95, .8); vec3 W = Q * (vec3(p.x, ${fl(-T - 0.004)}, p.y + ${fl(D / 2)}) - O) * A.z; float q = 1. - W.z / ${fl(EYE)}; gl_Position = vec4(W.xy / S, .99 * q, q); }`;
const SFRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 C; uniform float lit; uniform vec2 size;
void main(){ vec2 e = min(gl_FragCoord.xy, size - gl_FragCoord.xy) / size.x, q = abs(p) - ${v2(0.47, D / 2 - 0.03)}; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.), t = clamp(.62 - d / .5, 0., 1.), a = (t * t * (3. - 2. * t) * .36 + .3 * exp(-max(d, 0.) / .022)) * lit * (1. - smoothstep(.3, .44, d)) * smoothstep(0., .09, min(e.x, e.y)); // it fades out before the canvas ends
  a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; C = vec4(vec3(.09, .04, .02) * a, a); }`;

// Keycaps sit almost flush with the deck. Bake the bevel, legends and contact shadows
// into the existing keyboard map once, leaving the aluminium visible through the gaps.
const functionIcon = (g, key, x, y) => {
  g.save(); g.translate(x, y); g.scale(1.55, 1.55);
  g.lineWidth = 1.65; g.lineCap = g.lineJoin = "round";
  const line = (d) => g.stroke(new Path2D(d));
  if (key <= 2) {
    if (key === 1) g.scale(.75, .75);
    g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) { line("M8 0h2.5"); g.rotate(Math.PI / 4); }
  } else if (key === 3) line("M-11 -7h12v8h-12z M5 -7h6v5H5z M-9 5h6v3h-6z M1 2h10v6H1z");
  else if (key === 4) line("M3 3l7 7 M4 -3a7 7 0 1 1 -14 0a7 7 0 1 1 14 0");
  else if (key === 5) line("M-3 -8a3 3 0 0 1 6 0v7a3 3 0 0 1 -6 0z M-7 -1a7 7 0 0 0 14 0 M0 6v5");
  else if (key === 6) line("M-2 -10a10 10 0 1 0 12 12A10 10 0 0 1 -2 -10Z");
  else if (key <= 9) {
    if (key === 7) g.scale(-1, 1);
    line(key === 8 ? "M-9 -7l10 7l-10 7z M5 -7v14 M10 -7v14" : "M-11 -7L0 0l-11 7z M0 -7L11 0L0 7z");
  } else {
    line("M-10 -3h4l5 -5v16l-5 -5h-4z");
    if (key > 10) line("M3 -4q4 4 0 8");
    if (key === 12) line("M7 -7q7 7 0 14");
  }
  g.restore();
};
const keyboard = () => {
  const W = WELL[2] - WELL[0], H = WELL[3] - WELL[1], c = document.createElement("canvas"), g = c.getContext("2d"), k = 2048 / W; c.width = 2048; c.height = Math.round(H * k); g.fillStyle = "#fff";
  const face = (px, w = 500) => { g.font = CAPS(w, px); };
  const rounded = (x, y, w, h, r, color) => {
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = color; g.fill();
  };
  for (const { label, side, box: [x0, z0, x1, z1] } of KEYS) {
    const a = (x0 - WELL[0]) * k, b = (x1 - WELL[0]) * k, t = (z0 - WELL[1]) * k, e = (z1 - WELL[1]) * k, x = (a + b) / 2, y = (t + e) / 2; g.textAlign = "center"; g.textBaseline = "middle";
    const w = b - a, h = e - t, r = Math.min(15, h * .22);
    rounded(a - 2, t - 2, w + 4, h + 6, r + 2, "#10121b88");
    rounded(a, t, w, h, r, "#101115");
    rounded(a + 2, t + 1, w - 4, h - 5, r - 1, "#45464b");
    const cap = g.createLinearGradient(0, t, 0, e);
    cap.addColorStop(0, "#27282e"); cap.addColorStop(1, "#1c1d22");
    rounded(a + 3, t + 3, w - 6, h - 8, r - 2, cap);
    if (label === "Touch ID") {
      const d = w * .31;
      rounded(x - d, y - d, 2 * d, 2 * d, d, "#090a0d");
      rounded(x - d + 3, y - d + 5, 2 * d - 6, 2 * d - 6, d, "#35353b");
      rounded(x - d + 4, y - d + 5, 2 * d - 8, 2 * d - 9, d, "#191a20");
      continue;
    }
    g.fillStyle = g.strokeStyle = "#efeff1";
    if (/^[◀▲▼▶]$/.test(label)) { const s = 9, [dx, dy] = { "◀": [-1, 0], "▶": [1, 0], "▲": [0, -1], "▼": [0, 1] }[label]; g.beginPath(); g.moveTo(x + dx * s, y + dy * s); g.lineTo(x - dx * s + dy * s, y - dy * s + dx * s); g.lineTo(x - dx * s - dy * s, y - dy * s - dx * s); g.fill(); }
    else if (/^F\d/.test(label)) { functionIcon(g, Number(label.slice(1)), x, t + 44); face(19); g.fillText(label, x, e - 26); }
    else if (label.length === 1) { face(46, 400); g.fillText(label, x, y + 2); }
    else if (label.length === 2 && label !== "fn") { face(34, 400); g.fillText(label[0], x, y - 25); g.fillText(label[1], x, y + 25); }
    else if (label) {
      face(21); if (side) g.textAlign = side < 0 ? "left" : "right";
      g.fillText(label, side < 0 ? a + 16 : side > 0 ? b - 16 : label === "fn" ? b - 26 : x, e - 24);
      const symbol = { command: "⌘", control: "⌃", option: "⌥" }[label];
      if (symbol) { face(34); g.fillText(symbol, x < 0 ? a + 32 : b - 32, t + 32); }
      if (label === "fn") {
        g.lineWidth = 2.5; g.beginPath(); g.arc(a + 30, e - 26, 13, 0, 2 * Math.PI);
        g.moveTo(a + 35, e - 26); g.ellipse(a + 30, e - 26, 5, 13, 0, 0, 2 * Math.PI);
        g.moveTo(a + 17, e - 26); g.lineTo(a + 43, e - 26); g.stroke();
      }
      if (label === "caps lock") rounded(a + 19, t + 20, 9, 9, 5, "#08080a");
    }
  }
  return c;
};

/** `screens`: addresses of the pictures for the display, 1600 by 1000. `bar`: the words of the menu bar over them, left and right of the notch. `pose({x, y, s, rx, ry, rz, open})` draws the laptop, x and y are those of its middle; `tip(u)` is where the upper edge of the lid is then. `wake()` tells if there is a graphics card. */
export function laptop(st, { screens, mark, bar, paint, signal, onDisplay, onDead }) {
  lookUp(CAPS(500, 34), "⌘⌃⌥");
  const cv = document.createElement("canvas"), color = linear(paint); cv.className = "lap"; cv.setAttribute("aria-hidden", "true"); st.append(cv);
  let gl = null, G = null, dead = false, w = 1, bw = 1, bh = 1, now = null, was = "", shown = 0, asked = false, told = "";
  let position = "";
  const texture = (src, unit, mip = true) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const n of ["S", "T"]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${n}`], gl.CLAMP_TO_EDGE);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (G.an) gl.texParameterf(gl.TEXTURE_2D, G.an.TEXTURE_MAX_ANISOTROPY_EXT, unit === 1 ? 8 : 4);
    return t;
  };
  const link = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
    gl.linkProgram(p);
    return p;
  };
  const program = (p) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((o) => gl.getShaderInfoLog(o)).join("\n"));
    return { p, u: new Proxy({}, { get: (c, k) => Object.hasOwn(c, k) ? c[k] : (c[k] = gl.getUniformLocation(p, k)) }) };
  };
  const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  /** A picture of the web version under the menu bar of the system. */
  const desktop = (c, im) => {
    const g = c.getContext("2d"); g.drawImage(im, 0, 0, im.naturalWidth, 1, 0, 0, 1600, 41); g.drawImage(im, 0, 40, 1600, 1000); // the bar takes the colour of the picture
    g.fillStyle = "#1f1a14"; g.textAlign = "left"; g.textBaseline = "middle"; let x = 26; bar[0].forEach((t, i) => { g.font = `${i ? 500 : 700} 19px "Golos Text",sans-serif`; g.fillText(t, x, 21); x += g.measureText(t).width + 26; });
    g.font = '600 19px "Golos Text",sans-serif'; g.textAlign = "right"; g.fillText(bar[1], 1574, 21); return c;
  };
  // It is built a screen ahead, while the page moves: in pieces, with the shaders compiled in the background. The phone screenshot stands in until then.
  let turn = 0;
  const build = async () => {
    const mine = ++turn, late = () => mine !== turn || signal.aborted || gl.isContextLost();
    const programs = [link(VERT, FRAG), link(SVERT, SFRAG)], parallel = gl.getExtension("KHR_parallel_shader_compile");
    await breathe();
    if (late()) return;
    geometry ??= mesh();
    await breathe();
    if (late()) return;
    const letters = keyboard();
    await breathe();
    while (!late() && parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) await new Promise((r) => { setTimeout(r, 30); });
    if (late()) return;
    fill(...programs.map(program), letters);
    render();
  };
  const fill = (body, shade, letters) => {
    G = { an: gl.getExtension("EXT_texture_filter_anisotropic"), body, shade, vao: gl.createVertexArray(), none: gl.createVertexArray(), view: [] };
    const m = geometry; G.count = m.i.length; gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    const clear = document.createElement("canvas"); clear.width = clear.height = 1; G.mark = texture(clear, 0); G.keys = texture(letters, 1); G.view.blank = texture(clear, 2); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const mine = G; // a lost context starts over with a new one
    load(mark).then((im) => { if (mine !== G || signal.aborted || gl.isContextLost()) return; G.mark = texture(im, 0); render(); }).catch(() => {});
    // A slow screen must not block the other two. Only the synchronous upload uses the shared canvas.
    const staging = document.createElement("canvas");
    staging.width = 1600; staging.height = 1040;
    const fonts = document.fonts.load('700 19px "Golos Text"', bar[0].join("")).catch(() => {});
    screens.forEach(async (src, i) => {
      try {
        const [im] = await Promise.all([load(src), fonts]);
        if (mine !== G || signal.aborted || gl.isContextLost()) return;
        await breathe();
        if (mine !== G || gl.isContextLost()) return;
        G.view[i] = texture(desktop(staging, im), 2);
        if (i === shown) render();
      } catch { /* The matching phone screenshot remains visible. */ }
    });
  };
  const fail = (e) => { console.warn(e); G = gl = null; dead = true; onDead(); }; // the page goes on with the phone
  const open = () => {
    try { gl = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) { dead = true; return; } build().catch(fail); } catch (e) { fail(e); }
  };
  const ORIGIN = [0, 0.27, 0.2], space = ({ s, rx, ry, rz, open }) => {
    const r = Math.PI / 180, [cx, sx, cy, sy, cz, sz, ca, sa] = [rx, ry, rz, open].flatMap((v) => [Math.cos(v * r), Math.sin(v * r)]);
    const lift = LIFT * Math.max(0, ca), turn = (x, y, z) => { const a = x * cy + z * sy, b = -x * sy + z * cy, c = y * cx - b * sx; return [a * cz + c * sz, -a * sz + c * cz, y * sx + b * cx]; };
    return { Q: [...turn(1, 0, 0), ...turn(0, 1, 0), ...turn(0, 0, 1)], A: [ca, sa, s, lift], put: (x, y, z) => { const p = turn(x - ORIGIN[0], y - ORIGIN[1], z - ORIGIN[2]).map((v) => v * s), q = 1 - p[2] / EYE; return [(p[0] / q) * w, (-p[1] / q) * w]; }, lid: (u, v, d) => [u, v * sa - d * ca + PIVOT[0] + lift, v * ca + d * sa + PIVOT[1]] };
  };
  const render = (time) => {
    if (!gl || !G || !now || signal.aborted || gl.isContextLost()) return;
    const [vw, vh] = viewport.draw(gl, position, time);
    const same = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix3fv(u.Q, false, now.Q); gl.uniform3fv(u.O, ORIGIN); gl.uniform4fv(u.A, now.A); gl.uniform2f(u.S, bw / 2 / w, bh / 2 / w); return u; };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    const u = same(G.body); gl.uniform3fv(u.tint, color); gl.uniform1f(u.lit, G.view[shown] ? 1 : 0); gl.uniform3fv(u.eve, isDark() ? [0.965, 0.92, 0.865] : [1, 1, 1]); // the evening tone of the display, the same as on the phone (css/demo.css)
    [["mark", G.mark], ["keys", G.keys], ["view", G.view[shown] ?? G.view.blank]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
    gl.bindVertexArray(G.vao); gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
    const view = G.view[shown] ? shown + 1 : 0, side = now.Q[8] < 0 ? "back" : "front";
    const state = `${view} ${side}`;
    if (state !== told) {
      told = state;
      cv.dataset.view = view;
      cv.dataset.side = side;
      cv.toggleAttribute("data-ready", !!view);
      onDisplay(view);
    }
    // Draw the shadow last, behind the model. Depth rejection skips covered pixels.
    gl.disable(gl.CULL_FACE);
    if (now.Q[5] > 0) {
      const shade = same(G.shade);
      gl.uniform1f(shade.lit, clamp(now.Q[5] * 7)); gl.uniform2f(shade.size, vw, vh);
      gl.bindVertexArray(G.none); gl.enable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    }
  };
  const viewport = adaptiveViewport(cv, render);
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    viewport.reset();
    G = null; was = told = "";
    delete cv.dataset.view; delete cv.dataset.side; delete cv.dataset.ready;
    onDisplay(0);
  }, { signal });
  onTheme(() => render(), signal);
  cv.addEventListener("webglcontextrestored", () => {
    build().catch((e) => { G = null; console.warn(e); });
  }, { signal });
  return {
    // Only CPU geometry. No context, textures or screen downloads yet.
    prepare() { if (!asked && !signal.aborted) geometry ??= mesh(); },
    wake() { if (!asked) { asked = true; open(); } return !dead; },
    size(width) {
      w = width; bw = Math.ceil(w * 1.7); bh = Math.ceil(w * 1.6);
      // Cap the rendered display at its source resolution on large Retina monitors.
      const k = Math.min(devicePixelRatio || 1, 2, 1600 / w);
      viewport.size(bw, bh, k); was = "";
    },
    show(i) { shown = i; was = ""; },
    tip(u) { return now.put(...now.lid(u, LID[1], -TL / 2)); },
    pose(p, time = performance.now()) {
      const key = Object.values(p).map((v) => v.toFixed(3)).join(); if (key === was) return; was = key;
      now = space(p); position = `translate(${p.x - bw / 2}px,${p.y - bh / 2}px)`;
      render(time);
    },
  };
}
