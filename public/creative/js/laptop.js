// The laptop of the Lumingo page: a MacBook Air with the M4 as a real mesh, in orange aluminium, lit by the same studio as the phone (WebGL 2).
import { clamp } from "./core.js";
import { STUDIO, linear } from "./body.js";

/* Units: the laptop is 1 wide (304 mm). x to the right, y up, z towards you, the deck is y = 0 and the hinge is z = 0. The lid has its own axes: y along it from the hinge, z out of the screen. */
const D = 0.707, T = 0.0245, TL = 0.0125, R = 0.036, EYE = 2.9, PIVOT = [0.001, 0.005], LID = [0.004, 0.703];
const SCREEN = { x: 0.476, y0: 0.0585, y1: 0.678 }, NOTCH = [0.042, 0.0205];
const U = 0.0617, WELL = [-0.4535, 0.05, 0.4535, 0.426], PAD = [-0.214, 0.438, 0.214, 0.697], GAP = 0.0032;
const BASE = 0, DECK = 1, KEY = 2, SHELL = 3, GLASS = 4, HINGE = 5;

/* The keys of a 13-inch Air, row by row: label and width in units; every row adds up to 14.5. */
const f = (n) => Array.from({ length: n }, (_, i) => [`F${i + 1}`]), abc = (s) => s.split(" ").map((c) => [c]);
const ROWS = [
  [["esc", 1.5], ...f(12), ["", 1]],
  [...abc("~` !1 @2 #3 $4 %5 ^6 &7 *8 (9 )0 _- +="), ["delete", 1.5, 1]],
  [["tab", 1.5, -1], ...abc("Q W E R T Y U I O P {[ }]"), ["|\\"]],
  [["caps lock", 1.75, -1], ...abc("A S D F G H J K L :; \"'"), ["return", 1.75, 1]],
  [["shift", 2.25, -1], ...abc("Z X C V B N M <, >. ?/"), ["shift", 2.25, 1]],
  [["fn"], ["control"], ["option"], ["command", 1.25], ["", 5], ["command", 1.25], ["option"], ["◀", 1, 0, 2], ["▲▼", 1, 0, 3], ["▶", 1, 0, 2]],
];
const KEYS = ROWS.flatMap((row, r) => {
  let x = -7.25 * U; const z = WELL[1] + 0.0035 + r * U * 0.997, h = U;
  return row.flatMap(([label, w = 1, side = 0, low = 0]) => {
    const a = x + GAP / 2, b = (x += w * U) - GAP / 2, z0 = z + GAP / 2, z1 = z + h - GAP / 2, m = (z0 + z1) / 2, cut = GAP / 4;
    if (low === 3) return [{ label: "▲", side, box: [a, z0, b, m - cut] }, { label: "▼", side, box: [a, m + cut, b, z1] }];
    return [{ label, side, box: [a, low ? m + cut : z0, b, z1] }];
  });
});

/* ---------- The mesh ---------- */
const mesh = () => {
  const V = [], I = [], Q = Math.PI / 2;
  const put = (p, n, mat, lid) => V.push(...p, ...n, mat, lid) / 8 - 1;
  /** A plate with round corners. `rows` go down its side: how far in from the outline, height, and the direction out and up. `to` puts (across, along, height) into the axes of the part. */
  const plate = ([x0, y0, x1, y1], r, n, rows, to, mats, lid) => {
    const ring = [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]].flatMap(([x, y], c) => Array.from({ length: n + 1 }, (_, i) => [x, y, Math.cos((c + i / n) * Q), Math.sin((c + i / n) * Q)])), w = ring.length, from = V.length / 8;
    for (const [inset, h, out, up] of rows) for (const [x, y, c, s] of ring) put(to(x + c * (r - inset), y + s * (r - inset), h), to(c * out, s * out, up), mats[1], lid);
    for (let v = 0; v + 1 < rows.length; v++) for (let u = 0; u < w; u++) { const a = from + v * w + u, b = from + v * w + ((u + 1) % w); I.push(a, b, a + w, b, b + w, a + w); }
    [rows[0], rows.at(-1)].forEach(([inset, h], k) => { // the two faces
      const mat = mats[k * 2]; if (mat === undefined) return;
      const nn = to(0, 0, k ? -1 : 1), o = put(to((x0 + x1) / 2, (y0 + y1) / 2, h), nn, mat, lid);
      for (const [x, y, c, s] of ring) put(to(x + c * (r - inset), y + s * (r - inset), h), nn, mat, lid);
      for (let i = 0; i < w; i++) I.push(o, o + 1 + i, o + 1 + ((i + 1) % w));
    });
  };
  /** The side of a plate `t` thick: the upper edge is rounded by `a`, the lower one by `b`. */
  const side = (t, a, b, n = 7) => [...Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Q, s = Math.sin(q), c = Math.cos(q); return [a * (1 - s), -a * (1 - c), s, c]; }), ...Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Q, s = Math.sin(q), c = Math.cos(q); return [b * (1 - c), -t + b * (1 - s), c, -s]; })];
  plate([-0.5, 0, 0.5, D], R, 14, side(T, 0.0028, 0.011), (x, y, h) => [x, h, y], [DECK, BASE, BASE], 0);
  plate([-0.5, LID[0], 0.5, LID[1]], R, 14, side(TL, 0.0016, 0.0052), (x, y, h) => [x, y, h], [GLASS, SHELL, SHELL], 1);
  const cap = [[0.0016, 0.0026, 0, 1], [0.0005, 0.0022, 0.7, 0.7], [0, 0.0012, 1, 0], [0, -0.001, 1, 0]];
  for (const { box } of KEYS) plate(box, 0.0062, 4, cap, (x, y, h) => [x, h, y], [KEY, KEY], 0);
  const from = V.length / 8, N = 14; // the hinge
  for (const x of [-0.41, 0.41]) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; put([x, -0.0045 + Math.cos(a) * 0.0078, 0.0015 + Math.sin(a) * 0.0078], [0, Math.cos(a), Math.sin(a)], HINGE, 0); }
  for (let i = 0; i < N; i++) I.push(from + i, from + i + 1, from + N + 1 + i, from + i + 1, from + N + 2 + i, from + N + 1 + i);
  return { v: new Float32Array(V), i: new Uint16Array(I) };
};

/* ---------- Shaders ---------- */
const v2 = (...a) => `vec2(${a.map((n) => n.toFixed(5)).join()})`, fl = (n) => n.toFixed(5), box = ([a, b, c, d], r) => `(P.xz - ${v2((a + c) / 2, (b + d) / 2)}, ${v2((c - a) / 2, (d - b) / 2)}, ${fl(r)})`;
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 m;
uniform mat3 Q; uniform vec3 O; uniform vec4 A; uniform vec2 S; out vec3 P, N, W; flat out int K;
vec3 lid(vec3 v){ return vec3(v.x, v.y * A.y - v.z * A.x, v.y * A.x + v.z * A.y); }
void main(){ vec3 a = p, b = n; if (m.y > .5) { a = lid(p) + vec3(0, ${fl(PIVOT[0])}, ${fl(PIVOT[1])}); b = lid(n); }
  W = Q * (a - O) * A.z; N = Q * b; P = p; K = int(m.x + .5); float q = 1. - W.z / ${fl(EYE)}; gl_Position = vec4(W.xy / S, -W.z / 4., q); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 P, N, W; flat in int K; out vec4 C;
uniform vec3 tint; uniform sampler2D mark, keys, view; uniform float lit;
${STUDIO}
float slab(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float fres(float c, float f0){ return f0 + (1. - f0) * pow(1. - c, 5.); }
vec3 metal; vec3 V;
/* Anodised aluminium: blasted, so it answers softly, with a wide sheen and hardly any mirror. What looks down at you gets the light the page throws back. */
vec3 alu(vec3 n, float bend){ vec3 r = reflect(-V, n); float ca = max(dot(n, V), 0.); return (studio(r, .34 + bend) * .5 + studio(r, .9) * .34 + studio(n, 1.2) * .3 + .05 + .34 * smoothstep(.25, -.35, n.y) * smoothstep(-.3, .7, n.z)) * mix(metal, vec3(1), fres(ca, 0.) * .35); }
void hole(inout vec3 c, vec2 p, vec2 h, float r, float w){ float d = slab(p, h, r); c = mix(c * 1.35, c, smoothstep(.0002, .0011 + w, d)); c = mix(vec3(.004) + metal * .03 * smoothstep(-.4, 1., p.y / h.y), c, smoothstep(-w, w, d)); }
void main(){
  V = normalize(vec3(0, 0, ${fl(EYE)}) - W); vec3 n = normalize(N), c = vec3(0); metal = mix(tint, vec3(.95, .84, .78), .12) * 1.02 + .012;
  float w = length(fwidth(P)) * .6 + 1e-5, bend = min(length(fwidth(n)) * .7, .5); vec3 shown = vec3(0); float on = 0.;
  if (K == ${BASE}) {
    c = alu(n, bend); float up = P.y + ${fl(T)};
    if (abs(P.x) > .49 && P.z < .3) {
      vec2 q = vec2(P.z, P.y + .0122);
      if (P.x < 0.) { // MagSafe with its five pins, and two USB-C
        hole(c, q - vec2(.072, 0), vec2(.0245, .0062), .0062, w); vec2 g = q - vec2(.072, 0); float a = abs(g.x), d = min(min(length(g), length(vec2(a - .0075, g.y))), length(vec2(a - .015, g.y))); c = mix(vec3(.55, .42, .2), c, smoothstep(.0016 - w, .0016 + w, d));
        for (int i = 0; i < 2; i++) { vec2 u = q - vec2(.137 + .05 * float(i), 0); hole(c, u, vec2(.0148, .0047), .0047, w); c = mix(vec3(.05), c, smoothstep(-w, w, slab(u, vec2(.0105, .0011), .0011))); }
      } else hole(c, q - vec2(.07, 0), vec2(.0064), .0064, w); // headphones
    }
    if (n.z > -.2 && P.z > ${fl(D - 0.02)}) { float d = slab(vec2(P.x, P.y), vec2(.092, .0082), .004); c = mix(c * 1.5 + metal * .1, c, smoothstep(-w, w, d)); } // the scoop to open it with
    c *= mix(.55, 1., smoothstep(-.002, .012, up));
  } else if (K == ${DECK}) {
    n = normalize(n + (vec3(P.x * .16, 0., (P.z - .35) * .22))); c = alu(n, bend);
    float well = slab${box(WELL, 0.0085)}, pad = slab${box(PAD, 0.011)};
    c *= 1. - .3 * exp(-max(P.z, 0.) / .02); // the lid stands over the back edge
    c = mix(c * 1.22, c, smoothstep(.0004, .0012 + w, abs(well - .0008)));
    c = mix(vec3(.0035), c, smoothstep(-w, w, well));
    c = mix(c, c * 1.1, smoothstep(w, -w, pad)); c *= 1. - .62 * (1. - smoothstep(.0004, .0009 + w, abs(pad))) * min(1., .0011 / w);
  } else if (K == ${KEY}) {
    vec3 r = reflect(-V, n); float ca = max(dot(n, V), 0.);
    c = vec3(.0068, .0066, .0072) * (studio(n, 1.) * 1.1 + .4) + studio(r, .5) * fres(ca, .02) * .42;
    if (P.y > .0021) { vec2 uv = (P.xz - ${v2(WELL[0], WELL[1])}) / ${v2(WELL[2] - WELL[0], WELL[3] - WELL[1])}; c += vec3(.62, .6, .57) * texture(keys, uv).a; }
  } else if (K == ${SHELL}) {
    bool back = P.z < ${fl(-TL + 0.0004)}; if (back) n = normalize(N + vec3(-P.x * .14, (P.y - .35) * .2, 0.)); c = alu(n, bend);
    if (back) { vec4 k = texture(mark, vec2(-P.x, .355 - P.y) / .27 + .5); c = mix(c, pow(k.rgb, vec3(2.2)) * (studio(n, 1.) * .3 + studio(reflect(-V, n), .5) * .12 + .74), k.a); }
    else c = mix(c, c * .6, smoothstep(.02, .0, P.y) * .7);
  } else if (K == ${GLASS}) {
    vec3 r = reflect(-V, normalize(n + vec3(P.x * .03, (P.y - .35) * .03, 0.))); float ca = max(dot(n, V), 0.); vec3 glare = studio(r, .03) * fres(ca, .022);
    float edge = -slab(P.xy - ${v2(0, (LID[0] + LID[1]) / 2)}, ${v2(0.5, (LID[1] - LID[0]) / 2)}, ${fl(R)});
    c = vec3(.0032) + glare; c = mix(vec3(.0015), c, smoothstep(.0026, .0034 + w, edge)); c = mix(alu(n, .3), c, smoothstep(.0022 - w, .0022 + w, edge));
    vec2 q = P.xy - ${v2(0, (SCREEN.y0 + SCREEN.y1) / 2)}, h = ${v2(SCREEN.x, (SCREEN.y1 - SCREEN.y0) / 2)}; float d = slab(q, h, q.y > 0. ? .0115 : .003);
    vec2 t = P.xy - ${v2(0, SCREEN.y1)}; float cam = max(slab(t, ${v2(NOTCH[0], NOTCH[1])}, .0065), t.y); on = smoothstep(w * .7, -w * .7, d) * smoothstep(-w * .7, w * .7, cam) * lit;
    vec2 uv = vec2(q.x, -q.y) / (2. * h) + .5; shown = texture(view, uv, -.6).rgb * (.97 + .03 * ca) + glare * .55;
    float eye = length(t + vec2(0, .0098)); c += (vec3(.012, .02, .05) * (1. - smoothstep(.0022, .0036, eye)) + vec3(.1, .16, .3) * (1. - smoothstep(.0002, .0011, length(t + vec2(.0007, .0091))))) * step(t.y, 0.); // the camera
  } else c = vec3(.006) + studio(reflect(-V, n), .5) * .02;
  c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
  C = vec4(mix(c, min(shown, 1.), on), 1.);
}`;
/* What it stands on: the shadow of the base, seen through the same eye. */
const SVERT = `#version 300 es
uniform mat3 Q; uniform vec3 O; uniform vec4 A; uniform vec2 S; out vec2 p;
void main(){ p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * vec2(.95, .8); vec3 W = Q * (vec3(p.x, ${fl(-T - 0.012)}, p.y + ${fl(D / 2)}) - O) * A.z; gl_Position = vec4(W.xy / S, 0., 1. - W.z / ${fl(EYE)}); }`;
const SFRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 C; uniform float lit; uniform vec2 size;
void main(){ vec2 e = min(gl_FragCoord.xy, size - gl_FragCoord.xy) / size.x, q = abs(p) - ${v2(0.47, D / 2 - 0.03)}; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.), t = clamp(.62 - d / .5, 0., 1.), a = (t * t * (3. - 2. * t) * .36 + .3 * exp(-max(d, 0.) / .022)) * lit * smoothstep(.44, .3, d) * smoothstep(0., .09, min(e.x, e.y)); // it fades out before the canvas ends
  a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; C = vec4(vec3(.09, .04, .02) * a, a); }`;

/** The letters on the keys. */
const letters = () => {
  const W = WELL[2] - WELL[0], H = WELL[3] - WELL[1], c = document.createElement("canvas"), g = c.getContext("2d"), k = 2048 / W; c.width = 2048; c.height = Math.round(H * k); g.fillStyle = "#fff";
  const face = (px, w = 500) => { g.font = `${w} ${px}px -apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif`; };
  for (const { label, side, box: [x0, z0, x1, z1] } of KEYS) {
    const a = (x0 - WELL[0]) * k, b = (x1 - WELL[0]) * k, t = (z0 - WELL[1]) * k, e = (z1 - WELL[1]) * k, x = (a + b) / 2, y = (t + e) / 2; g.textAlign = "center"; g.textBaseline = "middle";
    if (/^[◀▲▼▶]$/.test(label)) { const s = 9, [dx, dy] = { "◀": [-1, 0], "▶": [1, 0], "▲": [0, -1], "▼": [0, 1] }[label]; g.beginPath(); g.moveTo(x + dx * s, y + dy * s); g.lineTo(x - dx * s + dy * s, y - dy * s + dx * s); g.lineTo(x - dx * s - dy * s, y - dy * s - dx * s); g.fill(); }
    else if (/^F\d/.test(label)) { face(19); g.fillText(label, x, e - 26); }
    else if (label.length === 1) { face(46, 400); g.fillText(label, x, y + 2); }
    else if (label.length === 2 && label !== "fn") { face(34, 400); g.fillText(label[0], x, y - 25); g.fillText(label[1], x, y + 25); }
    else if (label) { face(22); if (side) g.textAlign = side < 0 ? "left" : "right"; g.fillText(label, side < 0 ? a + 16 : side > 0 ? b - 16 : x, e - 24); }
  }
  return c;
};

/** `screens`: addresses of the pictures for the display, 1600 by 1000. `bar`: the words of the menu bar over them, left and right of the notch. `pose({x, y, s, rx, ry, rz, open})` draws the laptop, x and y are those of its middle; `tip(u)` is where the upper edge of the lid is then. `wake()` tells if there is a graphics card. */
export function laptop(st, { screens, mark, bar, paint }) {
  const cv = document.createElement("canvas"), color = linear(paint), pics = []; cv.className = "lap"; cv.setAttribute("aria-hidden", "true"); st.append(cv);
  let gl = null, G = null, dead = false, w = 1, bw = 1, bh = 1, now = null, was = "", shown = 0, asked = false, told = "";
  const texture = (src, unit, mip = true) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const n of ["S", "T"]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_WRAP_${n}`], gl.CLAMP_TO_EDGE);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 12);
    return t;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((o) => gl.getShaderInfoLog(o)).join("\n"));
    return { p, u: new Proxy({}, { get: (c, k) => (c[k] ??= gl.getUniformLocation(p, k)) }) };
  };
  const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  /** A picture of the web version under the menu bar of the system. */
  const desktop = (im) => {
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 1600; c.height = 1040; g.drawImage(im, 0, 0, im.naturalWidth, 1, 0, 0, 1600, 41); g.drawImage(im, 0, 40, 1600, 1000); // the bar takes the colour of the picture
    g.fillStyle = "#1f1a14"; g.textBaseline = "middle"; let x = 26; bar[0].forEach((t, i) => { g.font = `${i ? 500 : 700} 19px "Golos Text",sans-serif`; g.fillText(t, x, 21); x += g.measureText(t).width + 26; });
    g.font = '600 19px "Golos Text",sans-serif'; g.textAlign = "right"; g.fillText(bar[1], 1574, 21); return c;
  };
  const build = () => {
    G = { body: program(VERT, FRAG), shade: program(SVERT, SFRAG), vao: gl.createVertexArray(), none: gl.createVertexArray(), view: [] };
    const m = mesh(); G.count = m.i.length; gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
    const clear = document.createElement("canvas"); clear.width = clear.height = 1; G.mark = texture(clear, 0); G.keys = texture(letters(), 1); G.view.blank = texture(clear, 2); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const mine = G; // a lost context starts over with a new one
    load(mark).then((im) => { if (mine !== G) return; G.mark = texture(im, 0); render(); }).catch(() => {});
    (async () => { // one picture at a time, the one on the screen first
      await document.fonts.load('700 19px "Golos Text"', bar[0].join("")).catch(() => {});
      for (const i of [...screens.keys()].sort((a, b) => Math.abs(a - shown) - Math.abs(b - shown))) { try { pics[i] ??= desktop(await load(screens[i])); if (mine !== G) return; G.view[i] = texture(pics[i], 2); if (i === shown) render(); } catch { /* the display stays dark */ } }
      cv.dataset.ready = "";
    })();
  };
  const open = () => {
    try { gl = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl) { dead = true; return; } build(); render(); } catch (e) { console.warn(e); gl = null; dead = true; }
  };
  const ORIGIN = [0, 0.27, 0.2], space = ({ s, rx, ry, rz, open }) => {
    const r = Math.PI / 180, [cx, sx, cy, sy, cz, sz, ca, sa] = [rx, ry, rz, open].flatMap((v) => [Math.cos(v * r), Math.sin(v * r)]);
    const turn = (x, y, z) => { const a = x * cy + z * sy, b = -x * sy + z * cy, c = y * cx - b * sx; return [a * cz + c * sz, -a * sz + c * cz, y * sx + b * cx]; };
    return { Q: [...turn(1, 0, 0), ...turn(0, 1, 0), ...turn(0, 0, 1)], A: [ca, sa, s, 0], put: (x, y, z) => { const p = turn(x - ORIGIN[0], y - ORIGIN[1], z - ORIGIN[2]).map((v) => v * s), q = 1 - p[2] / EYE; return [(p[0] / q) * w, (-p[1] / q) * w]; }, lid: (u, v, d) => [u, v * sa - d * ca + PIVOT[0], v * ca + d * sa + PIVOT[1]] };
  };
  const render = () => {
    if (!gl || !now || gl.isContextLost()) return;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const same = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix3fv(u.Q, false, now.Q); gl.uniform3fv(u.O, ORIGIN); gl.uniform4fv(u.A, now.A); gl.uniform2f(u.S, bw / 2 / w, bh / 2 / w); return u; };
    let u = same(G.shade); gl.uniform1f(u.lit, clamp(now.Q[5] * 7)); gl.uniform2f(u.size, cv.width, cv.height); gl.bindVertexArray(G.none); gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    u = same(G.body); gl.uniform3fv(u.tint, color); gl.uniform1f(u.lit, G.view[shown] ? 1 : 0);
    [["mark", G.mark], ["keys", G.keys], ["view", G.view[shown] ?? G.view.blank]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
    const state = `${G.view[shown] ? shown + 1 : 0} ${now.Q[8] < 0 ? "back" : "front"}`; if (state !== told) { told = state; [cv.dataset.view, cv.dataset.side] = state.split(" "); } // which picture is on the display and which side is seen
    gl.bindVertexArray(G.vao); gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
  };
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); G = null; });
  cv.addEventListener("webglcontextrestored", () => { build(); render(); });
  return {
    wake() { if (!asked) { asked = true; open(); } return !dead; },
    size(width) { w = width; bw = Math.ceil(w * 1.85); bh = Math.ceil(w * 1.6); const k = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(bw * k); cv.height = Math.round(bh * k); cv.style.width = `${bw}px`; cv.style.height = `${bh}px`; was = ""; },
    show(i) { shown = i; was = ""; },
    tip(u) { return now.put(...now.lid(u, LID[1], -TL / 2)); },
    pose(p) {
      const key = Object.values(p).map((v) => v.toFixed(3)).join(); if (key === was) return; was = key;
      now = space(p); cv.style.transform = `translate(${p.x - bw / 2}px,${p.y - bh / 2}px)`; render();
    },
  };
}
