// The voice print: the recording draws itself across the first screen. Height is loudness, position is pitch.
import { calm, clamp, ease, lerp, span } from "./core.js";
import { onTheme } from "./theme.js";

/* Measured from the audio files, 40 ms a step: loudness and pitch, base 36. Replace together with the recording. */
export const PRINT = {
  ru: "0E0E9EHKRKQHQBS8J5566798I8A9DABA9BAB4B1C2C3CDCICIBIAI9H8H8H8G7F7D6A6775818191A1A6BFBEBBAKALAGCHEGF9ELDPBF7J8L8K8N8K9JCHGHLHQHUIXIYGZCY6W5U4S3Q3P2N2M2L1K1K1J1I1I1H1H1HCLDLEMDOERFUEV5T1R1Q1O1N1M1L1KCJRMFN6MPVLXMUPOMNZKKGFGKBY9R8R8MAOKOUCZ2XCUDSARBP7O5N3M2L1K1J1J1I1H1H1H1G3GJJVKNKOHEGLGGGGBMBMCCCDCN9N9JCOCVHZJUJOHUGYGZJXNQVOZQZYYVROJNEK99546677868694A3A2B1B1B3CDJF0D0D0D0B08010101010101213C4ZGNDJ9H4803133242516171849698A8AJHOKJJVIGIDCAC7C7DADD5A05122544536272809090A",
  en: "1A2A6A8AAACACABA6AGGGGHADADAEADACAAA8A6A3A2A5AAAC6C6C6C4B5A4A5948153242425261617171818982919191919191A1A5A3ABADDAJDQEX8Z2Z1X9UAS7QCTETDRCOCMCJCHBDAB8B6B3B1B4B6B7B6B6B5B5B4B2B2BPBWDJD7DHDOCKCFCBC8C5B9BBBCBBB6B1B1B2B2B2B1B1B1B1B1B1B2B86W7U7WPMV8LMHZCZ6Z3U4T4H58JCP9N9L8K7J7I5H4G3G2F2E1E1E1D0DAD6CB6A6775748382828293919C5I2J1I0G0E0H0E1C2732415754626170708",
  name: "232393ZAZIUORUMYEU3REOUCS6Q3O1M1K0H0F1C4863626C595D5S4O4H4C4C484A3D3B3C393331373837363531313030303030303", // the voice that says the name of the app at the end
};
export const STEP = 0.04;
/** The recording as n bars of 0..1, for the players on the screens. */
export const print = (name, n) => { const raw = PRINT[name], N = raw.length / 2; return Array.from({ length: n }, (_, i) => { let top = 0; for (let k = Math.floor((i / n) * N); k < Math.max(((i + 1) / n) * N, (i / n) * N + 1); k++) top = Math.max(top, parseInt(raw[k * 2] ?? "0", 36) / 35); return top; }); };
/** Loudness 0..1 at a moment of the recording. */
export const loudAt = (name, s) => parseInt(PRINT[name][Math.floor(s / STEP) * 2] ?? "0", 36) / 35;

export function trace(host, lang, times, filler, end, signal) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), raw = PRINT[lang], N = raw.length / 2;
  const L = Array.from({ length: N }, (_, i) => parseInt(raw[i * 2], 36) / 35), P = Array.from({ length: N }, (_, i) => parseInt(raw[i * 2 + 1], 36) / 35);
  c.className = "trace"; c.setAttribute("aria-hidden", "true"); host.prepend(c);
  let w = 0, h = 0, bars = [], gap = 9, t = calm ? 99 : 0, p = 0, ink = "", needle = "";
  const at = (a, s) => { const k = clamp(s / STEP, 0, N - 1), i = Math.floor(k); return lerp(a[i], a[Math.min(N - 1, i + 1)], k - i); };
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    gap = w > 1000 ? 12 : 8;
    const n = Math.floor(w / gap), each = end / n;
    bars = Array.from({ length: n }, (_, i) => {
      const s = i * each; let top = 0; for (let q = s; q < s + each; q += STEP / 2) top = Math.max(top, at(L, q));
      return { s, l: top, p: at(P, s + each / 2), f: filler[times.findLastIndex((v) => v <= s + 0.06)] ?? true, x: (i + 0.5) * gap + (w - n * gap) / 2, r: Math.sin(i * 91.7) };
    });
  };
  const paint = () => {
    g.clearRect(0, 0, w, h); if (p > 0.45) return;
    ink = getComputedStyle(c).color; needle = getComputedStyle(host).color;
    const mid = h * 0.47, sway = h * (w > 1000 ? 0.2 : 0.13), tall = h * (w > 1000 ? 0.52 : 0.36), away = ease(span(p, 0.2, 0.42)), thick = gap * 0.6;
    g.lineCap = "round"; g.lineWidth = thick;
    for (const b of bars) {
      const age = t - b.s, said = clamp(age / 0.09), fresh = age > 0 ? Math.exp(-age * 3.2) : 0, drop = b.f ? clamp(span(p, 0.02, 0.26) * 1.4 - (b.x / w) * 0.4) : 0;
      const kick = age > 0 ? 1 + 0.34 * Math.exp(-age * 7) * Math.cos(age * 24) : 0, y = lerp(mid, mid - (b.p - 0.5) * sway, said) + drop * drop * h;
      const half = Math.max(0.01, (b.l ** 1.25 * tall * kick * said * (1 - away)) / 2 * (b.f ? 0.8 : 1));
      g.globalAlpha = lerp(0.16, (b.f ? 0.2 : 0.36) + fresh * 0.42, said) * (1 - drop) * (1 - away);
      g.strokeStyle = ink; g.setLineDash(b.f && said ? [0.01, thick * 1.7] : []);
      g.beginPath(); g.moveTo(b.x + drop * b.r * 40, y - half); g.lineTo(b.x + drop * b.r * 90, y + half); g.stroke();
    }
    g.setLineDash([]);
    if (t > 0 && t < end) { // the needle stretches with the loudness
      const x = (t / end) * w, reach = tall * (0.16 + 0.42 * at(L, t - 0.03));
      g.globalAlpha = 0.95; g.lineWidth = 4; g.strokeStyle = needle; g.beginPath(); g.moveTo(x, mid - reach); g.lineTo(x, mid + reach); g.stroke();
    }
  };
  size(); paint();
  addEventListener("resize", () => { size(); paint(); }, { signal }); onTheme(paint, signal);
  return {
    loud: (s) => (s > 0 && s < end ? at(L, s) : 0),
    play: (s) => { t = s; paint(); },
    scroll: (v) => { if (v !== p && (v < 0.5 || p < 0.5)) { p = v; c.style.visibility = v > 0.45 ? "hidden" : "visible"; paint(); } },
  };
}
