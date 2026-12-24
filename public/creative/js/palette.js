// Colours of the app screens for every accent: the formula the app itself uses.
import { isDark } from "./theme.js";
import { COLORS } from "./tint.js";

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c) => `rgb(${c.map(Math.round).join(" ")})`;
const CREAM = hex("#FEF7E8");
const BRAND = Object.fromEntries(Object.entries({ bg: "#FFF9F3", ink: "#24191D", surface: "#F7ECE9", ring: "#C52C5E", tile: "#C52C5E", text: "#C52C5E", muted: "#4D3D43", container: "#FBDCE6", high: "#EDE0DF", on: "#FEF7E8" }).map(([k, v]) => [k, hex(v)]));
const lum = (c) => c.reduce((s, x, i) => { const v = x / 255; return s + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; }; return [f(0), f(8), f(4)]; };
const seeded = (seed) => {
  const c = hex(seed), [r, g, b] = c.map((x) => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = !d ? 0 : max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  const s = max ? d / max : 0, accent = (l) => hsl(h, s * 0.78, l), surface = (l) => hsl(h, s * 0.1, l), bg = surface(0.97);
  let ring = accent(0.36), lo = 0, hi = 1;
  if (ratio(ring, bg) < 4.5) { for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (ratio(mix(ring, [0, 0, 0], m), bg) >= 4.5) hi = m; else lo = m; } ring = mix(ring, [0, 0, 0], hi); }
  return { bg, ink: surface(0.11), surface: surface(0.925), ring, tile: c, text: ring, muted: surface(0.32), container: accent(0.9), high: surface(0.87), on: CREAM };
};

/* the dark theme: the colours of its own screenshots, and the same steps of lightness for the other accents */
const NIGHT = Object.fromEntries(Object.entries({ bg: "#1A1217", ink: "#F3E6EA", surface: "#2A1D24", ring: "#FFB1C7", tile: "#C52C5E", text: "#FFB1C7", muted: "#D8C2C9", container: "#5E1233", high: "#3D2E35", on: "#4A0A24" }).map(([k, v]) => [k, hex(v)]));
const nightly = (seed) => {
  const c = hex(seed), [r, g, b] = c.map((x) => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b), s = max ? d / max : 0;
  const h = !d ? 0 : ((max === r ? 60 * ((g - b) / d) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)) + 360) % 360, accent = (l) => hsl(h, s * 0.78, l), surface = (l) => hsl(h, s * 0.2, l);
  return { bg: surface(0.085), ink: surface(0.93), surface: surface(0.14), ring: accent(0.8), tile: c, text: accent(0.8), muted: surface(0.8), container: accent(0.22), high: surface(0.21), on: accent(0.14) };
};

const PALS = COLORS.map((c, i) => (i ? seeded(c[1]) : BRAND)), DARK = COLORS.map((c, i) => (i ? nightly(c[1]) : NIGHT));
/** Hands the colours of accent `i` to the screens inside `el`. */
export const dress = (el, i) => { for (const [k, c] of Object.entries((isDark() ? DARK : PALS)[i])) el.style.setProperty(`--a-${k}`, css(c)); };
