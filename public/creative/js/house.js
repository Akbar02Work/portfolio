// Lumingo cut open like a house: Lumi rides the lift with an order, floor by floor, and comes back up with the coffee. A press on a room or on its name takes over.
import { tr } from "./lang.js";
import { $, $$, calm, motion, enhance, onPause, paused } from "./core.js";

enhance(".inner", (signal) => {
  for (const title of $$(".floors h3")) {
    const button = document.createElement("button");
    button.append(...title.childNodes);
    title.append(button);
  }
  const root = $(".inner"), plan = $(".plan", root), rooms = $$(".room", root), items = $$(".floors li", root), buttons = $$(".floors button", root);
  const STAY = 4600;
  const toggle = document.createElement("button");
  toggle.className = "auto"; toggle.type = "button";
  plan.removeAttribute("aria-hidden");
  $("svg", plan).setAttribute("aria-hidden", "true");
  plan.append(toggle);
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
      if (n < rooms.length) { open(n); ride(n + 1); }
      else { open(0, true); manual = true; sync(); }
    }, STAY);
  };
  const sync = (resume = false) => {
    clearTimeout(timer);
    toggle.hidden = calm;
    toggle.classList.toggle("resume", manual);
    toggle.setAttribute("aria-label", manual ? tr("Продолжить смену этажей") : tr("Остановить смену этажей"));
    if (!manual && visible && !calm && !paused() && (resume === true || !root.matches(":focus-within"))) ride(now + 1);
  };
  const seen = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      const image = $("image[data-href]", plan);
      if (image) { image.setAttribute("href", image.dataset.href); delete image.dataset.href; }
    }
    visible = e.intersectionRatio >= 0.45;
    sync();
  }, { threshold: [0, 0.45] });
  const take = (n) => { manual = true; open(n); sync(); };
  toggle.onclick = () => { manual = !manual; sync(!manual); };
  root.addEventListener("focusin", sync, { signal });
  root.addEventListener("focusout", () => queueMicrotask(sync), { signal });
  onPause(sync, signal);
  signal.addEventListener("abort", () => { seen.disconnect(); clearTimeout(timer); });

  open(0);
  rooms.forEach((r, i) => { r.onclick = () => take(i); });
  buttons.forEach((b, i) => { b.onclick = () => take(i); });
  motion.addEventListener("change", sync, { signal });
  sync(); seen.observe(plan);
});
