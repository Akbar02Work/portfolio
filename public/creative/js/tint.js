// The app's own accent colours. Picking one repaints the page, the phone and its screens.
import { $$ } from "./core.js";
import { tr } from "./lang.js";

export const COLORS = [["Малиновый", "#c52c5e", "#3b0a1c"], ["Красный", "#b93b3f", "#3a0d10"], ["Охра", "#8c620a", "#2e1f02"], ["Зелёный", "#3f7340", "#10260f"], ["Бирюзовый", "#1f7770", "#062a27"], ["Синий", "#2b69ac", "#08213c"], ["Фиолетовый", "#7450b3", "#22123f"], ["Серый", "#66665f", "#20201d"], ["Чёрный", "#1d1b1c", "#000000"]];
const listeners = new Set(), root = document.documentElement;
// Read legacy [index, light, dark] too, but derive both colours from this version's palette.
const KEY = "studio-tint";
let now = 0;
try {
  const saved = JSON.parse(sessionStorage.getItem(KEY));
  const i = Array.isArray(saved) ? saved[0] : saved;
  if (Number.isInteger(i) && COLORS[i]) now = i;
} catch { /* use raspberry */ }
function paint(i) {
  root.style.setProperty("--c", COLORS[i][1]);
  root.style.setProperty("--d", COLORS[i][2]);
}
if (now && document.querySelector(".story")) paint(now);

export const current = () => now;
export const onTint = (fn, signal) => {
  listeners.add(fn);
  signal?.addEventListener("abort", () => listeners.delete(fn));
};
function tint(i) {
  if (i === now) return;
  now = i;
  paint(i);
  for (const b of $$("[data-tint]")) b.setAttribute("aria-pressed", String(+b.dataset.tint === i));
  try { sessionStorage.setItem(KEY, String(i)); } catch { /* crimson again next time */ }
  for (const fn of listeners) fn(i);
}
export function swatches(box) {
  box.append(...COLORS.map(([name, c], i) => {
    const b = document.createElement("button");
    b.dataset.tint = i; b.style.setProperty("--s", c);
    b.setAttribute("aria-label", tr(name)); b.setAttribute("aria-pressed", String(i === now));
    b.onclick = () => tint(i);
    return b;
  }));
}
