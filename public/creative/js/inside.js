// The layers of the app: the pointer on a layer or on its name lifts it out of the pile.
import { $$, calm, enhance } from "./core.js";

enhance(".in", () => {
  for (const title of $$(".tell h3")) {
    const button = document.createElement("button");
    button.append(...title.childNodes);
    title.append(button);
  }
  const layers = $$(".lay"), items = $$(".tell li"), box = document.querySelector(".in"), GAP = 62;
  let now = -1, apart = calm;
  const place = () => layers.forEach((l, i) => { // the first one lies on top; its neighbours step aside to show the open one
    const base = apart ? (layers.length - 1.5 - i) * GAP : (layers.length - 1.5 - i) * 11, aside = apart && now >= 0 ? Math.sign(now - i) * 14 : 0;
    l.style.setProperty("--z", base + aside); l.style.setProperty("--sx", apart && i === now ? -34 : 0); l.style.setProperty("--sy", apart && i === now ? 34 : 0);
    l.classList.toggle("on", apart && i === now);
  });
  const open = (n) => {
    if (n === now) return;
    now = n; place();
    items.forEach((li, i) => { li.classList.toggle("on", i === n); li.querySelector("button").setAttribute("aria-expanded", String(i === n)); });
  };
  const hover = matchMedia("(hover:hover)").matches;
  [...layers, ...items.map((li) => li.querySelector("button"))].forEach((el, i) => { const n = i % layers.length; el.onclick = () => open(n); if (hover) el.onpointerenter = () => { clearTimeout(open.id); open.id = setTimeout(() => open(n), 70); }; el.onpointerleave = () => clearTimeout(open.id); });
  open(0);
  new IntersectionObserver(([e], me) => { if (!e.isIntersecting) return; me.disconnect(); apart = true; place(); }, { threshold: 0.45 }).observe(box);
});
