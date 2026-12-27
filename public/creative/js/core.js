// Shared helpers for the Studio version: scroll scrubbing and the contact dialog.
import { tr } from "./lang.js";
import { isDark, onTheme } from "./theme.js";

import { motion, calm } from "./motion.js";
export { motion, calm };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const out = (t) => 1 - (1 - t) ** 4;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function makeHeadingButtons(selector) {
  for (const title of $$(selector)) {
    const button = document.createElement("button");
    button.append(...title.childNodes);
    title.append(button);
  }
}

/** The page has arrived, no transition is moving it any more (early.js). Heavy work waits for this. */
export const arrived = window.arrival ?? Promise.resolve();
/** Lets the browser draw and answer between two pieces of heavy work. */
export const breathe = () => window.scheduler?.yield?.() ?? new Promise((resolve) => { setTimeout(resolve); });

// These large headings sit well below the first viewport. Start their display
// face before they arrive, then measure again once the real glyphs are available.
export function warmTitle(section, title, measure, signal, family = "Unbounded") {
  const view = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    view.disconnect();
    section.classList.add("faces");
    document.fonts.load(`900 100px "${family}"`, title.textContent).catch(() => {}).then(measure);
  }, { rootMargin: `${innerHeight * 1.5}px 0px` });
  view.observe(section);
  signal?.addEventListener("abort", () => view.disconnect(), { once: true });
}

/** A sign that the font lacks sends the system looking for another font, once, for up to 35 ms. That is done here while nothing moves, one text at a time. */
export function lookUp(font, texts) {
  const idle = window.requestIdleCallback ?? ((next) => setTimeout(next, 600)), left = [...texts], g = document.createElement("canvas").getContext("2d");
  const next = () => {
    if (!left.length) return;
    g.font = font; g.measureText(left.shift());
    idle(next);
  };
  if (document.readyState === "complete") idle(next); else addEventListener("load", () => idle(next), { once: true });
}

/** Setup and the first measurement run in one task. Only a successful scene
 * keeps its pinned layout. Restore the same element so the bar and rail keep
 * their references. Retain the markup only for the duration of setup. */
export function enhance(selector, setup) {
  const section = $(selector);
  const html = section.innerHTML, attrs = [...section.attributes].map(({ name, value }) => [name, value]);
  const controller = new AbortController();
  try {
    section.dataset.ready = "";
    setup(controller.signal);
  } catch (error) {
    controller.abort();
    delete section.scene;
    delete section.chapters;
    for (const attr of [...section.attributes]) section.removeAttribute(attr.name);
    for (const [name, value] of attrs) section.setAttribute(name, value);
    section.innerHTML = html;
    console.error("Could not initialise", selector, error);
  }
}

// A dialog owns the page from showModal through its closing animation.
// Switching from menu to contacts keeps this state uninterrupted.
export const paused = () => document.hidden || document.documentElement.hasAttribute("data-overlay");
export function onPause(sync, signal) {
  document.addEventListener("overlaychange", sync, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
}

// Only one pointer can own the model. A second touch may start outside the grab surface.
export function rotateGesture(el, signal, begin, move, end) {
  let id = null;
  const release = (e) => {
    if (id === null) return;
    const active = id;
    id = null;
    if (el.hasPointerCapture(active)) el.releasePointerCapture(active);
    end(e);
  };
  addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && !e.isPrimary) release(e);
  }, { capture: true, signal });
  el.addEventListener("pointerdown", (e) => {
    if (calm || e.button || !e.isPrimary || id !== null || begin(e) === false) return;
    id = e.pointerId;
    el.setPointerCapture(id);
  }, { signal });
  el.addEventListener("pointermove", (e) => { if (id === e.pointerId) move(e); }, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    el.addEventListener(type, (e) => { if (id === e.pointerId) release(e); }, { signal });
  }
  onPause(release, signal);
  motion.addEventListener("change", release, { signal });
  addEventListener("blur", release, { signal });
}

/** The spring of a device that a hand turns like something heavy: it follows without overshoot and never faster than 170 degrees a second.
 *  It is tipped, no faster than `tipping`, only while a hand holds it: let go, it slowly stands up again. */
export function turntable(tipping) {
  const REST = { at: 0, v: 0, goal: 0, whirl: 0, tip: 0, tv: 0, tgoal: 0 }, s = { ...REST, held: false };
  s.rest = () => Object.assign(s, REST);
  /** Says whether it still moves. */
  s.step = (dt) => {
    if (s.at !== s.goal || s.v) {
      s.v += s.held ? ((s.goal - s.at) * 26 - s.v * 10.2) * dt : ((s.goal - s.at) * 17 - s.v * 7.3) * dt;
      if (s.held) s.v = clamp(s.v, -170, 170);
      s.at += s.v * dt;
      s.whirl += (clamp(s.v / 620, -1, 1) - s.whirl) * (1 - Math.exp(-dt * 9));
      if (Math.abs(s.goal - s.at) < 0.05 && Math.abs(s.v) < 0.5) { if (s.goal % 360 === 0) s.goal = 0; s.at = s.goal; s.v = s.whirl = 0; }
    }
    if (s.tip !== s.tgoal || s.tv) {
      s.tv = clamp(s.tv + (s.tgoal ? (s.tgoal - s.tip) * 26 - s.tv * 10.2 : s.tip * -12 - s.tv * 7) * dt, -tipping, tipping);
      s.tip += s.tv * dt;
      if (Math.abs(s.tgoal - s.tip) < 0.03 && Math.abs(s.tv) < 0.3) { s.tip = s.tgoal; s.tv = 0; }
    }
    return s.at !== s.goal || s.v !== 0 || s.tip !== s.tgoal || s.tv !== 0;
  };
  return s;
}

/** Draw only on progress changes. Interactive scenes can kick the same loop and return true to keep it running. `soft`: ms it takes to catch up with the page, the same on 60 and 120 Hz. */
export function scrub(el, draw, { enter = false, measure, soft = 38, signal } = {}) {
  let cur = 0, target = 0, raf = 0, last = 0, range = 1, pending = false;
  const goal = () => {
    const r = el.getBoundingClientRect(), h = innerHeight;
    range = enter ? Math.min(r.height, h) : Math.max(1, r.height - h);
    return clamp((enter ? h - r.top : -r.top) / range);
  };
  const step = (now) => {
    const dt = Math.max(1, now - last);
    last = now;
    cur = calm || Math.abs(target - cur) < 0.0001 ? target : cur + (target - cur) * (1 - Math.exp(-dt / soft));
    const active = draw(cur, now);
    raf = active || cur !== target ? requestAnimationFrame(step) : 0;
  };
  const kick = () => {
    if (paused()) { pending = true; return; }
    if (!signal?.aborted && !raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  };
  addEventListener("scroll", () => {
    const next = goal();
    // The wheel (flow.js) and touch inertia drive the page. Never replay skipped scenes after a jump.
    if (next === target) return;
    const jump = Math.abs(next - target) * range > innerHeight;
    target = next;
    if (jump || calm) cur = target;
    kick();
  }, { passive: true, signal });
  const redraw = () => {
    if (signal?.aborted) return;
    if (paused()) { pending = true; return; }
    pending = false;
    measure?.();
    cur = target = goal();
    if (draw(cur, performance.now())) kick();
  };
  onPause(() => {
    if (paused()) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; pending = true; }
    } else if (pending) redraw();
  }, signal);
  signal?.addEventListener("abort", () => cancelAnimationFrame(raf));
  addEventListener("resize", redraw, { signal });
  motion.addEventListener("change", redraw, { signal });
  redraw();
  return { redraw, kick };
}

/* The bar over the page: takes the ink and the colour of the section passing under it. data-bar: light | dark; data-night: this section is dark in the dark theme, so the ink over it is light. */
const under = $$("[data-bar]");
const bar = () => {
  const s = under.find((x) => { const r = x.getBoundingClientRect(); return r.top <= 27 && r.bottom > 27; }) ?? under[0]; if (!s) return;
  const root = document.documentElement;
  root.toggleAttribute("data-top", scrollY < 6 || (s.matches(".story[data-ready],.show.live") && s.getBoundingClientRect().bottom > innerHeight)); // the pinned story keeps the space under the bar empty and recolours itself
  const split = s.dataset.page === "split";
  const ink = isDark() && "night" in s.dataset ? "light" : s.dataset.bar, bg = s.dataset.page ?? getComputedStyle(s).backgroundColor;
  const page = bg === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.body).backgroundColor : bg;
  if (bar.was === ink + page) return;
  bar.was = ink + page;
  if (root.dataset.bar !== ink) root.dataset.bar = ink;
  root.style.setProperty("--page", split ? "var(--far)" : page);
};
addEventListener("scroll", bar, { passive: true }); addEventListener("resize", bar); onTheme(bar);
for (const s of under) new MutationObserver(bar).observe(s, { attributeFilter: ["data-bar", "data-page"] });
bar();
// under the footer Safari's toolbar shows the page itself, so the page takes the footer's colour
for (const f of $$(".ftr")) new IntersectionObserver(([e]) => { document.documentElement.toggleAttribute("data-end", e.isIntersecting); }).observe(f);

/* Safari on an iPhone fills the strips under the clock and under its toolbar with the colour of whatever is fixed or pinned at that edge, keeps the first colour it met and
   looks again only when the element is another one. So each edge has a thin line in the colour of the scene there, and a new line replaces it when that colour changes. */
const edges = () => {
  const home = document.documentElement, parts = $$("[data-bar]:not(html),.ftr"), seen = {}, lines = {}, again = {}; let timer = 0, rest = 0;
  const colour = (s, top) => {
    const own = getComputedStyle(s), of = (name) => own.getPropertyValue(name).trim();
    if (s.matches(".hero")) return top ? s.dataset.page : of("--edge") || s.dataset.page;
    if (s.matches(".story")) return of({ cream: "--calm", paint: "--near", end: "--far", split: "--far" }[s.dataset.under] ?? "--loud");
    if (s.matches(".town")) return top ? s.dataset.page : of("--sea") || "#a9cbff";
    if (s.matches(".show") && !top) return of("--low") || own.backgroundColor;
    return own.backgroundColor;
  };
  const put = (side) => {
    lines[side]?.remove();
    const line = lines[side] = document.createElement("i"); line.className = "edge"; line.style[side] = 0; line.style.background = seen[side]; ($("dialog[open]") ?? document.body).append(line);
  };
  const paint = () => {
    timer = 0;
    const over = $("dialog[open]"); // the contacts lie over everything
    for (const side of ["top", "bottom"]) {
      const y = side === "top" ? 1 : innerHeight - 1, s = parts.find((x) => { const r = x.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
      const c = over ? getComputedStyle(over).backgroundColor : s ? colour(s, side === "top") : seen[side];
      if (c === seen[side]) continue;
      seen[side] = c; put(side); clearTimeout(again[side]); again[side] = setTimeout(put, 450, side); // in the middle of a scroll Safari may miss the first one
    }
  };
  const soon = () => { timer ||= setTimeout(paint, 120); };
  addEventListener("scroll", () => { soon(); clearTimeout(rest); rest = setTimeout(() => { put("top"); put("bottom"); }, 260); }, { passive: true }); addEventListener("resize", soon);
  const watch = new MutationObserver(soon);
  for (const s of parts) watch.observe(s, { attributeFilter: ["data-under", "data-page", "style", "class"] });
  watch.observe(home, { attributeFilter: ["style"] });
  onTheme(() => { seen.top = seen.bottom = ""; soon(); });
  watch.observe(document.body, { subtree: true, attributeFilter: ["open"] });
  paint();
};
if (CSS.supports("-webkit-touch-callout", "none")) edges();

const PHONE = ["+998", "90", "694", "67", "69"];
const CONTACTS = [
  { icon: "telegram", word: "Telegram", shown: "@Akbar02Work", open: "https://t.me/Akbar02Work" },
  { icon: "mail", word: tr("Почта"), shown: "Akbar02work@gmail.com", open: "mailto:akbar02work@gmail.com" },
  { icon: "phone", word: tr("Телефон"), shown: PHONE.join(" "), copy: PHONE.join(""), open: `tel:${PHONE.join("")}` },
  { icon: "linkedin", word: "LinkedIn", shown: "in/akbar02work", copy: "https://www.linkedin.com/in/akbar02work", open: "https://www.linkedin.com/in/akbar02work" },
  { icon: "github", word: "GitHub", shown: "Akbar02Work", copy: "https://github.com/Akbar02Work", open: "https://github.com/Akbar02Work" },
];

async function toClipboard(text, host) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked: use the legacy path below */ }
  const active = document.activeElement, t = document.createElement("textarea");
  t.value = text; t.className = "sr"; host.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  if (document.activeElement === t) active?.focus({ preventScroll: true });
  t.remove();
  return ok;
}

/* The stripes make room for the one under the pointer. Nothing is laid out again on the way: every stripe is as tall as it can get and slides over the one above, its text is drawn large and scaled down. Springs carry them, so a quick sweep of the pointer flows instead of starting over. */
const OPEN = 2.2, HELD = 1.9;
function stripes(root, rows) {
  const S = rows.map((li) => ({ li, box: $(".strip", li), word: $(".wd", li), ok: $(".ok span", li), w: 1, v: 0 }));
  let H = 0, tall = 0, font = 1, cap = 1, share = 0.78, hot = null, raf = 0, last = 0;
  const goal = ({ li }) => (li === hot ? OPEN : li.matches(".copied") ? HELD : 1);
  const paint = () => {
    const sum = S.reduce((a, s) => a + s.w, 0);
    let y = 0;
    for (const s of S) {
      const h = (s.w / sum) * H, up = (h - tall) / 2, k = Math.min(h * share, cap) / font, t = clamp((s.w - 1) / (OPEN - 1)), aside = t * 0.12 * font * k;
      s.li.style.transform = `translate3d(0,${y}px,0)`;
      s.box.style.transform = `translate3d(0,${up}px,0)`;
      s.word.style.transform = `translate3d(${aside}px,0,0) scale(${k})`;
      s.ok.style.translate = `0 ${up}px`; s.ok.style.scale = k;
      y += h;
    }
  };
  const step = (now) => {
    const dt = clamp((now - last) / 1000, 0.004, 0.034);
    last = now;
    let busy = false;
    for (const s of S) {
      const g = goal(s), n = Math.ceil(dt / 0.009), d = dt / n;
      for (let i = 0; i < n; i++) { s.v += ((g - s.w) * 130 - s.v * 22.8) * d; s.w += s.v * d; } // critically damped: no overshoot
      if (calm || (Math.abs(g - s.w) < 0.0008 && Math.abs(s.v) < 0.004)) { s.w = g; s.v = 0; } else busy = true;
    }
    paint();
    raf = busy ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const over = (li) => {
    if (hot === li) return;
    hot = li; kick();
  };
  for (const li of rows) {
    li.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") over(li); });
    li.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) over(li); });
    li.addEventListener("focusout", () => { if (hot === li && !li.matches(":hover")) over(null); });
  }
  root.addEventListener("pointerleave", () => over(null));
  new ResizeObserver(() => {
    H = root.clientHeight; if (!H) return;
    tall = Math.ceil((H * OPEN) / (OPEN + rows.length - 1)) + 1;
    root.style.setProperty("--tall", `${tall}px`);
    share = innerWidth > 760 ? 0.78 : 0.72; cap = innerWidth > 760 ? Infinity : innerWidth * 0.118; font = Math.min(tall * share, cap);
    paint();
  }).observe(root);
  return { kick, rest() { hot = null; for (const s of S) { s.w = 1; s.v = 0; } if (H) paint(); } };
}

/** Contact rows: the stripe opens the service, the address or number on its right copies. The page carries plain links for a visitor without scripts. */
export function board(root) {
  const live = document.createElement("p");
  live.className = "sr"; live.setAttribute("role", "status");
  let session = 0;
  const rows = CONTACTS.map((c) => {
    const li = document.createElement("li"), out = c.open.startsWith("http") ? ' target="_blank" rel="noreferrer"' : "", text = c.copy ?? c.shown;
    li.innerHTML = `<div class="strip"${c.icon === "phone" ? " data-nosnippet" : ""}><a class="main" href="${c.open}"${out} aria-label="${c.word}, ${c.shown}"><span class="wd"><i data-i="${c.icon}"></i>${c.word}</span></a>
      <div class="hd"><button class="cp" type="button" aria-label="${tr("Скопировать")} ${c.shown}"><span class="v">${c.shown}</span><i></i></button></div></div><div class="ok" aria-hidden="true"><span></span></div>`;
    const okBox = $(".ok", li);
    let timer = 0;
    $(".cp", li).onclick = async (e) => {
      if (li.classList.contains("copied")) return;
      const r = li.getBoundingClientRect(), b = e.currentTarget.getBoundingClientRect(), id = session;
      const x = (e.detail ? e.clientX : b.left + b.width / 2) - r.left, y = (e.detail ? e.clientY : b.top + b.height / 2) - r.top;
      const good = await toClipboard(text, li);
      if (id !== session) return;
      okBox.classList.toggle("success", good);
      $("span", okBox).textContent = tr(good ? "Скопировано" : "Не вышло");
      live.textContent = good ? `${c.word}: ${tr("скопировано")}` : `${c.word}: ${tr("не удалось скопировать")}, ${text}`;
      li.style.setProperty("--x", `${x}px`); li.style.setProperty("--y", `${y}px`);
      li.classList.add("copied"); move.kick();
      clearTimeout(timer);
      timer = setTimeout(() => { li.classList.remove("copied"); move.kick(); }, 1050);
    };
    return li;
  });
  root.classList.add("board");
  root.replaceChildren(...rows);
  root.after(live);
  const move = stripes(root, rows);
  rows.rest = () => { session++; move.rest(); };
  return rows;
}

const dlg = document.createElement("dialog");
dlg.className = "ct";
dlg.setAttribute("aria-labelledby", "ct-h");
dlg.innerHTML = `<header><h2 id="ct-h">${tr("На связи")}</h2><button class="x"><span>${tr("Закрыть")}</span></button></header><ul></ul>`;
document.body.append(dlg);
const lines = board($("ul", dlg));
/* The sheet rises from the bottom edge like a curtain and pushes the page up; closing plays the same move back. */
export function syncOverlay() {
  const root = document.documentElement;
  const active = !!$("dialog.ct[open],dialog.menu[open]");
  root.style.overflow = active ? "hidden" : "";
  if (root.hasAttribute("data-overlay") === active) return;
  root.toggleAttribute("data-overlay", active);
  document.dispatchEvent(new Event("overlaychange"));
}

let curtain = [], reveal = [], closing = false;
const finishContacts = () => {
  closing = false;
  if (dlg.open) dlg.close();
  for (const a of [...curtain, ...reveal]) {
    a.onfinish = a.oncancel = null;
    a.cancel();
  }
  curtain = []; reveal = [];
  syncOverlay();
};
const shut = () => {
  if (closing || !dlg.open) return;
  if (calm || !curtain.length) return finishContacts();
  closing = true;
  for (const a of curtain) { a.updatePlaybackRate(-5 / 3); a.play(); }
  curtain[0].onfinish = curtain[0].oncancel = finishContacts;
};
$(".x", dlg).onclick = shut;
dlg.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
$(".nav").dataset.contacts = "";
for (const b of $$("[data-contact]")) {
  b.setAttribute("role", "button");
  b.setAttribute("aria-haspopup", "dialog");
  if (b.matches("a")) b.addEventListener("keydown", (e) => {
    if (e.key !== " " || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) b.click();
  });
}
for (const b of $$("[data-contact]")) b.addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (dlg.open) return;
  for (const l of lines) l.classList.remove("copied");
  lines.rest();
  dlg.showModal();
  syncOverlay();
  if (calm) return;
  const move = { duration: 500, easing: "cubic-bezier(.65,0,.12,1)", fill: "both" };
  curtain = [
    dlg.animate({ transform: ["translateY(100%)", "none"], borderRadius: ["44px 44px 0 0", "0"] }, move),
    ...[...document.body.children].filter((el) => el !== dlg && el.offsetHeight).map((el) => el.animate({ translate: ["0 0", "0 -24vh"] }, move)),
  ];
  reveal = lines.flatMap((l, i) => $$(".wd,.hd", l).map((w) =>
    w.animate({ translate: ["0 110%", "0 0"] }, { duration: 460, delay: 140 + i * 40, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" })
  ));
});
dlg.addEventListener("close", () => { if (!dlg.open) finishContacts(); });

/** Carries the page to a place in one soft move. Any gesture of the visitor takes over at once. */
export function travel(top, ms) {
  if (calm) { scrollTo({ top, behavior: "instant" }); return; }
  const from = scrollY, t0 = performance.now(), stop = new AbortController();
  for (const n of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(n, () => stop.abort(), { signal: stop.signal, passive: true, capture: true });
  const step = (now) => {
    if (stop.signal.aborted) return;
    const t = calm ? 1 : clamp((now - t0) / ms);
    scrollTo({ top: lerp(from, top, t * t * t * (t * (6 * t - 15) + 10)), behavior: "instant" });
    if (t < 1) requestAnimationFrame(step); else stop.abort();
  };
  requestAnimationFrame(step);
  return stop.signal; // Settles on arrival or as soon as the user takes over.
}
/** The last button of every page: the longer the way back, the longer the ride. */
export const toTop = () => travel(0, clamp(900 + (scrollY / innerHeight) * 170, 1000, 2600));
