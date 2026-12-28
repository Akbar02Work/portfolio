// The town of the Lumingo page on a canvas (WebGL 2): paper-flat colour, ink outlines, hard shadows. What stands in it is built in town-build.js.
import { arrived, breathe, clamp } from "./core.js";
import { C, DOOR, GLASS, GOODS, GROW, INK, LAMP, LINE, ROOM, SEA, cross, dot, kit, norm, unit } from "./town-kit.js";
import { WORDS, lettering } from "./town-lesson.js";
import { PIER, TABLE, orbit, stir } from "./town-plan.js";
import { paper } from "./town-print.js";

const ink = unit(INK).map((v) => v.toFixed(3)).join(", ");

/* ---------- Matrices, column by column ---------- */
const mul = (a, b, out = new Float32Array(16)) => {
  for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) {
    out[c + r] = a[r] * b[c] + a[4 + r] * b[c + 1] + a[8 + r] * b[c + 2] + a[12 + r] * b[c + 3];
  }
  return out;
};
const look = (eye, at) => { const z = norm(eye.map((v, i) => v - at[i])), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]); };
/** `sx`, `sy` slide the picture inside the frame without turning the camera: the scene makes room for the text. */
const lens = (fov, aspect, sx, sy) => { const f = 1 / Math.tan((fov * Math.PI) / 360), n = 2, r = 420; return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (r + n) / (n - r), -1, 0, 0, (2 * r * n) / (n - r), 0]); };
const place = (x, y, z, s = 1, sy = s, turn = 0, tilt = 0) => { const c = Math.cos(turn), d = Math.sin(turn), a = Math.cos(tilt), b = Math.sin(tilt); return new Float32Array([c * a * s, b * s, -d * a * s, 0, -c * b * sy, a * sy, d * b * sy, 0, d * s, 0, c * s, 0, x, y, z, 1]); };
const SELF = place(0, 0, 0);
/** Whether a box can be seen through a matrix. */
const sees = (m, lo, hi, near) => {
  for (let r = 0; r < 3; r++) for (let s = 1; s >= -1; s -= 2) {
    if (r === 2 && s < 0 && near) continue;
    const a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r];
    if (a * (a > 0 ? hi[0] : lo[0]) + b * (b > 0 ? hi[1] : lo[1]) + c * (c > 0 ? hi[2] : lo[2]) + d < 0) return false;
  }
  return true;
};

/* ---------- Shaders ---------- */
const NEAR = 1 / 58; // metres to a pixel of the screen: below this the small things are shown
// `pen` is the width of an outline in metres: steady on the screen from afar, steady in the town from nearby
const MOVE = `uniform mat4 VP, M; uniform float px, dots, time;
vec3 blow(vec3 w, float k){ return k > 0. ? w + k * vec3(.05 * sin(time * 1.7 + w.x * 1.1 + w.y), .03 * sin(time * 2.3 + w.x * 1.7), .17 * sin(time * 2.1 + w.x * 1.6 - w.y * .7)) : w; }
float pen(float w){ return clamp(px * w * dots * 1.25, .04, .34); }`;
// in `sun` the blurred edge of a shadow is tightened again: hard, and without steps
const LIGHT = `uniform vec3 L, light, shade, haze, eye; uniform highp sampler2DShadow SM; uniform float night, grain;
float sun(vec3 s){ if (any(greaterThan(abs(s.xy - .5), vec2(.495)))) return 1.; vec2 t = vec2(grain * .75, grain * .25); float a = textureLod(SM, vec3(s.xy + t.xy, s.z), 0.) + textureLod(SM, vec3(s.xy + vec2(-t.y, t.x), s.z), 0.) + textureLod(SM, vec3(s.xy - t.xy, s.z), 0.) + textureLod(SM, vec3(s.xy + vec2(t.y, -t.x), s.z), 0.); return smoothstep(.1, .9, a * .25); }
const vec3 warm = vec3(1.08, .9, .62);
float lamps(float q){ return smoothstep(q * .7 + .12, q * .7 + .2, night) * step(.02, q); } // when the light behind a window goes on
vec3 shut(vec3 o, vec3 c){ return mix(o, c * shade * .55, smoothstep(.15, .6, night)); } // a shop that has closed for the night
vec3 air(vec3 c, vec3 w){ return mix(c, haze, .62 * smoothstep(38., 190., distance(eye, w))); }`;
const SOLID = [`#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 f; layout(location=3) in vec4 c;
uniform mat4 SP; ${MOVE} out vec3 N, W, S; flat out vec4 K; flat out float Q;
void main(){ int k = int(c.a * 255. + .5); vec4 w = M * vec4(p, 1.); bool own = k == ${GLASS} || k >= ${ROOM}; N = normalize(mat3(M) * n.xyz); S = (SP * vec4(w.xyz + N * .05, 1.)).xyz * .5 + .5; if (!own) w.xyz = blow(w.xyz, f.w); gl_Position = VP * w; K = c; Q = f.w; W = w.xyz; }`, `#version 300 es
precision highp float; in vec3 N, W, S; flat in vec4 K; flat in float Q; out vec4 O; uniform float time; uniform vec3 sea, disc; uniform vec4 orb; uniform vec2 view; ${LIGHT}
void main(){ int k = int(K.a * 255. + .5); vec3 n = normalize(N), c = K.rgb, room = c; if (k == ${DOOR}) c = vec3(${unit(C.glass).map((v) => v.toFixed(3))});
  float d = dot(n, L), e0 = fwidth(d), e1 = e0 < 1e-5 ? .04 : min(e0, .05), lit = smoothstep(.26 - e1, .26 + e1, d); if (lit > 0.) lit *= sun(S); // a curved shape turns away from the sun along a sharp line, a flat one all at once and slowly
  if (k == ${SEA}) { lit = .55 + .45 * lit; vec2 q = W.xz * vec2(.16, .5); float a = sin(q.x + sin(q.y * 1.7) * 1.4 + time * .35) + sin(q.y * 2.6 + time * .5) * .5, e = fwidth(a), foam = smoothstep(1.28 - e, 1.28 + e, a); c = mix(sea, vec3(1), foam * .4);
    if (orb.w > 0.) { float r = log2(max(2., distance(eye.xz, W.xz))) * 15., x = (gl_FragCoord.x / view.x * 2. - 1. - orb.x) * orb.z; for (int j = 0; j < 2; j++) { float u = r + float(j) * .5, i = floor(u), h = fract(sin(i * 12.9898 + float(j) * 4.7) * 43758.5453), v = x - (h - .5) * (j == 0 ? .06 : .2), w = (j == 0 ? .03 + .1 * fract(h * 57.) : .012 + .04 * fract(h * 91.)) * (.75 + .25 * sin(time * 1.4 + i * 2.1)), b = v * v / w / w + pow((fract(u) - .5) / .26, 2.), g = min(fwidth(b), .5); c = mix(c, disc, orb.w * (1. - smoothstep(1. - g, 1. + g, b))); } } }
  vec3 o = c * mix(shade, light, lit) * (.94 + .06 * n.y);
  if (k == ${GLASS} || k == ${DOOR}) { float phase = (W.x + W.y) * .42, blur = max(fwidth(phase) * .5, .001);
    float stripe = 1. - smoothstep(.19 - blur, .19 + blur, abs(fract(phase - .31) - .5));
    o = mix(o + .13 * stripe * (1. - night), k == ${DOOR} ? room * warm + .05 * stripe : vec3(1., .82, .36), lamps(Q)); }
  if (k == ${ROOM}) { o = mix(o, c * vec3(1., .97, .9), .5 * (1. - night)); o = Q < 0. ? shut(o, c) : mix(o, c * warm, lamps(Q)); }
  if (k == ${GOODS}) o = Q < 0. ? shut(o, c * 1.15) : mix(o, c * warm * (.88 + .12 * n.y), lamps(Q)); // a little shade keeps their shape
  if (k == ${LAMP}) o = mix(o, vec3(1., .92, .6), smoothstep(.08, .4, night));
  O = vec4(air(o, W), 1.); }`];
const EDGE = [`#version 300 es
layout(location=0) in vec3 p; layout(location=2) in vec4 f; ${MOVE} out vec3 W;
void main(){ vec4 w = M * vec4(p, 1.); w.xyz = blow(w.xyz, f.w); gl_Position = VP * w; w.xyz += normalize(mat3(M) * f.xyz + 1e-6) * length(f.xyz) * ${GROW.toFixed(1)} * pen(gl_Position.w); W = w.xyz; gl_Position = VP * w; }`, `#version 300 es
precision highp float; in vec3 W; out vec4 O; uniform vec3 haze, eye; uniform float night;
void main(){ O = vec4(mix(mix(vec3(${ink}), vec3(.055, .045, .1), night), haze, .62 * smoothstep(38., 190., distance(eye, W))), 1.); }`];
// A pen line that would be thinner than a pixel stays one pixel wide and turns pale instead: nothing flickers on the way.
const LINES = [`#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 f; layout(location=3) in vec4 c; ${MOVE} uniform float detailPx; out vec3 W; out float A; flat out vec3 K;
void main(){ vec4 w = M * vec4(p, 1.); w.xyz = blow(w.xyz, f.w); gl_Position = VP * w; float u = px * gl_Position.w, l = length(f.xyz), h = l * ${GROW.toFixed(1)} * pen(gl_Position.w), thin = min(1., h / (u * .6)); if (l > .004) w.xyz += normalize(mat3(M) * f.xyz) * max(h, u * .6); A = (l > .004 ? thin : 1.) * mix(1., 1. - smoothstep(${(NEAR * 0.7).toFixed(4)}, ${NEAR.toFixed(4)}, detailPx * gl_Position.w), n.w); K = c.rgb; W = w.xyz; gl_Position = VP * w; gl_Position.z -= 4e-5 * gl_Position.w; }`, `#version 300 es
precision highp float; in vec3 W; in float A; flat in vec3 K; out vec4 O; uniform vec3 haze, eye, shade, light; uniform float night;
void main(){ vec3 c = mix(K * mix(shade, light, .6), vec3(.055, .045, .1), night * .5); O = vec4(mix(c, haze, .62 * smoothstep(38., 190., distance(eye, W))), 1.) * A; }`];
/* Everything drawn on the sheet. `own`: a little light of its own, so that Lumi and the words can be read at night; less than 0: it is only there at night, -1 shines and -0.5 does not; 0.6: the glass of a shop, for nothing else; above 0.7: the far wall of a shop, 0.75: of one that closes for the night. */
const PRINT = [`#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec2 t; layout(location=3) in float b; uniform mat4 SP; uniform vec4 R; ${MOVE} out vec3 W, S; out vec2 T; flat out float B, D; uniform vec3 L;
void main(){ vec4 w = M * vec4(p, 1.); vec3 g = normalize(mat3(M) * n.xyz); S = (SP * vec4(w.xyz + g * .07, 1.)).xyz * .5 + .5; w.xyz = blow(w.xyz, b); gl_Position = VP * w; D = dot(g, L); W = w.xyz; T = R.xy + t * R.zw; B = n.w; }`, `#version 300 es
precision highp float; in vec3 W, S; in vec2 T; flat in float B, D; out vec4 O; uniform sampler2D A; uniform float own; ${LIGHT.replace("uniform vec3 L,", "uniform vec3")}
void main(){ vec4 c = texture(A, T, -.6); if (c.a < .01) discard; if (B < 0.) { O = c * smoothstep(.15, .6, night); if (B > -.9) O.rgb *= mix(shade, light, .7); return; }
  bool pane = abs(B - .6) < .02, dark = abs(B - .75) < .02, wall = B > .7; if (pane) c *= 1. - .8 * lamps(.06); // the sky leaves the shop window when the room behind it lights up
  float lit = smoothstep(.22, .3, D); if (lit > 0.) lit *= sun(S); vec3 o = c.rgb * mix(mix(shade, light, lit), vec3(1.), max(clamp(own + B * night, 0., 1.), wall ? .55 : 0.)); if (wall) o = dark ? shut(o, c.rgb) : mix(o, c.rgb * warm, lamps(.06)); O = vec4(air(o / c.a, W) * c.a, c.a); }`];
const CAST = [`#version 300 es
layout(location=0) in vec3 p; uniform mat4 VP, M; void main(){ gl_Position = VP * M * vec4(p, 1.); }`, `#version 300 es
precision mediump float; void main(){}`];
const CASTP = [`#version 300 es
layout(location=0) in vec3 p; layout(location=2) in vec2 t; uniform mat4 VP, M; uniform vec4 R; out vec2 T; void main(){ gl_Position = VP * M * vec4(p, 1.); T = R.xy + t * R.zw; }`, `#version 300 es
precision mediump float; in vec2 T; uniform sampler2D A; void main(){ if (texture(A, T).a < .5) discard; }`];
const SKY = [`#version 300 es
out vec2 q; uniform vec2 fit; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(q, .99999, 1.); q.y = (q.y - fit.y) / fit.x; }`, `#version 300 es
precision highp float; in vec2 q; out vec4 O; uniform vec3 top, haze, disc; uniform vec4 orb; uniform float aspect, night, dot1, big;
void main(){ vec3 c = mix(haze, top, smoothstep(-.15, .95, q.y)); vec2 g = vec2(q.x * aspect, q.y) * 15., i = floor(g); float h = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5), r = length(fract(g) - .5 - (vec2(h, fract(h * 57.)) - .5) * .6), e = fwidth(g.y);
  c = mix(c, vec3(1., .95, .8), night * step(.8, h) * (1. - smoothstep(.05, .05 + e, r))); vec2 o = vec2((q.x - orb.x) * aspect, q.y - orb.y); float d = length(o), f = fwidth(d);
  c = mix(c, vec3(${ink}), (1. - smoothstep(big + dot1, big + dot1 + f, d)) * (1. - night)); vec3 m = disc; o /= big; for (int j = 0; j < 4; j++) { vec3 k = j == 0 ? vec3(-.32, .3, .2) : j == 1 ? vec3(.34, .06, .14) : j == 2 ? vec3(-.1, -.42, .17) : vec3(.3, .55, .1); m = mix(m, disc * .88, night * (1. - smoothstep(k.z - f / big, k.z, distance(o, k.xy)))); }
  c = mix(c, m, 1. - smoothstep(big - f, big, d)); O = vec4(c, 1.); }`];

/* ---------- The giant letters: their edge is read off the drawing and pulled back into a body ---------- */
const DEPTH = [1.5, 2.07];
/** Closed outlines of everything in a drawing that is at least half covered, as points between the pixels. */
const outlines = (data, w, h) => {
  // Marching squares. Each crossing has one outgoing edge, with the ink on its right.
  // Two slots per pixel encode its horizontal and vertical crossings.
  const next = new Map(), stride = (w + 2) * 2;
  // Corners clockwise from top left weigh 1, 2, 4 and 8. Pair the crossed edges in traversal order.
  const T = 0, R = 3, B = stride, L = 1;
  const edges = [null, [T, L], [R, T], [R, L], [B, R], [T, R, B, L], [B, T], [B, L],
    [L, B], [T, B], [L, T, R, B], [R, B], [L, R], [T, R], [L, T], null];
  const alpha = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3];
  for (let y = -1; y < h; y++) {
    let left = 0;
    for (let x = 0, pixel = y * w * 4 + 3; x <= w; x++, pixel += 4) {
      const above = y >= 0 && x < w && data[pixel] >= 128;
      const below = y + 1 < h && x < w && data[pixel + 4 * w] >= 128;
      const path = edges[left | (above ? 2 : 0) | (below ? 4 : 0)];
      left = (above ? 1 : 0) | (below ? 8 : 0);
      if (!path) continue;
      const cell = (y + 1) * stride + x * 2;
      next.set(cell + path[0], cell + path[1]);
      if (path.length === 4) next.set(cell + path[2], cell + path[3]);
    }
  }
  const loops = [];
  for (const start of next.keys()) {
    const loop = [];
    let i = start;
    do {
      const x = ((i % stride) >> 1) - 1, y = Math.floor(i / stride) - 1, vertical = i & 1;
      const p = alpha(x, y), q = vertical ? alpha(x, y + 1) : alpha(x + 1, y);
      const k = (128 - p) / (q - p);
      loop.push(vertical ? [x, y + k] : [x + k, y]);
      const to = next.get(i);
      next.delete(i); i = to;
    } while (i !== start);
    if (loop.length > 12) loops.push(loop);
  }
  return loops;
};
/** Fewer points, the same line: drops those that lie closer to it than `e`. */
const plain = (p, e) => { const keep = new Uint8Array(p.length), go = (a, b) => { const [x, y] = p[a], [u, v] = p[b % p.length], l = Math.hypot(u - x, v - y) || 1; let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - x) * (v - y) - (p[i][1] - y) * (u - x)) / l; if (d > m) { m = d; k = i; } } if (m > e) { go(a, k); keep[k] = 1; go(k, b); } }, h = p.length >> 1; keep[0] = keep[h] = 1; go(0, h); go(h, p.length); return p.filter((_, i) => keep[i]); };

/** The town is built beside the page, in a worker; where that cannot be had, here. */
const built = async (signal) => {
  let worker;
  try {
    worker = new Worker(new URL("./town-work.js", import.meta.url), { type: "module" });
    return await new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      worker.onmessage = (e) => { signal.removeEventListener("abort", abort); resolve(e.data); };
      worker.onerror = (e) => { signal.removeEventListener("abort", abort); e.preventDefault(); reject(e); };
    });
  } catch {
    signal.throwIfAborted();
    const { build } = await import("./town-build.js");
    signal.throwIfAborted();
    return build();
  } finally {
    worker?.terminate();
  }
};

const poses = (names) => names.map((n) => {
  const m = new Image();
  m.fetchPriority = "high";
  m.src = `img/lumi-${n}.webp`;
  return { n, m };
});

function artwork(world, pets, scale) {
  const signs = new Map();
  for (const { text, ink } of world.signs) {
    const key = text + ink;
    signs.set(key, [key, lettering(text), ink]);
  }
  return paper([...signs.values()], WORDS, pets, scale, lettering);
}

/** Sea, steam and the cat keep moving even when the camera is fixed. Only a new
 * view can change which buildings are visible or need the detailed mesh. */
function streetView(bodies) {
  const buildings = bodies.flatMap((b) => b.still);
  for (const p of buildings) p.bounds = [...p.lo.map((v) => v - 0.4), ...p.hi.map((v) => v + 0.4)];
  const planes = Array.from({ length: 6 }, () => ({}));
  let last;
  const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  return (cam, width, height, dots, detailDots, [k, d]) => {
    const { eye, at, fov, shift } = cam;
    if (last && width === last.width && height === last.height && k === last.k && d === last.d && dots === last.dots && detailDots === last.detailDots &&
        fov === last.cam.fov && same(eye, last.cam.eye) && same(at, last.cam.at) &&
        shift[0] === last.cam.shift[0] && shift[1] === last.cam.shift[1]) return last;
    const [ex, ey, ez] = eye, px = 2 * Math.tan(fov * Math.PI / 360) / height / dots, detailPx = px * dots / detailDots;
    const matrix = mul(new Float32Array([1, 0, 0, 0, 0, k, 0, 0, 0, 0, 1, 0, 0, d, 0, 1]), mul(lens(fov, width / height, shift[0], shift[1]), look(eye, at)));
    const reach = clamp(Math.hypot(ex - at[0], ey - at[1], ez - at[2]) * 0.86, 15, 56);
    const near2 = (NEAR / detailPx) ** 2;
    // Each clipping plane tests the farthest corner. Choose its three bounds once for all buildings.
    for (let i = 0; i < 6; i++) {
      const row = i >> 1, sign = i % 2 ? -1 : 1, plane = planes[i];
      plane.a = matrix[3] + sign * matrix[row];
      plane.b = matrix[7] + sign * matrix[row + 4];
      plane.c = matrix[11] + sign * matrix[row + 8];
      plane.d = matrix[15] + sign * matrix[row + 12];
      plane.i = plane.a > 0 ? 3 : 0;
      plane.j = plane.b > 0 ? 4 : 1;
      plane.k = plane.c > 0 ? 5 : 2;
    }
    for (const p of buildings) {
      const box = p.bounds;
      p.seen = true;
      for (let i = 0; i < 6; i++) {
        const f = planes[i];
        if (f.a * box[f.i] + f.b * box[f.j] + f.c * box[f.k] + f.d < 0) { p.seen = false; break; }
      }
      if (!p.seen) continue;
      const x = Math.max(p.lo[0] - ex, 0, ex - p.hi[0]);
      const y = Math.max(p.lo[1] - ey, 0, ey - p.hi[1]);
      const z = Math.max(p.lo[2] - ez, 0, ez - p.hi[2]);
      // At the cutover a rounded quotient can flip a strict comparison. Keep the original tie-break.
      const d2 = x * x + y * y + z * z;
      p.close = Math.abs(d2 - near2) < 1e-12 * near2 ? detailPx * Math.hypot(x, y, z) < NEAR : d2 < near2;
    }
    last = { cam, width, height, k, d, dots, detailDots, matrix, px, detailPx, reach };
    return last;
  };
}

/** The expanded corners are fixed in the world. Project them once per view that sees a pointer. */
function signPicker(signs, project) {
  const boxes = signs.map((sign) => {
    const { c, u, v, w, h } = sign;
    const corner = (side) => c.map((x, i) => x + u[i] * side * (w / 2 + 0.3) - v[i] * side * (h / 2 + 0.2));
    return { sign, start: corner(-1), end: corner(1) };
  });
  const visible = [];
  let previous, width, height;
  return (x, y, matrix, w, h) => {
    if (previous !== matrix || width !== w || height !== h) {
      previous = matrix; width = w; height = h;
      visible.length = 0;
      for (const box of boxes) {
        const [left, a, depth] = project(box.start);
        if (depth <= 1 || depth >= 60) continue;
        const [right, b] = project(box.end);
        box.left = left; box.right = right; box.top = Math.min(a, b); box.bottom = Math.max(a, b);
        visible.push(box);
      }
    }
    for (const box of visible) if (x > box.left && x < box.right && y > box.top && y < box.bottom) return box.sign;
  };
}

/** Opens the town on a canvas. Resolves to null without WebGL 2, and where the processor would have to draw instead of a graphics card. */
export async function town(cv, signal, redraw) {
  await arrived;
  const pause = async () => { await breathe(); signal.throwIfAborted(); };
  signal.throwIfAborted();
  const gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // Static fallback has no use for a mesh, font atlas or sprites.
  const [main] = poses(["main"]);
  const decode = ({ m }) => m.decode().catch(() => null);
  const coming = Promise.all([built(signal), document.fonts.load("900 100px Unbounded, sans-serif", "AaЯя").catch(() => null), decode(main)]);
  coming.catch(() => { /* told below */ });
  const name = String(gl.getParameter(gl.RENDERER)), more = name.includes("WebGL") && gl.getExtension("WEBGL_debug_renderer_info"), weak = /intel|swiftshader|llvmpipe|basic render|mali-[4t]|mali-g[35]|adreno\D*[3-6][01]\d/i.test(more ? gl.getParameter(more.UNMASKED_RENDERER_WEBGL) : name);
  const small = Math.min(innerWidth, innerHeight) < 600;
  // the graphics card prepares the shaders while the town is being built
  const make = ([vs, fs]) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return { p, u: new Proxy({}, { get: (c, k) => Object.hasOwn(c, k) ? c[k] : (c[k] = gl.getUniformLocation(p, k)) }) }; };
  const P = { solid: make(SOLID), edge: make(EDGE), line: make(LINES), print: make(PRINT), cast: make(CAST), castp: make(CASTP), sky: make(SKY) };
  const [world] = await coming;
  await pause();
  if (gl.isContextLost()) return null;
  const top = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  // Reserve the same atlas cells as before. Only the main expression is visible at the start.
  const later = ["wink", "cool", "support"];
  const pets = [main, ...later.map((n) => ({ n, m: main.m }))];
  if (!main.m.naturalWidth) {
    // The atlas can stand in any available pose for a missing one.
    pets.splice(1, later.length, ...poses(later));
    later.length = 0;
    await Promise.all(pets.slice(1).map(decode));
    signal.throwIfAborted();
  }
  const { cv: art, cells, read } = artwork(world, pets, small || top < 4096 ? 0.5 : 1);
  await pause();
  // LINK_STATUS can stall the main thread while the driver is compiling.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) {
    const programs = Object.values(P);
    while (programs.some(({ p }) => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      if (gl.isContextLost()) return null;
      await new Promise((resolve) => setTimeout(resolve, 16));
      signal.throwIfAborted();
    }
  }
  for (const { p } of Object.values(P)) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map((o) => gl.getShaderInfoLog(o)).join("\n"));

  /* ---------- Bodies ---------- */
  const attr = (i, n, type, at, whole = false) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, !whole, 24, at); };
  const load = ({ v, i, parts }) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW); attr(0, 3, gl.FLOAT, 0, true); attr(1, 4, gl.BYTE, 12); attr(2, 4, gl.BYTE, 16); attr(3, 4, gl.UNSIGNED_BYTE, 20); return { vao, still: parts.filter((p) => p.name[0] !== "@"), loose: new Map(parts.filter((p) => p.name[0] === "@").map((p) => [p.name.slice(1), p])) }; };
  const letters = kit();
  for (const w of WORDS) {
    await pause();
    const { data, width: pw, height: ph } = read(w.id), h = w.w / cells.get(w.id).ratio, k = w.w / pw, X = (u) => w.x - w.w / 2 + (u + 0.5) * k, Y = (u) => 0.14 + h - (u + 0.5) * k; w.top = 0.14 + h; w.mid = 0.14 + h / 2;
    const loops = outlines(data, pw, ph).map((l) => plain(l, 0.3).map(([a, b]) => [X(a), Y(b)]));
    letters.chunk(w.id, () => { for (const l of loops) {
      const n = l.length, N = l.map(([a, b], i) => { const [e, f] = l[(i + 1) % n], d = Math.hypot(e - a, f - b) || 1; return [(b - f) / d, (e - a) / d]; }), G = N.map((q, i) => { const e = N[(i + n - 1) % n], d = Math.max(0.6, 1 + e[0] * q[0] + e[1] * q[1]); return [(e[0] + q[0]) / d, (e[1] + q[1]) / d]; });
      const near = (i, j) => { const [a, b] = N[i], [e, f] = N[j]; if (a * e + b * f < 0.8) return N[i]; const d = Math.hypot(a + e, b + f); return [(a + e) / d, (b + f) / d]; }, [z0, z1] = DEPTH, put = (i, z, q, s) => letters.put(l[i][0], l[i][1], z, q[0], q[1], 0, G[i][0], G[i][1], s, w.side, 0);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = near(i, (i + n - 1) % n), b = near(i, j); letters.four(put(i, z0, a, -1), put(j, z0, b, -1), put(j, z1, b, 0), put(i, z1, a, 0)); }
      const e = l.map((q, i) => [0, 1].map((s) => letters.put(q[0], q[1], z0, 0, 0, 1, G[i][0] * s, G[i][1] * s, 0, INK, LINE))); e.forEach(([a, b], i) => letters.band(a, e[(i + 1) % n][0], e[(i + 1) % n][1], b));
    } });
  }
  await pause();
  const bodies = [load(world), load(letters.done())];
  world.v = world.i = null; // the graphics card has them now

  /* ---------- Drawings: signs and posters, then the faces of the words, then a square for Lumi ---------- */
  const Q = [], quad = ({ c, u, v, n, w, h }, cell, own = 0, wind = 0) => { const at = (a, b) => [0, 1, 2].map((i) => c[i] + u[i] * a * w + v[i] * b * h); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) Q.push([at(a, b), n, own, cell.u + (a + 0.5) * cell.w, cell.v + (0.5 - b) * cell.h, Array.isArray(wind) ? wind[a < 0 ? 0 : 1] : wind]); };
  const Z = { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, signs = world.signs, count = {};
  for (const s of world.prints) if (s.own >= 0) quad(s, cells.get(s.name), s.own);
  for (const s of signs) {
    const c = cells.get(s.text + s.ink); s.w = Math.min(s.w, s.tall * c.ratio); s.h = s.w / c.ratio; if (!s.cloth) { quad(s, c, 0.5); continue; }
    const n = 10, a = 0.5 - s.w / s.cloth.w / 2; for (let i = 0; i < n; i++) { const at = (k) => Math.min(1, (a + (k * s.w) / s.cloth.w) * 1.7), q = (i + 0.5) / n; quad({ ...s, c: s.c.map((v, j) => v + s.u[j] * (q - 0.5) * s.w), w: s.w / n }, { ...c, u: c.u + (c.w * i) / n, w: c.w / n }, 0.5, [at(i / n), at((i + 1) / n)]); } // letters on a flag bend with it
  }
  count.sign = Q.length; for (const w of WORDS) quad({ ...Z, c: [w.x, w.mid, DEPTH[1]], w: w.w, h: w.w / cells.get(w.id).ratio }, cells.get(w.id), 0.5);
  count.word = Q.length; quad({ ...Z, c: [0, 0.5, 0], w: 1, h: 1 }, { u: 0, v: 0, w: 1, h: 1 });
  count.cat = Q.length; for (const s of world.prints) if (s.own < 0) quad(s, cells.get(s.name), s.own);
  count.all = Q.length;
  await pause();
  const flat = gl.createVertexArray(), none = gl.createVertexArray(), qb = new ArrayBuffer(Q.length * 24), qf = new Float32Array(qb), qi = new Int8Array(qb), qs = new Uint16Array(qb);
  Q.forEach(([p, n, own, u, v, wind], i) => { qf.set(p, i * 6); n.forEach((e, j) => (qi[i * 24 + 12 + j] = Math.round(e * 127))); qi[i * 24 + 15] = Math.round(own * 127); qs[i * 12 + 8] = Math.round(u * 65535); qs[i * 12 + 9] = Math.round(v * 65535); qi[i * 24 + 20] = Math.round(wind * 127); });
  gl.bindVertexArray(flat); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, qb, gl.STATIC_DRAW); attr(0, 3, gl.FLOAT, 0, true); attr(1, 4, gl.BYTE, 12); attr(2, 2, gl.UNSIGNED_SHORT, 16); attr(3, 1, gl.BYTE, 20);
  const atlas = gl.createTexture(), aw = art.width, ah = art.height;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art); gl.generateMipmap(gl.TEXTURE_2D); art.width = art.height = 1;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, small ? 2 : 4);

  // Patch one atlas cell without blocking the first frame.
  const patchCell = (name, m) => {
    m.decode().then(() => {
      if (signal.aborted || gl.isContextLost()) return;
      const cell = cells.get(name), patch = document.createElement("canvas");
      patch.width = cell.w * aw; patch.height = cell.h * ah;
      patch.getContext("2d").drawImage(m, 0, 0, patch.width, patch.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, Math.round(cell.u * aw), Math.round(cell.v * ah), gl.RGBA, gl.UNSIGNED_BYTE, patch);
      gl.generateMipmap(gl.TEXTURE_2D);
      cast = "";
      redraw?.();
    }).catch(() => { /* The original drawing stays visible on failure. */ });
  };

  const preparePose = (name) => {
    const i = later.indexOf(name);
    if (i < 0) return;
    later.splice(i, 1);
    const [{ m }] = poses([name]);
    patchCell(name, m);
  };
  const films = new Map(world.prints.filter((s) => s.name.startsWith("poster")).map((s) => [s.name, s]));

  /* ---------- Shadows ---------- */
  const fb = gl.createFramebuffer(); let D = 0, depth = null;
  const dark = (d) => { D = d; if (depth) gl.deleteTexture(depth); depth = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, D, D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const FULL = small || top < 4096 ? 2048 : 4096; dark(weak ? 2048 : FULL);

  /* On an iPhone the canvas goes on above and below the scene, under the clock and the toolbar. W and H stay the frame the camera is set for, `tall` is the whole canvas, `fit` puts the frame into it: scale and slide, in clip space. */
  let W = 1, H = 1, tall = 1, above = 0, fit = [1, 0], dots = 2, detailDots = 2, VP = SELF, cast = "", SUN = null, reused = false;
  /* The picture is as fine as the machine can draw in time: one that cannot keep up gets a smaller picture, not a slow one. A screen that never shows more than 30 frames a second (a phone that saves its battery) is not a slow machine: there a smaller picture changes nothing, so the full one comes back. */
  // One that is still late then gets fewer dots than the page has (`rough`), and if that does not help either, it is `tired`: the page shows its pictures instead.
  const initial = weak ? 0.75 : 1;
  // Keep lettering sharp during a moderate slowdown. Reserve the lowest
  // resolutions for sustained frame times above 42 ms (under 24 fps).
  const SLOW = 42;
  let rough = false, tired = false, slowIdle = 0, scale = initial, pace = 16, run = 0, was = 0, tried = null, rises = 2, steady = false, lazy = false;
  let slowRun = 0, resting = true, lastPan = -Infinity;
  const size = () => {
    const quality = resting ? Math.max(initial, scale) : scale;
    W = cv.clientWidth; tall = cv.clientHeight; above = -cv.offsetTop; H = above ? cv.offsetParent.clientHeight : tall;
    fit = above ? [H / tall, 1 - (2 * above + H) / tall] : [1, 0];
    const area = Math.max(1, W * tall), floor = Math.min(1, Math.sqrt(1.5e6 / area));
    // Keep detail selection stable when the frame budget changes mid-pan.
    const density = Math.min(Math.max(devicePixelRatio || 1, 1.25), 2, Math.sqrt(6.5e6 / area));
    detailDots = Math.max(floor, density * initial);
    dots = rough && !resting ? Math.max(0.55, density * quality * 0.65) : Math.max(floor, density * quality);
    const width = Math.round(W * dots), height = Math.round(tall * dots);
    if (cv.width !== width) cv.width = width;
    if (cv.height !== height) cv.height = height;
  };
  const resize = (s, d) => {
    scale = s; run = 0; pace = 16;
    if (d !== D) { dark(d); cast = ""; }
    size();
  };
  const judge = (pan, now) => {
    const d = was ? now - was : 0;
    was = now;
    // A single pause says little about motion. Repeated idle frames above
    // 400 ms still count, or the slowest renderers never stop drawing.
    if (!pan || d > 400) slowRun = 0;
    if (!pan) {
      run = 0; pace = 16;
      if (d > 70 && ++slowIdle >= 6) lazy = true;
      if (d <= 70) slowIdle = 0;
      return;
    }
    slowIdle = 0;
    if (d > 400) { run = 0; pace = 16; return; }
    pace += (Math.min(d, 120) - pace) * 0.1;
    run++;
    // A 30 Hz cap can hide a later slowdown. Ignore isolated stalls, but
    // reopen the quality trial after a sustained drop below the cap.
    if (steady) {
      slowRun = d > SLOW && pace > SLOW ? slowRun + 1 : 0;
      if (slowRun < 6) return;
      steady = false; tried = null; slowRun = 0;
    }
    if (run < (pace > 45 ? 8 : 20)) return;
    if (pace > 24) {
      const floor = pace > SLOW ? 0.5 : 0.75;
      if (tried && pace > tried.pace * 0.9 && tried.pace < 37 && pace < 37) {
        steady = true; resize(tried.scale, tried.D);
      } else if (scale > floor) {
        tried ??= { pace, scale, D };
        const factor = clamp(Math.sqrt(15 / pace), 0.5, 0.75);
        resize(Math.max(floor, scale * factor), pace > 45 ? 1024 : 2048);
      } else if (!rough && pace > SLOW) {
        rough = true; resize(scale, 1024);
      } else {
        lazy = pace > 45;
        tired = pace > 70;
      }
    } else if (pace < 17.6 && run > 120) {
      lazy = false;
      if (scale < 1 && rises && run > 240) {
        rises--; tried = null;
        const next = Math.min(1, scale * 1.25);
        rough = false;
        resize(next, next === 1 ? FULL : 2048);
      }
    }
  };
  // Birds never stand still: they fly only where there is power to spare, and leave for good at the first sign of strain.
  let birds = !weak && innerWidth > 1000 && (navigator.hardwareConcurrency ?? 0) >= 8 && matchMedia("(hover:hover) and (pointer:fine)").matches;
  const scratch = new Float32Array(16);
  // One ordered list per material and VAO. The shadow map has its own projection.
  const multi = gl.getExtension("WEBGL_multi_draw");
  const batch = (parts, kind, shadow = false) => {
    const levels = shadow ? 1 : 3;
    const offsets = new Int32Array(parts.length * levels), counts = new Int32Array(offsets.length);
    let matrix, n;
    return (view) => {
      if (view !== matrix) {
        matrix = view; n = 0;
        for (let l = 0; l < levels; l++) for (const p of parts) {
          const [start, count] = p[kind][l];
          if (!count) continue;
          if (shadow ? !sees(view, p.lo, p.hi, true) : !p.seen || (l && p.close !== (l === 1))) continue;
          if (n && offsets[n - 1] + counts[n - 1] * 4 === start * 4) counts[n - 1] += count;
          else { offsets[n] = start * 4; counts[n++] = count; }
        }
      }
      if (multi && n > 1) multi.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, offsets, 0, n);
      else for (let i = 0; i < n; i++) gl.drawElements(gl.TRIANGLES, counts[i], gl.UNSIGNED_INT, offsets[i]);
    };
  };
  for (const b of bodies) {
    b.shadow = batch(b.still, "solid", true);
    b.draw = Object.fromEntries(["solid", "quiet", "edge", "line"].map((kind) => [kind, batch(b.still, kind)]));
  }

  const camera = streetView(bodies);
  /** Where a point of the town is on the screen, in CSS pixels. */
  const project = ([x, y, z]) => {
    const depth = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
    const u = VP[0] * x + VP[4] * y + VP[8] * z + VP[12];
    const v = VP[1] * x + VP[5] * y + VP[9] * z + VP[13];
    return [(u / depth / 2 + 0.5) * W, (0.5 - v / depth / 2) * tall - above, depth];
  };
  const pick = signPicker(signs, project);

  return {
    size,
    get reduced() { return scale < 1; },
    preparePose,
    showFilm: patchCell,
    filmFrame(name) {
      const film = films.get(name);
      const corner = (k) => this.project(film.c.map((v, i) => v + k * (film.u[i] * film.w - film.v[i] * film.h)));
      const [x, y, depth] = corner(-0.5), [right, bottom] = corner(0.5);
      if (depth > 1 && x < W && right > 0 && y < H && bottom > 0) return [x, y, right - x, bottom - y];
    },
    /** Too slow for a picture that never stops: it should only be drawn again when something happens. */
    get lazy() { return lazy; },
    /** Too slow even for the smallest picture while the page moves. */
    get tired() { return tired; },
    project,
    /** The place over a sign, for its translation. */
    tip(s) { return this.project(s.c.map((v, i) => v + s.v[i] * (s.h / 2 + 0.25))); },
    /** The sign under the pointer. */
    sign(x, y) { return pick(x, y, VP, W, H); },
    /** `cam`: eye, at, fov, shift; `day` 0..1; `cat`: x, y, z, size, squash, tilt, pose; `planks`: 0..1 each; `cup`: 0..1; `going`: consecutive animation frame; `pan`: the walk is advancing. */
    draw({ cam, day, lighting, cat, planks, cup, time, going = false, pan = false, rest = false }) {
      if (gl.isContextLost()) return;
      const now = performance.now();
      if (!rest) judge(pan, now);
      // Keep the cheaper backing buffer across short gaps in a swipe. The
      // sea keeps animating at rest, so it must not keep the town blurry.
      if (pan) lastPan = now;
      const settled = rest || now - lastPan >= 150;
      if (settled !== resting) {
        resting = settled;
        if (scale < initial || rough) size();
      }
      const o = lighting, [ex, , ez] = cam.eye, aspect = W / H;
      const view = camera(cam, W, H, dots, detailDots, fit);
      const { px, detailPx, reach } = view;
      VP = view.matrix;
      const c = [cam.at[0], 0, 0]; let SP = mul(new Float32Array([1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -1 / 90, 0, 0, 0, -1, 1]), look([c[0] + o.L[0] * 90, o.L[1] * 90, o.L[2] * 90], c));

      // Align both light-space axes to shadow texels after rotation.
      for (const i of [12, 13]) SP[i] = Math.round(SP[i] * D / 2) * 2 / D;

      // Test moving objects once for all colour passes. Offscreen objects can still cast shadows.
      const { loose } = bodies[0], moving = [], move = (n, m, shade = true) => {
        const p = loose.get(n);
        if (!p) return;
        const visible = sees(mul(VP, m, scratch), p.lo, p.hi);
        if (visible || shade) moving.push({ p, mat: m, shade, visible });
      };
      planks.forEach((k, i) => { if (k > 0.01) move(`plank${i}`, place(PIER + 0.5 + i, (1 - k) * 3.2, 0, 1, 1, 0, (1 - k) * 0.6)); });
      if (cup > 0.01) { move("cup", place(TABLE[0], TABLE[1] + Math.max(0, 1 - cup) * 5, TABLE[2], 1.35 * Math.min(1, cup * 3))); if (cup >= 1) for (let i = 0; i < 3; i++) { const u = (time * 0.28 + i / 3) % 1; move("puff", place(TABLE[0] + Math.sin(u * 7 + i * 2) * 0.14, TABLE[1] + 0.8 + u * 1.5, TABLE[2], 0.2 * Math.sin(u * Math.PI) + 0.001), false); } }
      if (scale < 1 || lazy) birds = false;
      stir({ move, place, time, day, birds: birds && !rest });

      /** Draws the kinds of shapes asked for, only from the parts that a matrix can see. */
      const solids = (u, kinds, m, shadow) => {
        for (const b of bodies) {
          gl.bindVertexArray(b.vao); gl.uniformMatrix4fv(u.M, false, SELF);
          if (shadow) b.shadow(m);
          else for (const kind of kinds) b.draw[kind](m);
        }
        gl.bindVertexArray(bodies[0].vao);
        for (const { p, mat, shade, visible } of moving) {
          if (shadow ? !shade || !sees(mul(m, mat, scratch), p.lo, p.hi, true) : !visible) continue;
          gl.uniformMatrix4fv(u.M, false, mat);
          for (const kind of kinds) for (let l = 0; l < (shadow ? 1 : 2); l++) {
            const [start, count] = p[kind][l];
            if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4);
          }
        }
      };
      const pc = cells.get(cat.pose), turn = Math.atan2(ex - cat.x, ez - cat.z) * 0.7, me = place(cat.x, cat.y - cat.size * 0.1, cat.z, cat.size * (2 - cat.squash), cat.size * cat.squash, turn, cat.tilt), R = [pc.u, pc.v, pc.w, pc.h];
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);

      /* the shadows are drawn again only when the sun, the camera or something that casts one has moved */
      // Breathing only changes the sprite silhouette slightly. Reuse ambient shadows for half a second at rest. Changes to the camera and actors still invalidate them.
      const key = [day, reach, c[0], cat.x, cat.y, cat.z, cat.pose, cat.tilt, turn, cup, ...planks, Math.floor(time * (going ? 4 : 2))].join();
      let u;
      // Try cheaper shadows before cutting the resolution. A stable frame
      // cap alone is no reason to reduce quality.
      const strained = scale < 1 || (!steady && run >= 6 && pace > 24);
      // Keep the old projection for one frame only, never across a scene jump.
      reused = pan && strained && !reused && key !== cast && !!cast &&
        Math.abs(SUN.day - day) < 0.01 && Math.abs(SUN.x - c[0]) < 1 && Math.abs(SUN.reach - reach) < 1 &&
        SUN.cat.pose === cat.pose && Math.hypot(SUN.cat.x - cat.x, SUN.cat.y - cat.y, SUN.cat.z - cat.z) < 0.1 &&
        SUN.cup === cup && planks.every((v, i) => v === SUN.planks[i]);
      if (reused) SP = SUN.m;
      else if (key !== cast) {
        cast = key;
        SUN = { m: SP, day, reach, x: c[0], cat, cup, planks };
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, D, D); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
        u = P.cast.u; gl.useProgram(P.cast.p); gl.uniformMatrix4fv(u.VP, false, SP); solids(u, ["solid"], SP, true);
        u = P.castp.u; gl.useProgram(P.castp.p); gl.bindVertexArray(flat); gl.uniformMatrix4fv(u.VP, false, SP); gl.uniformMatrix4fv(u.M, false, SELF); gl.uniform1i(u.A, 0); gl.uniform4f(u.R, 0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, count.sign, count.word - count.sign);
        gl.uniformMatrix4fv(u.M, false, me); gl.uniform4f(u.R, ...R); gl.drawArrays(gl.TRIANGLES, count.word, 6); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.DEPTH_BUFFER_BIT);
      const skyline = () => { const x = cam.at[0] - ex, z = cam.at[2] - ez; return ((VP[1] * x + VP[9] * z) / (VP[3] * x + VP[11] * z) - fit[1]) / fit[0]; }; // the height of the horizon: the light on the water goes out with the sun
      const upright = aspect < 0.8, orb = orbit(day, upright), big = upright ? 0.075 : 0.13, night = clamp((o.night[0] - 0.5) * 2);
      const lit = (v) => { gl.uniform3fv(v.L, o.L); gl.uniform3fv(v.light, o.light); gl.uniform3fv(v.shade, o.shade); gl.uniform3fv(v.haze, o.haze); gl.uniform3fv(v.eye, cam.eye); gl.uniform1f(v.night, o.night[0]); gl.uniform1i(v.SM, 1); gl.uniform1f(v.grain, 1 / D); gl.uniform1f(v.px, px); gl.uniform1f(v.dots, dots); gl.uniform1f(v.time, time); gl.uniformMatrix4fv(v.VP, false, VP); gl.uniformMatrix4fv(v.SP, false, SP); };
      u = P.solid.u; gl.useProgram(P.solid.p); lit(u); gl.uniform3fv(u.sea, o.sea); gl.uniform3fv(u.disc, o.disc); gl.uniform4f(u.orb, orb[0], orb[1], aspect, 0.72 * clamp((day - 0.62) * 9) * clamp((orb[1] + big - skyline()) / big / 2)); gl.uniform2f(u.view, cv.width, cv.height); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); solids(u, ["solid", "quiet"], VP);
      u = P.edge.u; gl.useProgram(P.edge.p); lit(u); gl.cullFace(gl.FRONT); solids(u, ["edge"], VP); gl.disable(gl.CULL_FACE);
      u = P.sky.u; gl.useProgram(P.sky.p); gl.bindVertexArray(none); gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.uniform3fv(u.top, o.top); gl.uniform3fv(u.haze, o.haze); gl.uniform3fv(u.disc, o.disc); gl.uniform1f(u.aspect, aspect); gl.uniform1f(u.night, night); gl.uniform4f(u.orb, orb[0], orb[1], 0, 0); gl.uniform1f(u.big, big); gl.uniform1f(u.dot1, 7 / H); gl.uniform2f(u.fit, ...fit); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = P.line.u; gl.useProgram(P.line.p); lit(u); gl.uniform1f(u.detailPx, detailPx); solids(u, ["line"], VP);
      u = P.print.u; gl.useProgram(P.print.p); gl.bindVertexArray(flat); lit(u); gl.uniform1i(u.A, 0); gl.uniformMatrix4fv(u.M, false, SELF); gl.uniform4f(u.R, 0, 0, 1, 1); gl.uniform1f(u.own, 0);
      gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, count.sign); gl.depthMask(true); gl.drawArrays(gl.TRIANGLES, count.sign, count.word - count.sign);
      // Keep the illustrated guide in front of street poles and flower boxes during pans.
      if (cat.x < PIER) gl.depthFunc(gl.ALWAYS);
      gl.uniformMatrix4fv(u.M, false, me); gl.uniform4f(u.R, ...R); gl.uniform1f(u.own, 0.35 + o.night[0] * 0.35); gl.drawArrays(gl.TRIANGLES, count.word, 6);
      gl.depthFunc(gl.LEQUAL);
      if (o.night[0] > 0.15 && count.all > count.cat) { gl.depthMask(false); gl.uniformMatrix4fv(u.M, false, SELF); gl.uniform4f(u.R, 0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, count.cat, count.all - count.cat); gl.depthMask(true); }
    },
  };
}
