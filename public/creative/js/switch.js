// The language switch: a speech bubble that hops to the other side. The whole page then says hello in the new language.
import { calm } from "./motion.js";

const SIDES = [["ru", "RU", "Эй!"], ["en", "EN", "Hi!"]], HELLO = { ru: "Привет!", en: "Hello!" }, KEY = "studio-hello";
const wide = () => Math.hypot(innerWidth, innerHeight);

const cover = (to) => {
  const d = document.createElement("div");
  d.className = "hello-box"; d.dataset.to = d.lang = to; /* Sofia Sans draws Bulgarian letters unless the text is marked as Russian */ d.setAttribute("aria-hidden", "true");
  d.innerHTML = `<b>${[...HELLO[to]].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</b>`;
  (document.querySelector("dialog[open]") ?? document.body).append(d);
  return d;
};
const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const circle = (r, [x, y]) => `circle(${r}px at ${x}px ${y}px)`;

export function makeSwitch(lang, apply) {
  const to = lang === "ru" ? "en" : "ru", b = document.createElement("button");
  b.className = "lng"; b.dataset.on = lang; b.lang = to;
  b.setAttribute("aria-label", to === "en" ? "RU EN · Switch to English" : "RU EN · Переключить на русский");
  b.innerHTML = `<i class="th"></i>${SIDES.map(([k, code, hey]) => `<span class="sd${k === lang ? " act" : ""}"><u>${code}</u><u aria-hidden="true" data-hello-word="${hey}"></u></span>`).join(" ")}`;
  const font = () => document.fonts.load('900 100px "Sofia Sans Extra Condensed"', HELLO[to]).catch(() => {}); // the other alphabet is a separate file
  b.onpointerenter = b.onfocus = font;
  b.onclick = async () => {
    if (b.classList.contains("hop")) return;
    if (calm) { apply(); location.reload(); return; }
    b.classList.add("hop");
    font();
    const from = middle(b), d = cover(to);
    // A navigation can be cancelled before the next document even starts.
    setTimeout(() => { d.remove(); b.classList.remove("hop"); }, 3000);
    d.animate({ clipPath: [circle(0, from), circle(wide(), from)] }, { duration: 470, delay: 90, easing: "cubic-bezier(.7,0,.15,1)", fill: "both" });
    [...d.querySelector("b").children].forEach((s, i) => s.animate([{ transform: "translateY(120%) rotate(14deg)" }, { transform: "translateY(-9%) rotate(-3deg)", offset: 0.62 }, { transform: "none" }], { duration: 410, delay: 245 + i * 25, easing: "cubic-bezier(.2,.8,.3,1)", fill: "both" }));
    await new Promise((r) => { setTimeout(r, 825); });
    apply();
    if (calm) { location.reload(); return; }
    try { sessionStorage.setItem(KEY, to); } catch { window.name += ";hello"; }
    location.reload();
  };
  return b;
}

/** The second half of the greeting: early.js has kept the same picture on screen while the page was loading. */
export function arrive() {
  const root = document.documentElement, to = root.dataset.hello;
  delete root.dataset.hello;
  if (!to || to !== root.lang || calm || performance.now() >= Number(root.dataset.helloUntil)) return;
  const d = cover(to);
  d.dataset.arrival = "";
  const open = () => {
    if (!d.isConnected || d.gone) return; d.gone = true;
    if (calm) { d.remove(); return; }
    const b = [...document.querySelectorAll(".lng")].find((x) => { const [, y] = middle(x); return y > 0 && y < innerHeight; }), at = b ? middle(b) : [innerWidth - 80, 40];
    for (const text of document.querySelectorAll(".nav a,.who h1,.intro,.pane .big")) {
      text.animate({ opacity: [0, 1], translate: ["0 5px", "0 0"] }, { duration: 230, delay: 370, easing: "ease-out", fill: "backwards" });
    }
    [...d.querySelector("b").children].forEach((s, i) => s.animate({ transform: ["none", "translateY(-125%) rotate(-10deg)"] }, { duration: 260, delay: i * 18, easing: "cubic-bezier(.6,0,.9,.4)", fill: "both" }));
    const exit = d.animate({ clipPath: [circle(wide(), at), circle(0, at)] }, { duration: 490, delay: 155, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" });
    exit.oncancel = () => d.remove();
    exit.onfinish = () => { d.remove(); b?.classList.add("land"); };
  };
  if (document.readyState === "complete") setTimeout(open, 40); else addEventListener("load", () => setTimeout(open, 40), { once: true });
  setTimeout(open, 1500);
}
