// Lumingo cut open like a house: Lumi rides the lift with an order, floor by floor, and comes back up with the coffee. A press on a room or on its name takes over.
import { $, $$, calm, motion, enhance } from "./core.js";

enhance(".inner", (signal) => {
  for (const title of $$(".floors h3")) {
    const button = document.createElement("button");
    button.append(...title.childNodes);
    title.append(button);
  }
  const root = $(".inner"), plan = $(".plan", root), rooms = $$(".room", root), items = $$(".floors li", root), buttons = $$(".floors button", root);
  const STAY = 4600;
  let now = -1, timer = 0, visible = false, manual = false;
  const open = (n, home = false) => {
    plan.classList.toggle("back", home);
    if (n === now) return;
    now = n;
    plan.style.setProperty("--floor", n);
    rooms.forEach((r, i) => r.classList.toggle("on", i === n));
    items.forEach((li, i) => { li.classList.toggle("on", i === n); buttons[i].setAttribute("aria-expanded", String(i === n)); });
  };
  /** Down with the order, one floor at a time, then straight up with the answer. */
  const ride = (n) => {
    timer = setTimeout(() => {
      if (n < rooms.length) { open(n); ride(n + 1); } else open(0, true);
    }, STAY);
  };
  const sync = () => {
    clearTimeout(timer);
    if (!manual && visible && !calm) ride(now + 1);
  };
  const seen = new IntersectionObserver(([e]) => {
    visible = e.intersectionRatio >= 0.45;
    sync();
  }, { threshold: 0.45 });
  const take = (n) => { manual = true; clearTimeout(timer); seen.disconnect(); open(n); };

  open(0);
  rooms.forEach((r, i) => { r.onclick = () => take(i); });
  buttons.forEach((b, i) => { b.onclick = () => take(i); });
  motion.addEventListener("change", sync, { signal });
  seen.observe(plan);
});
