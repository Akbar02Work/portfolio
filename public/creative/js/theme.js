// The theme: light, dark or the one of the system. The choice is shared with Business (src/hooks/useTheme.tsx).
// In the dark theme the colour of a scene moves from the page into its letters (css/home.css), the app on the phones turns dark and night falls in the Lumingo town.
import { screenURL } from "./screens.js";

const KEY = "theme-mode", root = document.documentElement, listeners = new Set(), paints = [];
const ICONS = {
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  dark: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  system: '<path d="M12 2v2M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715M16 12a4 4 0 0 0-4-4M19 5l-1.256 1.256M20 12h2"/>',
};
const NAMES = { light: "Светлая", dark: "Тёмная", system: "Системная" };
const icon = (m) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[m]}</svg>`;

export const isDark = () => root.dataset.theme === "dark"; // early.js has set it before the first paint
export const onTheme = (fn, signal) => {
  listeners.add(fn);
  signal?.addEventListener("abort", () => listeners.delete(fn));
};
const system = matchMedia("(prefers-color-scheme: dark)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const read = () => {
  try {
    const saved = localStorage.getItem(KEY)?.replace(/^"(.*)"$/, "$1");
    return saved === "dark" || saved === "light" ? saved : "system";
  } catch { return "system"; }
};
let mode = read();
const wanted = () => (mode === "system" ? system.matches : mode === "dark");

const set = () => {
  const dark = wanted(), fresh = [];
  if (dark === isDark()) return fresh;
  root.dataset.theme = dark ? "dark" : "light";
  for (const img of document.querySelectorAll("img[data-screen]")) { const url = screenURL(img.dataset.screen, root.lang, dark); if (url !== img.getAttribute("src")) { img.src = url; fresh.push(img); } }
  for (const fn of listeners) fn(dark);
  return fresh;
};
/* The new theme rises from the bottom like a page (`flood` in core.css), with the screens in sight already loaded. While the Lumingo town is in sight, night falls in it instead. */
const apply = (smooth) => {
  for (const fn of paints) fn();
  if (wanted() === isDark()) return;
  const town = document.querySelector(".town");
  if (!smooth || calm.matches || document.hidden || !document.startViewTransition || town && town.getBoundingClientRect().bottom > 0) { set(); return; }
  const turn = document.startViewTransition(() => {
    root.classList.add("turn"); const fresh = set(); void document.body.offsetHeight; root.classList.remove("turn"); // the rising page has its colours at once, nothing on it fades
    const seen = fresh.filter((img) => { const r = img.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
    return Promise.race([Promise.allSettled(seen.map((img) => img.decode())), new Promise((done) => { setTimeout(done, 400); })]);
  });
  turn.ready.catch(() => { /* another change came first */ });
};
const choose = (m) => { mode = m; try { localStorage.setItem(KEY, m); } catch { /* lasts until the page is closed */ } apply(true); };
system.addEventListener("change", () => { if (mode === "system") apply(true); });
// "Back" returns the page as it was left, the theme may have changed in Business since then.
addEventListener("pageshow", (e) => { if (e.persisted) { mode = read(); apply(false); } });

/** The three themes: a row of icons (`flat`, in the phone menu) or a button that drops three stripes. */
export function makeTheme(tr, flat) {
  const list = document.createElement("div");
  list.className = "looks"; list.setAttribute("role", "group"); list.setAttribute("aria-label", tr("Выбрать тему"));
  const items = Object.keys(NAMES).map((m) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = `k-${m}`; b.innerHTML = icon(m) + (flat ? "" : `<b>${tr(NAMES[m])}</b>`);
    if (flat) b.setAttribute("aria-label", tr(NAMES[m]));
    list.append(b);
    return [m, b];
  });
  const button = flat ? null : document.createElement("button");
  const paint = () => { for (const [m, b] of items) b.setAttribute("aria-pressed", String(m === mode)); if (button) button.innerHTML = icon(mode); };
  paint(); paints.push(paint);
  if (!button) { for (const [m, b] of items) b.onclick = () => choose(m); return list; }

  const box = document.createElement("div");
  let timer = 0, hovered = false;
  const open = (on) => { clearTimeout(timer); if (!on) hovered = false; box.classList.toggle("open", on); button.setAttribute("aria-expanded", String(on)); };
  box.className = "look"; button.className = "theme"; button.type = "button"; button.setAttribute("aria-label", tr("Выбрать тему"));
  box.append(button, list); open(false);
  // As in Business: it opens under the mouse, a press keeps it open.
  button.onclick = () => { const stay = hovered; hovered = false; open(stay || !box.classList.contains("open")); };
  box.addEventListener("pointerenter", (e) => { clearTimeout(timer); if (e.pointerType === "mouse" && !box.classList.contains("open")) { open(true); hovered = true; } });
  box.addEventListener("pointerleave", () => { if (hovered) timer = setTimeout(open, 220, false); });
  box.addEventListener("focusout", (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) open(false); });
  addEventListener("pointerdown", (e) => { if (!box.contains(e.target)) open(false); });
  box.addEventListener("keydown", (e) => { if (e.key === "Escape" && box.classList.contains("open")) { open(false); button.focus(); } });
  for (const [m, b] of items) b.onclick = () => { open(false); button.focus({ preventScroll: true }); choose(m); };
  return box;
}
