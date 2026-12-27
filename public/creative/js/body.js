// The body of the phone: a real mesh lit by a small studio (WebGL 2). The screen stays live HTML and lies on its front face; both are placed by one matrix.
import { $, calm, clamp } from "./core.js";
import { COLORS, current, onTint } from "./tint.js";

/* Units: the phone is 1 wide. x to the right, y down, z towards you, the front glass is z = 0 and the back is z = -T. */
const T = 0.108, H = 2.058, R = 0.058, TOP = -H / 2;
// Lenses on the back: x, y, radius of the ring, how far it stands out, kind (0 round, 1 periscope, 2 laser focus, 3 flash)
const LENSES = [[0.322, TOP + 0.162, 0.096, 0.03, 0], [0.322, TOP + 0.386, 0.096, 0.03, 0], [0.322, TOP + 0.61, 0.096, 0.03, 1], [0.116, TOP + 0.386, 0.066, 0.022, 0], [0.116, TOP + 0.156, 0.062, 0.01, 2], [0.116, TOP + 0.272, 0.023, 0.003, 3]];
// Volume and power on the right side: top edge, length; half their width
const KEYS = [[TOP + 0.4, 0.25], [TOP + 0.765, 0.14]], KEY = 0.115 * T, KEYZ = -0.346 * T;
// Plastic breaks in the frame for the antennas, measured on a real S22 Ultra: y on the left and right sides, x on the top and bottom ends
const BREAKS = { left: [TOP + 0.187, TOP + 0.55], right: [-TOP - 0.204], top: [0.142], bottom: [-0.307, 0.326] }, BREAK = 0.0062;
const LOGO = { y: 0.17, size: 0.56 };
const METAL = 0, BACK = 1, FRONT = 2, SEAM = 3, RING = 4, LENS = 5;

/* ---------- The mesh: outlines (angle u) swept along profiles (rows v). Every row knows its direction, so the normals are exact. ---------- */
let geometry, frontGeometry; // Reuse each mesh across WebGL contexts.
// Reserve the current mesh once. If a profile changes, retry with its measured sizes.
const mesh = (frontOnly, floats = frontOnly ? 79400 : 223420, indices = frontOnly ? 44088 : 123576) => {
  const V = new Float32Array(floats), I = new Uint16Array(indices), Q = Math.PI / 2;
  let vi = 0, ii = 0;
  const vertex = (x, y, z, nx, ny, nz, mat, a, b, c) => {
    V[vi++] = x; V[vi++] = y; V[vi++] = z;
    V[vi++] = nx; V[vi++] = ny; V[vi++] = nz;
    V[vi++] = mat; V[vi++] = a; V[vi++] = b; V[vi++] = c;
  };
  // Match winding to the outward normal. The projection flips the page's downward Y axis.
  const triangle = (a, b, c, sign) => { I[ii++] = a; I[ii++] = sign > 0 ? c : b; I[ii++] = sign > 0 ? b : c; };
  const curve = (f, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, e = 1e-4, a = f(t - e), b = f(t + e); return [...f(t), b[0] - a[0], b[1] - a[1]]; });
  /** A polyline with rounded corners: [across, along, radius]. */
  const path = (pts, n) => pts.flatMap(([x, y, r = 0], i) => {
    const a = pts[i - 1], b = pts[i + 1], dir = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
    if (!a) return [[x, y, ...dir(pts[0], b)]];
    if (!b) return [[x, y, ...dir(a, pts[i])]];
    const p = dir(a, pts[i]), q = dir(pts[i], b);
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, s = 1 - t; return [x - p[0] * r * s * s + q[0] * r * t * t, y - p[1] * r * s * s + q[1] * r * t * t, p[0] * s + q[0] * t, p[1] * s + q[1] * t]; });
  });
  /** `at(ring step, row)` gives a point and its two tangents. */
  const skin = (steps, rows, at, mat, sign, info = [0, 0, 0]) => {
    const from = vi / 10;
    for (let v = 0; v < rows; v++) for (const u of steps) {
      const [p, a, b] = at(u, v), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = sign / (Math.hypot(...n) || 1);
      vertex(p[0], p[1], p[2], n[0] * l, n[1] * l, n[2] * l, mat, info[0], info[1], info[2]);
    }
    const w = steps.length;
    for (let v = 0; v + 1 < rows; v++) for (let u = 0; u < w; u++) {
      const a = from + v * w + u, b = from + v * w + ((u + 1) % w);
      triangle(a, b, a + w, sign); triangle(b, b + w, a + w, sign);
    }
  };
  const corners = (n) => [0, 1, 2, 3].flatMap((c) => Array.from({ length: n + 1 }, (_, i) => [c, (c + i / n) * Q]));
  const SX = [1, -1, -1, 1], SY = [1, 1, -1, -1];

  /* The body. Its long sides (`side`) and its top and bottom (`end`) have different profiles; round the corner one flows into the other. */
  const frame = corners(20);
  const wrap = (side, end, mat) => skin(frame, side.length, ([c, a], v) => {
    const s = side[v], e = end[v], odd = c % 2, t = a / Q - c, up = odd ? 1 - t : t, k = up * up * (3 - 2 * up), dk = (6 * up * (1 - up) / Q) * (odd ? -1 : 1), cos = Math.cos(a), sin = Math.sin(a);
    return [[SX[c] * (0.5 - R - s[0]) + R * cos, SY[c] * (H / 2 - R - e[0]) + R * sin, s[1] + (e[1] - s[1]) * k], [-R * sin, R * cos, (e[1] - s[1]) * dk], [-SX[c] * s[2], -SY[c] * e[2], s[3] + (e[3] - s[3]) * k]];
  }, mat, -1);
  const roll = (x0, x1, z0, z1, n) => curve((t) => [x1 + (x0 - x1) * Math.sin(t * Q), z0 + (z1 - z0) * (1 - Math.cos(t * Q))], n); // the glass falls away towards the edge
  const lip = roll(0.004, 0.013, 0, -0.075 * T, 8);
  const flat = (x, z, sign, mat) => { // a flat face: the outline and its middle
    const from = vi / 10;
    vertex(0, 0, z, 0, 0, sign, mat, 0, 0, 0);
    for (const [c, a] of frame) vertex(SX[c] * (0.5 - R - x) + R * Math.cos(a), SY[c] * (H / 2 - R - 0.013) + R * Math.sin(a), z, 0, 0, sign, mat, 0, 0, 0);
    for (let i = 0; i < frame.length; i++) triangle(from, from + 1 + i, from + 1 + ((i + 1) % frame.length), sign);
  };
  if (frontOnly) {
    // The opaque HTML display starts 0.024 in from the edge. Leave some
    // overlap for perspective and low-resolution frames, shade only the rim.
    const rim = [[0.05, 0, -1, 0], [0.013, 0, -1, 0]];
    wrap(rim, rim, FRONT);
  } else flat(0.013, 0, 1, FRONT);
  wrap(lip, lip, FRONT);
  const gap = (x, a, b) => path([[x, a], [x + 0.0025, (a + b) / 2, 0.0005], [x, b]], 2);
  wrap(gap(0.004, -0.075 * T, -0.1 * T), gap(0.004, -0.075 * T, -0.1 * T), SEAM);
  const band = (b, soft) => curve((t) => { const a = -0.092, q = 2 * t - 1; return [soft * q * q + 0.0034 * q ** 8, (a + (b - a) * (q + 1) / 2) * T]; }, 40);
  wrap(band(-0.6, 0.0026), band(-0.925, 0.0006), METAL);
  wrap(gap(0.006, -0.592 * T, -0.612 * T), gap(0.004, -0.915 * T, -0.935 * T), SEAM);
  const fall = (x0, x1, z0) => curve((t) => { const a = t * Q; return [x0 + (x1 - x0) * (1 - Math.cos(a)), (z0 - (1 + z0) * Math.sin(a)) * T]; }, 20);
  wrap(fall(0.006, 0.062, -0.605), fall(0.004, 0.013, -0.93), BACK);
  if (!frontOnly) flat(0.062, -T, -1, BACK);

  /* Lenses: a turned metal ring and the glass inside it. What is under the glass is worked out in the shader. */
  const circle = (n) => Array.from({ length: n }, (_, i) => (i / n) * Q * 4);
  if (!frontOnly) for (const [x, y, r, h, kind] of LENSES) {
    const w = kind === 3 ? 0.002 : r * 0.08 + 0.004, deep = kind > 1 ? 0.0012 : 0.006, glass = r - w - deep * 0.7;
    const turn = (rows, mat) => skin(circle(96), rows.length, (a, v) => { const [q, up, dq, du] = rows[v], c = Math.cos(a), s = Math.sin(a); return [[x + q * c, y + q * s, -T - up], [-s, c, 0], [dq * c, dq * s, -du]]; }, mat, -1, [x, y, mat === LENS ? glass + kind * 10 : r]);
    turn(path([[r, -0.004], [r, h, Math.min(0.0055, h * 0.6)], [r - w, h, Math.min(0.0034, w * 0.45)], [glass, h - deep]], 9), RING);
    turn([[glass, h - deep, -1, 0], [glass * 0.5, h - deep, -1, 0], [1e-4, h - deep, -1, 0]], LENS);
  }
  for (const [top, long] of KEYS) {
    const b = KEY, a = long / 2, cy = top + a, rows = path([[0, -0.004], [0, 0.0105, 0.0045], [b * 0.6, 0.0105]], 7);
    rows.push([b, 0.0105, 1, 0]);
    skin(corners(10), rows.length, ([c, t], v) => { const [q, up, dq, du] = rows[v], r = b - q, cs = Math.cos(t), sn = Math.sin(t); return [[0.5 + up, cy + SX[c] * (a - b) + r * cs, KEYZ + r * sn], [0, -sn, cs], [du, -dq * cs, -dq * sn]]; }, METAL, 1, [1, 0, 0]);
  }
  if (vi !== floats || ii !== indices) return mesh(frontOnly, vi, ii);
  return { v: V, i: I };
};

/* ---------- Shaders ---------- */
const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 m;
uniform mat4 M; uniform vec4 C; uniform vec2 S; uniform float D;
out vec3 P, W; centroid out vec3 E, N; flat out vec4 K;
void main(){ vec4 w = M * vec4(p, 1.); W = w.xyz; P = E = p; N = n; K = m; float q = 1. - w.z / D; gl_Position = vec4((w.x - C.x * q) / S.x, -(w.y - C.y * q) / S.y, -w.z / 1200., q); }`;

const lines = (axis, at) => at.map((v) => `line(E.${axis} - ${v.toFixed(4)}, w)`).join(" + ").replaceAll("- -", "+ ");
export const STUDIO = `/* The studio stands still around you, so the reflections slide over the phone as it turns. d: right, up, towards you. s: how blurred. */
float lamp(vec3 d, vec3 l, vec2 h, float s){ l = normalize(l); vec3 t = normalize(cross(vec3(0, 1, 0), l)); float z = dot(d, l); vec2 q = abs(vec2(dot(d, t), dot(d, cross(l, t)))) / max(z, .06), e = 1. - smoothstep(max(h - s, -s * .5), h + s, q); return e.x * e.y * smoothstep(0., .1 + s * .5, z) * h.x * h.y / ((h.x + s * .45) * (h.y + s * .45)); }
vec3 studio(vec3 d, float s){
  vec3 c = mix(vec3(.05, .042, .046), vec3(.34, .32, .31), smoothstep(-1. - s * .4, 1.1 + s * .4, d.y));
  c += vec3(1., .96, .91) * (lamp(d, vec3(.45, .42, .8), vec2(.34, .5), s) * 2.3 + lamp(d, vec3(-.95, .1, .42), vec2(.17, 2.4), s) * 2.6 + lamp(d, vec3(-.3, 1., .1), vec2(.7, .5), s) * 1.4);
  return c + vec3(.93, .95, 1.) * (lamp(d, vec3(1., .05, .12), vec2(.2, 2.4), s) * 2.2 + lamp(d, vec3(-.62, 0., -.8), vec2(.3, 2.4), s) * 1.1);
}
`;
const fragment = (frontOnly) => `#version 300 es
${frontOnly ? "#define FRONT_ONLY" : ""}
precision highp float;
in vec3 P, W; centroid in vec3 E, N; flat in vec4 K; out vec4 O; // E is P kept inside the triangle: on faces thinner than a pixel the plain value overshoots and the edges break into dashes
uniform mat3 Q; uniform float D; uniform vec3 tint; uniform vec4 L[6]; uniform sampler2D logo; uniform vec2 at; uniform float rim, art;
${STUDIO}/* What the lenses see: the same studio with round lamps. Square ones add up to a head and shoulders in the small dome; the two tall strips stay and slide over it as crescents. */
float orb(vec3 d, vec3 l, float w){ return exp((dot(d, normalize(l)) - 1.) / w); }
vec3 optic(vec3 d, float s){
  vec3 c = mix(vec3(.04, .036, .042), vec3(.36, .34, .34), smoothstep(-1., 1.1, d.y));
  c += vec3(1., .96, .91) * (orb(d, vec3(.45, .42, .8), .07 + s) * 2. + orb(d, vec3(-.3, 1., .1), .2 + s) * .9 + lamp(d, vec3(-.95, .1, .42), vec2(.15, 2.4), .1 + s) * 2.8);
  return c + vec3(.93, .95, 1.) * (lamp(d, vec3(1., .05, .12), vec2(.18, 2.4), .1 + s) * 2.4 + lamp(d, vec3(-.62, 0., -.8), vec2(.3, 2.4), .12 + s) * 1.1);
}
vec3 view(vec3 v){ v = Q * v; return vec3(v.x, -v.y, v.z); }
float groove(float y, float h){ return mix(.3, 1., smoothstep(0., .007, length(vec2(max(abs(E.y - y) - h, 0.), E.z - ${KEYZ.toFixed(5)})) - ${KEY.toFixed(5)})); } // the frame darkens round a key
/* The openings in the frame. p is the place on the end of the phone (across, through the thickness), s is how far the eye's ray moves sideways per unit of depth. */
vec3 px; // the size of a pixel on the phone
vec2 slot(vec2 p, vec2 h){ return sign(p) * max(abs(p) - h + min(h.x, h.y), 0.); } // from the middle line of a rounded slot, h is half its size
float cover(vec2 g, float d){ float w = dot(abs(g), px.xz) * .6 + 1e-5; return smoothstep(-w, w, d); }
void cut(inout vec3 c, vec2 p, vec2 h, float edge, float deep, vec2 s, vec3 n, vec3 vp, vec3 metal){
  float r = min(h.x, h.y); vec2 a = slot(p, h), g = a / max(length(a), 1e-5); float d = length(a) - r;
  vec3 rim = normalize(n - vec3(g.x, 0., g.y) * .9); c = mix(studio(view(reflect(-vp, rim)), .35) * metal, c, cover(g, d - edge)); // the bevelled lip
  vec2 q = slot(p + s * deep, h); float wall = clamp((length(q) - r) / (length(s) * deep + 1e-4), 0., 1.); // 0: the ray reaches the bottom, 1: it meets the wall right at the lip
  c = mix(vec3(.002) + metal * .07 * pow(wall, 4.), c, cover(g, d));
}
float line(float d, float w){ return 1. - smoothstep(-w, w, abs(d) - ${BREAK}); }
vec3 ends(vec3 c, vec3 n, vec3 vp, vec3 metal){
  vec2 p = vec2(E.x, E.z + ${(0.5085 * T).toFixed(5)}), s = -vp.xz / max(dot(vp, n), .22);
  if (E.y < 0.) { cut(c, p - vec2(.104, 0), vec2(.0045), .0008, .012, s, n, vp, metal); return c; } // the upper microphone
  // SIM tray: a hairline, and the hole for the pin
  vec2 a = slot(p - vec2(.214, 0), vec2(.095, .0175)), g = a / max(length(a), 1e-5); float w = dot(abs(g), px.xz) * .7;
  c *= 1. - .7 * (1. - smoothstep(.0008, .0008 + w, abs(length(a) - .0175))) * min(1., .0022 / w);
  cut(c, p - vec2(.137, 0), vec2(.0058), .0008, .014, s, n, vp, metal);
  cut(c, p - vec2(.102, 0), vec2(.005), .0008, .014, s, n, vp, metal); // microphone
  // USB-C and its tongue
  cut(c, p, vec2(.0575, .0205), .0045, .05, s, n, vp, metal * 1.25);
  vec2 q = slot(p + s * .009, vec2(.043, .0052)), i = slot(p, vec2(.0575, .0205));
  c = mix(c, vec3(.012) + metal * .05 * studio(view(n), 1.), (1. - cover(vec2(.7), length(q) - .0052)) * (1. - cover(vec2(.7), length(i) - .0205)));
  float x = p.x + .2245, k = clamp(floor(x / .0196 + 3.), 0., 5.) - 2.5; cut(c, vec2(x - k * .0196, p.y), vec2(.0046, .0125), .0008, .016, s, n, vp, metal); // six slots of the speaker
  // S Pen: its rounded end sits in the hole
  vec2 o = p + vec2(.4045, 0); cut(c, o, vec2(.041, .0295), .0012, .01, s, n, vp, metal);
  a = slot(o, vec2(.0375, .026)); vec3 dome = normalize(n + vec3(a.x, 0., a.y) * 16.);
  return mix(c, (studio(view(reflect(-vp, dome)), .5) * .5 + studio(view(dome), 1.) * .25) * metal * .62, 1. - cover(a / max(length(a), 1e-5), length(a) - .026));
}
float fres(float c, float f){ return f + (1. - f) * pow(1. - c, 5.); }
/* Under the glass: black steps going down, each with a smaller hole, and a domed element at the bottom. The ray is followed through all of them, so the depth is real. */
vec3 barrel(vec2 p, vec3 r, float kind){
  vec2 s = r.xy / max(r.z, .25); bool sq = kind == 1.; vec3 c = vec3(0);
  float zd = sq ? .62 : .46, rs = sq ? 3. : .95; vec3 o = vec3(p, 0) - vec3(0, 0, zd + rs), dir = normalize(vec3(s, 1.)); float b = dot(o, dir), h = b * b - dot(o, o) + rs * rs, soft = fwidth(h);
  if (h > 0.) {
    float t = -b - sqrt(h); vec3 n = normalize(o + dir * t), e = reflect(dir, n); float ca = max(-dot(dir, n), 0.), q = length(o.xy + dir.xy * t);
    vec3 coat = mix(vec3(.12, .34, 1.), vec3(.4, .2, .86), smoothstep(.55, 1.25, ca + q * .4)); // the purple and blue of a coated lens
    c = vec3(.004, .006, .014) + coat * optic(view(e), 0.) * (sq ? .14 : .24);
    vec3 in2 = normalize(vec3(-e.xy * 1.5, e.z)); c += vec3(.1, .55, .5) * optic(view(in2), .25) * .05; // a second element deeper inside throws the light back upside down
    if (!sq) c *= mix(.3, 1., smoothstep(.0, .42, q)) * min(h / soft, 1.); // the rim of the dome, smoothed
  }
  for (int i = 3; i >= 0; i--) {
    float f = float(i), z = f * .16, a = sq && i > 1 ? .54 - (f - 2.) * .07 : .92 - f * .1; vec2 q = p + s * z;
    float l = length(q), d = sq && i > 1 ? pow(pow(abs(q.x), 7.) + pow(abs(q.y), 7.), 1. / 7.) : l, w = fwidth(d) + .004;
    vec2 g = q / max(l, .01); vec3 up = view(vec3(-g, 0.)); // the bevel of the hole catches the light on the far side
    float edge = smoothstep(a + .035, a, d) * (.012 + .16 * max(up.y * .8 + up.x * .3, 0.));
    vec3 k = vec3(.0022, .0022, .003) + (i > 0 ? .0045 * smoothstep(.2, .8, .5 + .5 * sin(d * 120.)) * (1. - smoothstep(.02, .06, w)) : 0.) + edge * vec3(1., .97, 1.05);
    c = mix(c, k, smoothstep(a - w * .5, a + w * .5, d));
  }
  return c;
}
void main(){
  vec3 V = normalize(vec3(0, 0, D) - W), vp = transpose(Q) * V, n = normalize(N); int m = int(K.x + .5);
  vec3 c = vec3(0), hull = tint * .5 + .004, metal = mix(tint, vec3(.95, .84, .78), .17) * .95 + .016; px = fwidth(P); float bend = min(length(fwidth(n)) * .7, .6);
  if (m == ${METAL} || m == ${RING}) {
    float ca = max(dot(n, vp), 0.), ao = 1.; vec3 r = view(reflect(-vp, n));
    if (m == ${RING}) { ao = mix(.45, 1., smoothstep(0., .012, -E.z - ${T})); metal = mix(tint, vec3(.9, .8, .76), .14) * .8 + .012; }
    else if (K.y < .5) {
      if (E.x > .49) ao *= min(groove(${KEYS.map(([t, l]) => `${(t + l / 2).toFixed(4)}, ${(l / 2 - KEY).toFixed(4)}`).join("), groove(")})); }
    c = (studio(r, .12 + bend) * .78 + studio(r, .55) * .4) * mix(metal, vec3(1), fres(ca, 0.) * .7) * ao;
    if (m == ${METAL} && K.y < .5) {
      bool end = abs(n.y) > .7; float w = (end ? px.x : px.y) * .6 + 1e-5, b = 0.;
      if (end) c += metal * (studio(view(n), 1.2) * .35 + .035); // the flat ends are satin, the long sides are polished
      if (end) b = E.y < 0. ? ${lines("x", BREAKS.top)} : ${lines("x", BREAKS.bottom)};
      else if (abs(n.x) > .7) b = E.x < 0. ? ${lines("y", BREAKS.left)} : ${lines("y", BREAKS.right)};
      c = mix(c, metal * (studio(r, .8) * .22 + .012), b * .9); // matte plastic
      if (end) c = ends(c, n, vp, metal);
    }
  } else if (m == ${BACK}) {
    n = normalize(n + vec3(P.x * .1, P.y * .05, 0.)); float ca = max(dot(n, vp), 0.); vec3 r = view(reflect(-vp, n)), e = view(n);
    float ao = 1.;
    for (int i = 0; i < 6; i++) { vec2 q = P.xy - L[i].xy; ao *= 1. - .62 * exp(-max(length(q) - L[i].z, 0.) / (.25 * L[i].w + .001)); ao *= 1. - .5 * (1. - smoothstep(-.02, L[i].w * 1.5, length(q - vec2(.0, L[i].w * .85)) - L[i].z)); }
    c = hull * (studio(e, 1.2) * .6 + .1) + mix(hull, tint, .75) * (studio(r, .55) * .5 + lamp(r, vec3(.22, .3, 1.), vec2(.3, .34), .42) * 1.1); // satin glass: colour in the depth, a soft sheen above it
#ifndef FRONT_ONLY
    vec4 k = texture(logo, vec2(-P.x, P.y - at.x) / at.y + .5); c = mix(c, mix(vec3(.97, .91, .8), pow(k.rgb, vec3(2.2)), art) * (studio(e, 1.) * .35 + studio(r, .4) * .2 + .56 + .2 * art), k.a * step(n.z, 0.));
#endif
    c = c * ao + studio(r, .2) * fres(ca, .02) * mix(vec3(1), tint, .35) * mix(1., ao, .7);
  } else if (m == ${FRONT}) {
    n = normalize(n + vec3(P.xy * .05, 0.)); vec3 r = view(reflect(-vp, n)); c = vec3(.004) + studio(r, .05) * fres(max(dot(n, vp), 0.), .04);
    if (rim > 0.) { // a phone with a colour of its own: the metal comes round to the front and frames the glass
      vec2 q = abs(P.xy) - vec2(.5, ${(H / 2).toFixed(4)}) + ${R.toFixed(3)}, g = max(q, 0.); float l = length(g), d = ${R.toFixed(3)} - l - min(max(q.x, q.y), 0.), w = fwidth(d), t = clamp(d / rim, 0., 1.);
      vec2 e = l > 0. ? g / l : q.x > q.y ? vec2(1, 0) : vec2(0, 1); vec3 b = normalize(vec3(e * sign(P.xy) * (1. - t * 1.6) * .9, 1.)), k = view(reflect(-vp, b));
      c = mix(c, tint * (.8 + .22 * studio(b * vec3(1, -1, 1), .9)) + metal * studio(k, .3) * .32, 1. - smoothstep(rim - w, rim, d));
    }
#ifndef FRONT_ONLY
  } else if (m == ${LENS}) {
    float kind = floor(K.w / 10.), rad = K.w - kind * 10.; vec2 p = (P.xy - K.yz) / rad; float ca = max(dot(n, vp), 0.); vec3 r = view(reflect(-vp, n));
    if (kind < 2.) c = barrel(p, refract(-vp, n, .67), kind) * (1. - fres(ca, .04));
    else if (kind < 3.) { vec2 q = p + refract(-vp, n, .67).xy * .25; float d = length(q - vec2(0, -.3)), g = length(q - vec2(0, .32)); c = vec3(.0022) + vec3(.2, .012, .014) * (1. - smoothstep(.15, .2, d)) + vec3(.35, .05, .05) * (1. - smoothstep(.0, .13, d)) + vec3(.012, .012, .02) * (1. - smoothstep(.24, .28, g)); }
    else { float l = length(p), g = sin(l * 34.); vec3 k = mix(vec3(1., .72, .28), vec3(1., .95, .8), smoothstep(.75, .2, l)); c = k * (.8 + .12 * g) * (.72 + .4 * studio(view(normalize(n + vec3(p * g * .3, 0.))), .6)); }
    c += max(optic(r, .04) - .25, 0.) * fres(ca, .007) * vec3(.8, .86, 1.);
#endif
  } else c = vec3(.006);
  c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c)); // bright spots roll off instead of clipping
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
  O = vec4(c, 1.);
}`;

/* The shadow on the page behind: the outline of the turned phone, blurred. */
const SVERT = `#version 300 es
uniform vec4 C; uniform vec2 S; uniform vec4 B; uniform vec3 A; out vec2 p; const float X = 1.3; // the blur ends at 2.6 / 2
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; p = q * (B.zw + X * A.z); vec2 w = B.xy + mat2(A.x, A.y, -A.y, A.x) * p; gl_Position = vec4((w.x - C.x) / S.x, -(w.y - C.y) / S.y, .99, 1.); }`;
const SFRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 O; uniform vec4 B; uniform vec3 A;
void main(){ float r = min(A.z * .7, min(B.z, B.w)); vec2 q = abs(p) - B.zw + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r, t = clamp(.5 - d / (A.z * 2.6), 0., 1.), a = t * t * (3. - 2. * t) * .5 * min(1., B.z / A.z + .25);
  a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; O = vec4(vec3(.011, .0015, .005) * 6. * a, a); }`;

export const linear = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** Starts compiling: a browser may do it aside, so the result is asked for later. */
export const link = (gl, vs, fs) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
  gl.linkProgram(p);
  return p;
};
/** A linked program and its uniforms, looked up by name once. */
export const program = (gl, p) => {
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((o) => gl.getShaderInfoLog(o)).join("\n"));
  return { p, u: new Proxy({}, { get: (c, k) => Object.hasOwn(c, k) ? c[k] : (c[k] = gl.getUniformLocation(p, k)) }) };
};

/** One measurement per moving scene, even when several canvases draw the frame. */
export function frameBudget() {
  // Measure the next available frame, not the interval between pointer events.
  // Six samples tolerate a single hitch. Recover more slowly to avoid flicker.
  const scales = [1, .84, .7, .58, .48, .4, .33];
  let cadence = 0, uneven = false;
  let level = 0, samples = 0, elapsed = 0, fast = 0, last = 0, pending = 0;
  const reset = () => {
    cancelAnimationFrame(pending);
    cadence = 0; uneven = false;
    pending = level = samples = elapsed = fast = last = 0;
  };
  const sample = (time, floor) => {
    if (calm || document.hidden) { reset(); return 1; }
    if (time - last > 2500) reset();
    last = time;
    if (!pending) pending = requestAnimationFrame((end) => {
      pending = 0;
      const dt = end - time;
      if (dt < 4 || dt > 2500 || document.hidden) return;
      // A steady 30 Hz cap looks like overload. Try one cheaper tier and
      // restore full quality if the next six frames have the same cadence.
      if (dt < 31 || dt > 36) uneven = true;
      elapsed += Math.min(dt, 50);
      if (++samples < 6) return;
      const average = elapsed / samples;
      elapsed = samples = 0;
      if (uneven) cadence = 0;
      else if (cadence < 2) cadence++;
      uneven = false;
      if (cadence >= 2) { level = fast = 0; return; }
      fast = average < 18.5 ? fast + 1 : 0;
      if (average > 24 && level < scales.length - 1 && scales[level] > floor) level++;
      if (fast >= 8 && level > 0) { level--; fast = 0; }
    });
    return Math.max(floor, scales[level]);
  };
  return { sample, reset };
}

/** The phone and laptop keep their own buffers and restore sharpness as each stops. */
export function adaptiveViewport(cv, render, budget = frameBudget()) {
  cv.style.transformOrigin = "0 100%";
  let quality = 1, floor = 1, settle = 0;
  const reset = () => {
    budget.reset(); clearTimeout(settle); settle = 0; quality = 1;
  };
  const sharpen = () => { settle = 0; quality = 1; render(); };
  const adapt = (time) => {
    // Keep the learned moving resolution between short gestures, but always
    // render a sharp still when movement stops. No idle animation loop.
    quality = budget.sample(time, floor);
    clearTimeout(settle);
    if (quality < 1) settle = setTimeout(sharpen, 200);
  };
  return {
    reset,
    size(width, height, density) {
      const widthPx = Math.max(1, Math.round(width * density)), heightPx = Math.max(1, Math.round(height * density));
      if (cv.width !== widthPx || cv.height !== heightPx) reset();
      if (cv.width !== widthPx) cv.width = widthPx;
      if (cv.height !== heightPx) cv.height = heightPx;
      floor = Math.min(1, .65 * width / widthPx);
      cv.style.width = `${width}px`; cv.style.height = `${height}px`;
    },
    draw(gl, position, time) {
      // Only moving frames supply a timestamp. Texture uploads and the final
      // sharp still must not start another sampling or restoration cycle.
      if (time !== undefined) adapt(time);
      // Zoom from WebGL's bottom-left origin, keeping the projected corners in
      // CSS pixels and reusing the same depth and colour buffers at every tier.
      const vw = Math.max(1, Math.round(cv.width * quality)), vh = Math.max(1, Math.round(cv.height * quality));
      cv.style.transform = quality === 1 ? position : `${position} scale(${cv.width / vw},${cv.height / vh})`;
      gl.viewport(0, 0, vw, vh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      return [vw, vh];
    },
  };
}

/** Draws the phone around the screen. `pose({x, y, s, rx, ry, rz})` moves both, `size()` after a change of layout. A `lazy` phone keeps its CSS body until `wake()`, one with `after` until that promise is kept. `paint`: a colour of its own instead of the picked one. `mark`: a picture for the back instead of the drawn logo. */
export function phone(rig, { lazy = false, after = null, paint = null, mark = "", maxDpr = 3, maxPixels = 6.5e6, frontOnly = false, budget, signal }) {
  const st = rig.parentNode, ph = $(".ph", rig), cv = document.createElement("canvas"), G = {};
  let gl = null, w = 1, box = [1, 1], mid = [0, 0], st0 = [0, 0], D = 1700, now = null, color = linear(paint ?? COLORS[current()][1]), fade = null;
  const shape = () => (frontOnly ? (frontGeometry ??= mesh(true)) : (geometry ??= mesh(false)));
  const build = (gl, programs) => {
    G.body = program(gl, programs[0]); G.shade = program(gl, programs[1]); G.none = gl.createVertexArray(); G.vao = gl.createVertexArray();
    const m = shape();
    G.count = m.i.length; gl.bindVertexArray(G.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [4, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(G.body.p); gl.uniform4fv(G.body.u.L, LENSES.flatMap((l) => l.slice(0, 4)));
    if (frontOnly) return;
    // the logo of the app, printed on the back
    const c = document.createElement("canvas"); c.width = c.height = mark ? 1 : 512;
    if (mark) { // the picture comes a moment later, the back is plain until then
      const im = new Image(), t = G.body; im.src = mark;
      im.decode().then(() => { if (t !== G.body || gl.isContextLost()) return; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); render(); }).catch(() => {});
    } else {
      const g = c.getContext("2d"); g.scale(512 / 72, 512 / 72); g.lineCap = "round";
      for (const p of document.querySelectorAll("#logo path")) { const d = new Path2D(p.getAttribute("d")), line = p.getAttribute("stroke-width"); if (line) { g.lineWidth = line; g.stroke(d); } else g.fill(d); }
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.uniform2f(G.body.u.at, mark ? 0.1 : LOGO.y, mark ? 0.66 : LOGO.size); gl.uniform1f(G.body.u.art, mark ? 1 : 0);
  };
  const render = (time) => {
    if (!gl || !now || gl.isContextLost()) return;
    const { m, s, rx, ry, rz } = now, k = devicePixelRatio || 1, at = m.transformPoint(new DOMPoint(0, 0, (-T / 2) * w)), q = 1 - at.z / D;
    // the canvas travels with the phone in whole pixels, the rest goes into the projection
    const snap = (v) => Math.round(v * k) / k, left = snap(st0[0] + at.x / q - box[0] / 2), top = snap(st0[1] + at.y / q - box[1] / 2), c = [left + box[0] / 2 - st0[0], top + box[1] / 2 - st0[1]];
    const seen = top < st0[1] * 2 && top + box[1] > 0; cv.style.visibility = seen ? "" : "hidden"; if (!seen && G.warm) return; G.warm = true; // the first frame is drawn while the phone is still below the page: the graphics card gets ready in advance
    viewport.draw(gl, `translate(${left}px,${top}px)`, time);
    const u = G.body.u, M = m.scale(w, w, w).toFloat32Array(), f = 1 / (s * w), rot = [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => M[i] * f);
    gl.useProgram(G.body.p); gl.bindVertexArray(G.vao); gl.uniformMatrix4fv(u.M, false, M); gl.uniformMatrix3fv(u.Q, false, rot); gl.uniform4f(u.C, ...c, 0, 0); gl.uniform2f(u.S, box[0] / 2, box[1] / 2); gl.uniform1f(u.D, D); gl.uniform3fv(u.tint, color); gl.uniform1f(u.rim, paint ? 0.0165 : 0);
    gl.enable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
    // As on the laptop, depth testing skips the shadow behind opaque geometry.
    const a = (ry * Math.PI) / 180, z = (rz * Math.PI) / 180, wide = (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * T) / 2, e = (rx * Math.PI) / 180, tall = (H * Math.cos(e) + T * Math.abs(Math.sin(e))) / 2;
    gl.useProgram(G.shade.p); gl.bindVertexArray(G.none); gl.enable(gl.BLEND);
    gl.uniform4f(G.shade.u.C, ...c, 0, 0); gl.uniform2f(G.shade.u.S, box[0] / 2, box[1] / 2); gl.uniform4f(G.shade.u.B, at.x / q, at.y / q + 0.13 * w * s, wide * w * s * 0.95, (tall - 0.03) * w * s); gl.uniform3f(G.shade.u.A, Math.cos(z), Math.sin(z), 0.13 * w * s);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  };
  // The live HTML display keeps its native resolution while the 3D shell adapts.
  const viewport = adaptiveViewport(cv, render, budget);
  const sizeShell = () => {
    // Limit the full-size buffer on large, high-density tablets.
    const density = Math.min(clamp(devicePixelRatio || 1, lazy ? 1.5 : 2, maxDpr), Math.sqrt(maxPixels / (box[0] * box[1])));
    viewport.size(box[0], box[1], density);
  };
  /* A phone that is lit while the page moves: its shaders compile in the background and the CSS body stays until they are ready. */
  let opening = 0;
  const open = () => {
    clearTimeout(opening); opening = 0;
    const done = (c) => { gl = c; rig.classList.toggle("solid", Boolean(c)); if (c) { sizeShell(); render(); } }; // no WebGL: the plain back from phone.css
    const fail = (e) => { console.warn(e); done(null); };
    try {
      const c = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
      if (!c) { done(null); return; }
      const programs = [link(c, VERT, fragment(frontOnly)), link(c, SVERT, SFRAG)], later = (lazy || after) && c.getExtension("KHR_parallel_shader_compile");
      const finish = () => { opening = 0; try { build(c, programs); done(c); } catch (e) { fail(e); } };
      const poll = () => {
        if (signal?.aborted || c.isContextLost()) { opening = 0; return; }
        if (programs.every((p) => c.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) finish(); else opening = setTimeout(poll, 30);
      };
      if (later) opening = setTimeout(() => { shape(); opening = setTimeout(poll); }); // the mesh is a task of its own
      else finish();
    } catch (e) { fail(e); }
  };
  cv.className = "shell"; cv.setAttribute("aria-hidden", "true"); rig.after(cv);
  if (after) after.then(() => { if (!signal?.aborted) open(); });
  else if (!lazy) open();
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); rig.classList.remove("solid"); viewport.reset(); });
  cv.addEventListener("webglcontextrestored", open);
  if (!paint) onTint((i) => {
    fade = { from: color, to: linear(COLORS[i][1]), start: performance.now() };
  }, signal);
  return {
    wake() { if (!gl && !opening) open(); },
    size() {
      now = null; // measure() temporarily resets the CSS matrix, even if the pose stays the same
      w = rig.offsetWidth; st0 = [st.clientWidth / 2, st.clientHeight / 2]; mid = [rig.offsetLeft - st0[0], rig.offsetTop - st0[1]]; D = parseFloat(getComputedStyle(rig).perspective) || 1700;
      // Project one flat screen to avoid tile seams in Gecko. Keep its vanishing point at the WebGL stage centre.
      rig.style.perspectiveOrigin = `calc(50% - ${mid[0]}px) calc(50% - ${mid[1]}px)`;
      // The home previews roll at most 8 degrees, so their shadows need less room.
      const h = w * H; box = [Math.ceil(w * (frontOnly ? 1.7 : 1.95)), Math.ceil(h * 1.16 + w * 0.62)];
      if (gl) sizeShell();
      ph.style.setProperty("--w", `${w}px`);
    },
    pose(p, time) {
      // The HTML screen keeps playing while the 3D shell stands still.
      if (fade) {
        const t = calm ? 1 : clamp((time - fade.start) / 900);
        color = fade.from.map((v, j) => v + (fade.to[j] - v) * (1 - (1 - t) ** 3));
        if (t === 1) fade = null;
      } else if (now && p.x === now.x && p.y === now.y && p.s === now.s && p.rx === now.rx && p.ry === now.ry && p.rz === now.rz) {
        return false;
      }
      const t = (T / 2) * w, m = new DOMMatrix().translateSelf(p.x, p.y, -t).scaleSelf(p.s, p.s, p.s).rotateAxisAngleSelf(0, 0, 1, p.rz).rotateAxisAngleSelf(1, 0, 0, p.rx).rotateAxisAngleSelf(0, 1, 0, p.ry).translateSelf(0, 0, t);
      ph.style.transform = m.toString();
      // Reuse the display matrix in stage coordinates for the WebGL shell.
      m.m41 += mid[0]; m.m42 += mid[1]; now = { ...p, m };
      // Which side faces the eye is worked out here: browsers do not agree on backface-visibility and may show the screen through the back.
      const { m31, m32, m33, m41, m42, m43 } = now.m;
      ph.classList.toggle("turned", m31 * -m41 + m32 * -m42 + m33 * (D - m43) <= 0);
      render(time);
      return Boolean(fade);
    },
  };
}
