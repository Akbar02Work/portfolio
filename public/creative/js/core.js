// Shared helpers for the Studio version: scroll scrubbing and the contact dialog.
import { tr } from "./lang.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const out = (t) => 1 - (1 - t) ** 4;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Draw only on progress changes. Interactive scenes can kick the same loop and return true to keep it running. */
export function scrub(el, draw, { enter = false, measure } = {}) {
  let cur = 0, target = 0, raf = 0;
  const goal = () => {
    const r = el.getBoundingClientRect(), h = innerHeight;
    return clamp(enter ? (h - r.top) / Math.min(r.height, h) : -r.top / Math.max(1, r.height - h));
  };
  const step = (now) => {
    cur = calm || Math.abs(target - cur) < 0.0006 ? target : cur + (target - cur) * 0.17;
    const active = draw(cur, now);
    raf = active || cur !== target ? requestAnimationFrame(step) : 0;
  };
  const kick = () => { raf ||= requestAnimationFrame(step); };
  addEventListener("scroll", () => {
    target = goal();
    if (cur !== target) kick();
  }, { passive: true });
  const redraw = () => {
    measure?.();
    cur = target = goal();
    if (draw(cur, performance.now())) kick();
  };
  addEventListener("resize", redraw);
  redraw();
  return { redraw, kick };
}

/* The bar over the page: takes the ink and the colour of the section passing under it. data-bar: light | dark | cover (the home hero). */
const COVER = [["dark", "#dba63a"], ["light", "#c52c5e"], ["dark", "#f0761f"]], under = $$("[data-bar]");
const bar = () => {
  const s = under.find((x) => { const r = x.getBoundingClientRect(); return r.top <= 27 && r.bottom > 27; }) ?? under[0]; if (!s) return;
  const root = document.documentElement;
  const split = s.dataset.page === "split", own = s.dataset.page !== undefined; // a scene that recolours itself: blur alone
  const [ink, bg] = s.dataset.bar === "cover" ? COVER[s.dataset.cover] : [s.dataset.bar, s.dataset.page ?? getComputedStyle(s).backgroundColor];
  const page = bg === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.body).backgroundColor : bg;
  if (bar.was === ink + page) return;
  bar.was = ink + page; root.dataset.bar = ink; root.style.setProperty("--page", split ? "var(--d)" : page); root.style.setProperty("--tint", own ? "0%" : "50%");
};
addEventListener("scroll", bar, { passive: true }); addEventListener("resize", bar);
for (const s of under) new MutationObserver(bar).observe(s, { attributeFilter: ["data-bar", "data-cover", "data-page"] });
bar();

const PHONE = ["+998", "90", "694", "67", "69"];
const CONTACTS = [
  { word: "Telegram", hint: "@Akbar02Work", copy: "@Akbar02Work", open: "https://t.me/Akbar02Work", go: tr("Открыть Telegram") },
  { word: tr("Почта"), hint: "Akbar02work@gmail.com", copy: "Akbar02work@gmail.com", open: "mailto:akbar02work@gmail.com", go: tr("Написать письмо") },
  { word: tr("Телефон"), hint: tr("Показать номер"), copy: PHONE.join(""), shown: PHONE.join(" "), open: `tel:${PHONE.join("")}`, go: tr("Позвонить") },
  { word: "LinkedIn", hint: "in/akbar02work", copy: "https://www.linkedin.com/in/akbar02work", open: "https://www.linkedin.com/in/akbar02work", go: tr("Открыть LinkedIn") },
  { word: "GitHub", hint: "Akbar02Work", copy: "https://github.com/Akbar02Work", open: "https://github.com/Akbar02Work", go: tr("Открыть GitHub") },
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

/** Contact rows: the first press copies, later presses open; both actions stay visible after the first one. */
export function board(root) {
  const live = document.createElement("p");
  live.className = "sr"; live.setAttribute("role", "status");
  const rows = CONTACTS.map((c) => {
    const li = document.createElement("li"), out = c.open.startsWith("http") ? ' target="_blank" rel="noreferrer"' : "";
    li.innerHTML = `<button class="main"><span class="wd">${c.word}</span><span class="hd"><span class="v">${c.hint}</span><span class="tip">${tr("Скопировать")}</span></span></button>
      <div class="acts" inert><button class="again">${tr("Скопировать")}</button><a href="${c.open}"${out}>${c.go}</a></div><div class="ok" aria-hidden="true"><span>${tr("Скопировано")}</span></div>`;
    const main = $(".main", li), acts = $(".acts", li), link = $("a", acts), okBox = $(".ok", li);
    let timer = 0;
    const copy = async (e) => {
      const r = li.getBoundingClientRect(), x = e.detail ? e.clientX - r.left : r.width / 2, y = e.detail ? e.clientY - r.top : r.height / 2;
      const good = await toClipboard(c.copy, li);
      $("span", okBox).textContent = tr(good ? "Скопировано" : "Не вышло");
      live.textContent = good ? `${c.word}: ${tr("скопировано")}` : `${c.word}: ${tr("не удалось скопировать")}, ${c.shown ?? c.copy}`;
      if (c.shown) $(".v", li).textContent = c.shown;
      li.style.setProperty("--x", `${x}px`); li.style.setProperty("--y", `${y}px`);
      li.classList.add("copied");
      clearTimeout(timer);
      timer = setTimeout(() => {
        li.classList.remove("copied");
        for (const o of rows) if (o !== li) { o.classList.remove("done"); $(".acts", o).inert = true; }
        li.classList.add("done"); acts.inert = false;
      }, calm ? 700 : 1050);
    };
    main.onclick = (e) => { if (li.classList.contains("copied")) return; if (li.classList.contains("done")) link.click(); else copy(e); };
    $(".again", acts).onclick = copy;
    return li;
  });
  root.classList.add("board");
  root.append(...rows);
  root.after(live);
  return rows;
}

const dlg = document.createElement("dialog");
dlg.className = "ct";
dlg.setAttribute("aria-labelledby", "ct-h");
dlg.innerHTML = `<header><h2 id="ct-h">${tr("На связи")}</h2><button class="x"><span>${tr("Закрыть")}</span></button></header><ul></ul>`;
document.body.append(dlg);
const lines = board($("ul", dlg));
/* The sheet rises from the bottom edge like a curtain and pushes the page up; closing plays the same move back. */
let curtain = [];
const shut = () => {
  if (calm || !curtain.length) { dlg.close(); return; }
  for (const a of curtain) { a.updatePlaybackRate(-1.5); a.play(); }
  curtain[0].onfinish = () => dlg.close();
};
$(".x", dlg).onclick = shut;
dlg.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
for (const b of $$("[data-contact]")) b.addEventListener("click", () => {
  for (const l of lines) { l.classList.remove("done", "copied"); $(".acts", l).inert = true; }
  dlg.showModal();
  document.documentElement.style.overflow = "hidden";
  if (calm) return;
  const move = { duration: 1000, easing: "cubic-bezier(.65,0,.12,1)", fill: "both" };
  curtain = [
    dlg.animate({ transform: ["translateY(100%)", "none"], borderRadius: ["44px 44px 0 0", "0"] }, move),
    ...[...document.body.children].filter((el) => el !== dlg && el.offsetHeight).map((el) => el.animate({ translate: ["0 0", "0 -24vh"] }, move)),
  ];
  lines.forEach((l, i) => { for (const w of $$(".wd,.hd", l)) w.animate({ transform: ["translateY(130%)", "none"] }, { duration: 1000, delay: 380 + i * 70, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }); });
});
dlg.addEventListener("close", () => { document.documentElement.style.overflow = ""; for (const a of curtain) a.cancel(); curtain = []; });

/* Wheel and trackpad only say where to go. The page itself always travels at one pace, with a soft start and stop. */
if (!calm) {
  const PACE = 1.05, REACH = 0.55; // screens per second; how far ahead of the page a gesture may run
  let pos = 0, left = 0, speed = 0, raf = 0, last = 0;
  const step = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000), top = PACE * innerHeight, end = document.documentElement.scrollHeight - innerHeight;
    last = now;
    if (dlg.open || Math.abs(scrollY - pos) > 3) { raf = 0; left = speed = 0; return; } // the scrollbar, a key or a link took over
    speed += (clamp(left * 3.1, -top, top) - speed) * (1 - Math.exp(-dt / 0.08));
    const d = speed * dt, next = clamp(pos + d, 0, end);
    left -= d;
    if (next !== pos + d) left = speed = 0;
    pos = next;
    scrollTo({ top: pos, behavior: "instant" });
    raf = Math.abs(left) > 0.4 || Math.abs(speed) > 6 ? requestAnimationFrame(step) : 0;
  };
  addEventListener("wheel", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (dlg.open) return;
    const d = e.deltaY * [1, 34, innerHeight][e.deltaMode], reach = REACH * innerHeight;
    if (!raf) { pos = scrollY; left = speed = 0; last = performance.now(); raf = requestAnimationFrame(step); }
    if (d * left < 0) left = 0; // turning back answers at once
    left = clamp(left + d * 1.25, -reach, reach);
  }, { passive: false });
}
