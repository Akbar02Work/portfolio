// The plan of the town: what the page, the renderer and the builder all have to know. Units are metres: x along the street, y up, z towards the viewer.
import { mix, norm, unit } from "./town-kit.js";

/* PLANKS boards of the bridge from PIER on, one metre each; ISLAND: its middle; VAN: where Lumi has to jump; TABLE: where the coffee is served; CLOCK: the middle of the dial. */
export const PLANKS = 30, PIER = 64, ISLAND = 99.5, WATER = -1.7, VAN = { x: 13.6, z: 5.72, roof: 2.5 }, TABLE = [51.4, 1.1, 4.4], CLOCK = [17.4, 11.7, -12.94];

/* ---------- The hours of the day: sky, haze at the horizon, light, shade, sea ---------- */
const DAY = [
  { at: 0, top: "#ffcf87", haze: "#fff0da", light: [1.02, 1, 0.97], shade: [0.76, 0.68, 0.8], L: [-0.62, 0.72, 0.74], sea: "#a9cbff", disc: "#ff7a2e", night: 0 },
  { at: 0.13, top: "#ffe0b0", haze: "#fff4e4", light: [1.02, 1.01, 0.98], shade: [0.75, 0.68, 0.82], L: [-0.44, 0.8, 0.72], sea: "#a4caff", disc: "#ffb347", night: 0 },
  { at: 0.27, top: "#b4d8ff", haze: "#fff4e4", light: [1.03, 1.02, 0.99], shade: [0.73, 0.67, 0.83], L: [-0.18, 0.88, 0.66], sea: "#98c4ff", disc: "#ffd45e", night: 0 },
  { at: 0.42, top: "#86bcff", haze: "#fff3e0", light: [1.03, 1.02, 1], shade: [0.7, 0.66, 0.84], L: [0.12, 0.92, 0.6], sea: "#8dbdff", disc: "#ffd45e", night: 0 },
  { at: 0.74, top: "#f4763a", haze: "#ffd28c", light: [1.05, 0.9, 0.74], shade: [0.66, 0.46, 0.62], L: [0.78, 0.46, 0.62], sea: "#b59cf2", disc: "#fff0b8", night: 0.12 },
  { at: 0.88, top: "#53308a", haze: "#f07a5c", light: [0.78, 0.6, 0.74], shade: [0.42, 0.3, 0.56], L: [0.8, 0.42, 0.66], sea: "#9a80ea", disc: "#ffd45e", night: 0.62 },
  { at: 1, top: "#14153a", haze: "#3a2c6e", light: [0.56, 0.55, 0.9], shade: [0.3, 0.27, 0.56], L: [-0.5, 0.8, 0.7], sea: "#5560cf", disc: "#fff3e6", night: 1 },
];
for (const d of DAY) { d.top = unit(d.top); d.haze = unit(d.haze); d.disc = unit(d.disc); d.sea = unit(d.sea); d.night = [d.night]; }
/** Everything about the light at `t`, 0..1 from morning to night. */
export const hour = (t) => { let i = 0; while (i < DAY.length - 2 && t > DAY[i + 1].at) i++; const a = DAY[i], b = DAY[i + 1], k = Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))), o = {}; for (const n of ["top", "haze", "light", "shade", "L", "disc", "sea", "night"]) o[n] = a[n].map((v, j) => mix(v, b[n][j], k)); o.L = norm(o.L); return o; };

/* The way of the sun over the sky, from the left behind the hills to the right into the sea, and of the moon after it: [hour, x, y] on the screen, -1..1. They change places below the horizon. */
const ORBIT = {
  tall: [[0, -0.5, 0.6], [0.14, -0.22, 0.76], [0.4, 0.2, 0.82], [0.6, 0.62, 0.74], [0.74, 0.5, 0.66], [0.87, 0.4, 0.14], [0.871, -0.42, 0.14], [0.94, -0.4, 0.5], [1, -0.34, 0.7]],
  wide: [[0, -0.8, 0.5], [0.14, -0.5, 0.68], [0.4, 0, 0.78], [0.6, 0.3, 0.72], [0.74, 0.4, 0.6], [0.87, 0.46, -0.06], [0.871, -0.36, -0.06], [0.94, -0.35, 0.5], [1, -0.3, 0.7]],
};
export const orbit = (t, tall) => { const P = ORBIT[tall ? "tall" : "wide"]; let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, x, y] = P[i], [b, u, v] = P[i + 1], k = Math.min(1, Math.max(0, (t - a) / (b - a))); return [mix(x, u, k), mix(y, v, k)]; };

/** Where the moving parts are at a given moment. `move(part, matrix, does it cast a shadow)`. */
export const stir = ({ move, place, time, day, birds }) => {
  const bob = (n, x, z, turn, k) => move(n, place(x, WATER + 0.16 + Math.sin(time * 1.1 + k) * 0.06, z, 1, 1, turn + Math.sin(time * 0.5 + k) * 0.05, Math.sin(time * 0.9 + k * 2) * 0.03));
  const tied = (n, x, turn, k) => move(n, place(x, -0.95 + Math.sin(time * 1.1 + k) * 0.02, 10.6, 1, 1, turn + Math.sin(time * 0.5 + k) * 0.03, Math.sin(time * 0.9 + k * 2) * 0.018));
  bob("boat0", 71 + Math.sin(time * 0.05) * 1.2, -13, 0.2, 0); bob("boat1", 88 - Math.sin(time * 0.04 + 1) * 1.6, -19, Math.PI - 0.25, 2); bob("boat2", 108 + Math.sin(time * 0.045 + 2) * 1.5, -24, 0.1, 4); tied("dinghy0", 32.8, 0.16, 1); tied("dinghy1", 35.6, -0.1, 3); bob("fisher", 45.2, 13.4, 0.08, 5);
  // Gulls wander along a path that hardly repeats: they look where they fly, lean into the turns, and rest on open wings between the strokes.
  if (birds) for (const [x, y, z, r, v, k] of [[27, 15.5, 1, 15, 0.2, 0], [40, 17.5, -4, 19, 0.16, 2.4], [86, 13.4, -5, 16, 0.18, 1], [98, 15.6, -11, 20, 0.15, 4]]) {
    const at = (t) => [x + (Math.sin(t * v + k) + 0.34 * Math.sin(t * v * 2.3 + k * 3)) * r, z + (Math.sin(t * v * 1.4 + k * 2) + 0.3 * Math.cos(t * v * 3.1 + k)) * r * 0.42];
    const [a, b] = at(time), [c, d] = at(time + 0.25), [e, f] = at(time + 0.5), way = Math.atan2(c - a, d - b), next = Math.atan2(e - c, f - d), bend = Math.atan2(Math.sin(next - way), Math.cos(next - way));
    const work = Math.min(1, Math.max(0, Math.sin(time * 0.8 + k * 5) * 2 + 0.7)), beat = Math.sin(time * 8.5 + k * 7), lift = 0.14 + work * beat * 0.62, bank = Math.min(0.6, Math.max(-0.6, -bend * 2.2)), h = y + Math.sin(time * 0.5 + k) * 0.8 - work * beat * 0.09;
    for (const [part, angle] of [["gull", 0], ["wingr", lift], ["wingl", -lift]]) move(part, place(a, h, b, 1.3, 1.3, way, bank + angle), false);
  }
  for (const [n, x, y, z, s, v] of [["cloud0", -26, 25, -70, 1.7, 0.16], ["cloud1", 14, 33, -76, 2, 0.12], ["cloud0", 46, 28, -72, 1.5, 0.15], ["cloud1", 84, 25, -74, 1.9, 0.13], ["cloud0", 122, 32, -80, 2, 0.12]]) move(n, place(x + ((time * v + 20) % 40) - 20, y, z, s), false);
  const h = day < 0.66 ? 8 + (day / 0.66) * 10 : day < 0.74 ? 18 + ((day - 0.66) / 0.08) * 2 : 20 + ((day - 0.74) / 0.26) * 3, [x, y, z] = CLOCK; move("hour", place(x, y, z + 0.02, 1, 1, 0, (-h / 12) * Math.PI * 2), false); move("minute", place(x, y, z + 0.055, 1, 1, 0, -(h % 1) * Math.PI * 2), false);
};
