// The language switch: a speech bubble that hops to the other side. The whole page then says hello in the new language.
import { $, calm } from "./core.js";

const SIDES = [["ru", "RU", "Эй!"], ["en", "EN", "Hi!"]], HELLO = { ru: "Привет!", en: "Hello!" }, KEY = "studio-hello";
const wide = () => Math.hypot(innerWidth, innerHeight);

const cover = (to) => {
  const d = document.createElement("div");
  d.className = "hello-box"; d.dataset.to = to; d.setAttribute("aria-hidden", "true");
  d.innerHTML = `<b>${[...HELLO[to]].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</b>`;
  document.body.append(d);
  return d;
};
const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const circle = (r, [x, y]) => `circle(${r}px at ${x}px ${y}px)`;

export function makeSwitch(lang, apply) {
  const to = lang === "ru" ? "en" : "ru", b = document.createElement("button");
  b.className = "lng"; b.dataset.on = lang; b.lang = to;
  b.setAttribute("aria-label", to === "en" ? "Switch to English" : "Переключить на русский");
  b.innerHTML = `<i class="th"></i>${SIDES.map(([k, code, hey]) => `<span class="sd${k === lang ? " act" : ""}"><u>${code}</u><u>${hey}</u></span>`).join("")}`;
  b.onclick = async () => {
    if (b.classList.contains("hop")) return;
    if (calm) { apply(); location.reload(); return; }
    b.classList.add("hop");
    const from = middle(b), d = cover(to);
    d.animate({ clipPath: [circle(0, from), circle(wide(), from)] }, { duration: 760, delay: 170, easing: "cubic-bezier(.7,0,.15,1)", fill: "both" });
    [...$("b", d).children].forEach((s, i) => s.animate([{ transform: "translateY(120%) rotate(14deg)" }, { transform: "translateY(-9%) rotate(-3deg)", offset: 0.62 }, { transform: "none" }], { duration: 720, delay: 430 + i * 45, easing: "cubic-bezier(.2,.8,.3,1)", fill: "both" }));
    await new Promise((r) => { setTimeout(r, 1430); });
    apply();
    try { sessionStorage.setItem(KEY, to); } catch { window.name += ";hello"; }
    location.reload();
  };
  return b;
}

/** The second half of the greeting: early.js has kept the same picture on screen while the page was loading. */
export function arrive() {
  const root = document.documentElement, to = root.dataset.hello;
  if (!to) return;
  const d = cover(to);
  delete root.dataset.hello;
  const open = () => {
    if (!d.isConnected || d.gone) return; d.gone = true;
    const b = [...document.querySelectorAll(".lng")].find((x) => { const [, y] = middle(x); return y > 0 && y < innerHeight; }), at = b ? middle(b) : [innerWidth - 80, 40];
    [...$("b", d).children].forEach((s, i) => s.animate({ transform: ["none", "translateY(-125%) rotate(-10deg)"] }, { duration: 420, delay: i * 32, easing: "cubic-bezier(.6,0,.9,.4)", fill: "both" }));
    d.animate({ clipPath: [circle(wide(), at), circle(0, at)] }, { duration: 820, delay: 330, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }).onfinish = () => { d.remove(); b?.classList.add("land"); };
  };
  if (document.readyState === "complete") setTimeout(open, 120); else addEventListener("load", () => setTimeout(open, 120), { once: true });
  setTimeout(open, 2500);
}
