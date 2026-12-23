// Shared helpers for the Studio version: scroll scrubbing and the contact dialog.
import { tr } from "./lang.js";

export const motion = matchMedia("(prefers-reduced-motion: reduce)");
export let calm = motion.matches;
motion.addEventListener("change", () => {
  calm = motion.matches;
  if (!calm) return;
  // CSS follows the media query itself. Finish finite Web Animations, including an interrupted exit.
  for (const a of document.getAnimations()) {
    if (a.constructor === Animation && a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  }
});
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const out = (t) => 1 - (1 - t) ** 4;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Draw only on progress changes. Interactive scenes can kick the same loop and return true to keep it running. `soft`: ms it takes to catch up with the page, the same on 60 and 120 Hz. */
export function scrub(el, draw, { enter = false, measure, soft = 38 } = {}) {
  let cur = 0, target = 0, raf = 0, last = 0, range = 1;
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
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  addEventListener("scroll", () => {
    const next = goal();
    // Native wheel/touch inertia drives the page. Never replay skipped scenes after a jump.
    if (next === target) return;
    const jump = Math.abs(next - target) * range > innerHeight;
    target = next;
    if (jump || calm) cur = target;
    kick();
  }, { passive: true });
  const redraw = () => {
    measure?.();
    cur = target = goal();
    if (draw(cur, performance.now())) kick();
  };
  addEventListener("resize", redraw);
  motion.addEventListener("change", redraw);
  redraw();
  return { redraw, kick };
}

/* The bar over the page: takes the ink and the colour of the section passing under it. data-bar: light | dark | cover (the home hero). */
const COVER = [["dark", "#dba63a"], ["light", "#c52c5e"], ["light", "#d2590c"]], under = $$("[data-bar]");
const bar = () => {
  const s = under.find((x) => { const r = x.getBoundingClientRect(); return r.top <= 27 && r.bottom > 27; }) ?? under[0]; if (!s) return;
  const root = document.documentElement;
  root.toggleAttribute("data-top", scrollY < 6 || (s.matches(".story,.show.live") && s.getBoundingClientRect().bottom > innerHeight)); // the pinned story keeps the space under the bar empty and recolours itself
  const split = s.dataset.page === "split";
  const [ink, bg] = s.dataset.bar === "cover" ? COVER[s.dataset.cover] : [s.dataset.bar, s.dataset.page ?? getComputedStyle(s).backgroundColor];
  const page = bg === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.body).backgroundColor : bg;
  if (bar.was === ink + page) return;
  bar.was = ink + page; root.dataset.bar = ink; root.style.setProperty("--page", split ? "var(--d)" : page);
};
addEventListener("scroll", bar, { passive: true }); addEventListener("resize", bar);
for (const s of under) new MutationObserver(bar).observe(s, { attributeFilter: ["data-bar", "data-cover", "data-page"] });
bar();
// under the footer Safari's toolbar shows the page itself, so the page takes the footer's colour
for (const f of $$(".ftr")) new IntersectionObserver(([e]) => { document.documentElement.toggleAttribute("data-end", e.isIntersecting); }).observe(f);

/* Safari on an iPhone fills the strips under the clock and under its toolbar with the colour of whatever is fixed or pinned at that edge, keeps the first colour it met and
   looks again only when the element is another one. So each edge has a thin line in the colour of the scene there, and a new line replaces it when that colour changes. */
const edges = () => {
  const home = document.documentElement, parts = $$("[data-bar]:not(html),.ftr"), seen = {}, lines = {}, again = {}; let timer = 0, rest = 0;
  const colour = (s, top) => {
    const own = getComputedStyle(s), of = (name) => own.getPropertyValue(name).trim();
    if (s.matches(".hero")) return top ? COVER[s.dataset.cover][1] : of("--edge") || COVER[s.dataset.cover][1];
    if (s.matches(".story")) return { cream: "#fef7f0", end: of("--d"), split: of("--d") }[s.dataset.under] ?? of("--c");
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
  for (const s of parts) watch.observe(s, { attributeFilter: ["data-cover", "data-under", "data-page", "style", "class"] });
  watch.observe(home, { attributeFilter: ["style"] });
  watch.observe(document.body, { subtree: true, attributeFilter: ["open"] });
  paint();
};
if (CSS.supports("-webkit-touch-callout", "none")) edges();

const PHONE = ["+998", "90", "694", "67", "69"];
const CONTACTS = [
  { icon: "telegram", word: "Telegram", hint: "@Akbar02Work", copy: "@Akbar02Work", open: "https://t.me/Akbar02Work", go: tr("Открыть Telegram") },
  { icon: "mail", word: tr("Почта"), hint: "Akbar02work@gmail.com", copy: "Akbar02work@gmail.com", open: "mailto:akbar02work@gmail.com", go: tr("Написать письмо") },
  { icon: "phone", word: tr("Телефон"), hint: tr("Показать номер"), copy: PHONE.join(""), shown: PHONE.join(" "), open: `tel:${PHONE.join("")}`, go: tr("Позвонить") },
  { icon: "linkedin", word: "LinkedIn", hint: "in/akbar02work", copy: "https://www.linkedin.com/in/akbar02work", open: "https://www.linkedin.com/in/akbar02work", go: tr("Открыть LinkedIn") },
  { icon: "github", word: "GitHub", hint: "Akbar02Work", copy: "https://github.com/Akbar02Work", open: "https://github.com/Akbar02Work", go: tr("Открыть GitHub") },
];

async function toClipboard(text, host) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked: use the legacy path below */ }
  const t = document.createElement("textarea");
  t.value = text; t.className = "sr"; host.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  t.remove();
  return ok;
}

/* The stripes make room for the one under the pointer. Nothing is laid out again on the way: every stripe is as tall as it can get and slides over the one above, its text is drawn large and scaled down. Springs carry them, so a quick sweep of the pointer flows instead of starting over. */
const OPEN = 2.2, HELD = 1.9;
function stripes(root, rows) {
  const S = rows.map((li) => ({ li, box: $(".strip", li), word: $(".wd", li), ok: $(".ok span", li), hint: $(".v", li), tip: $(".tip", li), w: 1, v: 0 }));
  let H = 0, tall = 0, font = 1, cap = 1, share = 0.78, hot = null, raf = 0, last = 0;
  const goal = ({ li }) => (li === hot ? OPEN : li.matches(".copied,.done") ? HELD : 1);
  const paint = () => {
    const sum = S.reduce((a, s) => a + s.w, 0);
    let y = 0;
    for (const s of S) {
      const h = (s.w / sum) * H, up = (h - tall) / 2, k = Math.min(h * share, cap) / font, t = clamp((s.w - 1) / (OPEN - 1)), aside = t * 0.12 * font * k;
      const off = span(t, 0.1, 0.5), on = span(t, 0.4, 0.85); // the address gives way to "Copy" exactly as far as the stripe has opened
      s.li.style.transform = `translate3d(0,${y}px,0)`;
      s.box.style.transform = `translate3d(0,${up}px,0)`;
      s.word.style.transform = `translate3d(${aside}px,0,0) scale(${k})`;
      s.ok.style.translate = `0 ${up}px`; s.ok.style.scale = k;
      s.hint.style.opacity = 1 - off; s.hint.style.transform = `translate3d(0,${-off * 40}%,0)`;
      s.tip.style.opacity = on; s.tip.style.transform = `translate3d(0,${(1 - on) * 40}%,0)`;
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
    share = innerWidth > 760 ? 0.78 : 0.72; cap = innerWidth > 760 ? Infinity : innerWidth * 0.13; font = Math.min(tall * share, cap);
    paint();
  }).observe(root);
  return { kick, rest() { hot = null; for (const s of S) { s.w = 1; s.v = 0; } if (H) paint(); } };
}

/** Contact rows: the first press copies, later presses open; both actions stay visible after the first one. */
export function board(root) {
  const live = document.createElement("p");
  live.className = "sr"; live.setAttribute("role", "status");
  let session = 0;
  const rows = CONTACTS.map((c) => {
    const li = document.createElement("li"), out = c.open.startsWith("http") ? ' target="_blank" rel="noreferrer"' : "";
    li.innerHTML = `<div class="strip"><button class="main"><span class="wd"><i data-i="${c.icon}"></i>${c.word}</span><span class="hd"><span class="v">${c.hint}</span><span class="tip">${tr("Скопировать")}</span></span></button>
      <div class="acts" inert><button class="again">${tr("Скопировать")}</button><a href="${c.open}"${out}>${c.go}</a></div></div><div class="ok" aria-hidden="true"><span>${tr("Скопировано")}</span></div>`;
    const main = $(".main", li), acts = $(".acts", li), link = $("a", acts), okBox = $(".ok", li);
    let timer = 0;
    const copy = async (e) => {
      const r = li.getBoundingClientRect(), x = e.detail ? e.clientX - r.left : r.width / 2, y = e.detail ? e.clientY - r.top : r.height / 2;
      const id = session;
      const good = await toClipboard(c.copy, li);
      if (id !== session) return;
      okBox.classList.toggle("success", good);
      $("span", okBox).textContent = tr(good ? "Скопировано" : "Не вышло");
      live.textContent = good ? `${c.word}: ${tr("скопировано")}` : `${c.word}: ${tr("не удалось скопировать")}, ${c.shown ?? c.copy}`;
      if (c.shown) $(".v", li).textContent = c.shown;
      li.style.setProperty("--x", `${x}px`); li.style.setProperty("--y", `${y}px`);
      li.classList.add("copied"); move.kick();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (id !== session) return;
        li.classList.remove("copied");
        for (const o of rows) if (o !== li) { o.classList.remove("done"); $(".acts", o).inert = true; }
        li.classList.add("done"); acts.inert = false; move.kick();
      }, calm ? 700 : 1050);
    };
    main.onclick = (e) => { if (li.classList.contains("copied")) return; if (li.classList.contains("done")) link.click(); else copy(e); };
    $(".again", acts).onclick = copy;
    return li;
  });
  root.classList.add("board");
  root.append(...rows);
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
let curtain = [], reveal = [];
const shut = () => {
  if (calm || !curtain.length) { dlg.close(); return; }
  for (const a of curtain) { a.updatePlaybackRate(-5 / 3); a.play(); }
  curtain[0].onfinish = () => dlg.close();
};
$(".x", dlg).onclick = shut;
dlg.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
for (const b of $$("[data-contact]")) b.addEventListener("click", () => {
  for (const l of lines) { l.classList.remove("done", "copied"); $(".acts", l).inert = true; }
  lines.rest();
  dlg.showModal();
  document.documentElement.style.overflow = "hidden";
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
dlg.addEventListener("close", () => {
  document.documentElement.style.overflow = "";
  for (const a of [...curtain, ...reveal]) a.cancel();
  curtain = []; reveal = [];
});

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
