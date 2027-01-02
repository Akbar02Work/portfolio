import { $, $$, board, calm, clamp, ease, enhance, lerp, lookUp, warmTitle, motion, out, scrub, span, toTop, travel, onPause, paused } from "./core.js";
import { tr } from "./lang.js";

const XC = '900 100px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
const HELLO = [
  ["Hola!", "испанский"], ["Bonjour!", "французский"], ["안녕!", "корейский"], ["Ciao!", "итальянский"], ["Hallo!", "немецкий"], ["Olá!", "португальский"], ["Merhaba!", "турецкий"], ["Hello!", "английский"], ["Привет!", "русский"],
  ["こんにちは!", "японский"], ["Salom!", "узбекский"], ["Cześć!", "польский"], ["你好!", "китайский"], ["Прывітанне!", "белорусский"], ["Γεια!", "греческий"], ["नमस्ते!", "хинди"], ["Hej!", "шведский"], ["გამარჯობა!", "грузинский"],
  ["مرحبا!", "арабский"], ["Сәлем!", "казахский"], ["Ahoj!", "чешский"], ["Xin chào!", "вьетнамский"], ["Բարև!", "армянский"], ["Hei!", "финский"], ["สวัสดี!", "тайский"], ["Szia!", "венгерский"], ["שלום!", "иврит"], ["Jambo!", "суахили"],
];
const POSES = ["img/lumi-main.webp", "img/lumi-cool.webp"];
const letters = (el, text) => { el.replaceChildren(...[...text].map((c) => { const s = document.createElement("span"); s.textContent = c; s.ariaHidden = "true"; return s; })); return [...el.children]; };
const underBar = () => Math.max(54, $(".nav").offsetHeight - 8); // the bar grows on large screens
const split = (el) => { el.setAttribute("aria-label", el.textContent); return letters(el, el.textContent); };
const landscape = matchMedia("(min-width:540px) and (max-height:550px)");
let returnTrip;
const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;

const greet = (el, n) => { const [word, lang] = HELLO[n % HELLO.length]; el.innerHTML = `<bdi${/[а-яё]/i.test(word) ? ' lang="ru"' : ""}>${word}</bdi><small>${tr(lang)}</small>`; el.classList.add("on"); clearTimeout(el.off); el.off = setTimeout(() => el.classList.remove("on"), 1900); };

/* ---------- Cover ---------- */
const hero = $(".hero"), box = $(".name"), word = $(".word"), portrait = $(".man img");

/* The name fills the line: its letters grow from the baseline and lean gently towards the pointer. No letter gets wider than half as much again, a longer line leaves room on both sides. */
const WIDEST = 1.5;
let L;
const pen = document.createElement("canvas").getContext("2d");
let baseline = 0.7, base = 0, sum = 0, px = null, raf = 0, last = 0, t0 = 0, shift = 0, width = 0, left = 0;
const measure = () => {
  if (!L) return;
  const H = hero.clientHeight, tall = Math.min(H * (landscape.matches ? 0.46 : innerWidth > 1000 ? 0.64 : 0.46), innerWidth * 0.84);
  pen.font = XC;
  const face = pen.measureText("A"); // where the letters stand inside a line of .78em
  baseline = ((78 - (face.fontBoundingBoxAscent + face.fontBoundingBoxDescent)) / 2 + face.fontBoundingBoxAscent) / 100;
  word.style.fontSize = "100px";
  const size = Math.min(tall, (box.clientWidth / L.reduce((s, l) => s + l.el.offsetWidth, 0)) * 100);
  word.style.fontSize = `${size}px`; base = size * baseline;
  for (const l of L) l.w = l.el.offsetWidth;
  sum = L.reduce((s, l) => s + l.w, 0);
  width = Math.min(box.clientWidth, sum * WIDEST); left = (box.clientWidth - width) / 2;
};
const frame = (now) => {
  const dt = Math.min(50, now - last || 16), soft = calm ? 1 : 1 - Math.exp(-dt / 190);
  last = now;
  let busy = false, x = 0, total = 0;
  for (const l of L) {
    const mid = (x + l.w / 2) / sum;
    x += l.w;
    const goal = px !== null ? 1 + 0.42 * Math.exp(-(((mid - px) / 0.17) ** 2)) : 1;
    l.a += (goal - l.a) * soft; l.b += (l.a - l.b) * soft; // two stages: eases in and out, never overshoots
    if (Math.abs(goal - l.b) > 0.0006) busy = true;
    total += l.w * l.b;
  }
  x = left;
  L.forEach((l, i) => {
    const t = calm ? 1 : clamp((now - t0 - i * 50) / 1200), s = 1 - (1 - t) ** 5, k = (l.b * width) / total;
    if (t < 1) busy = true;
    l.el.style.opacity = span(s, 0.03, 0.22); // never a thin dash
    l.el.style.visibility = "visible";
    l.el.style.transform = `translate3d(${x}px,${(1 - s) * base}px,0) scale(${k},${s})`;
    x += l.w * k;
  });
  const s = px === null ? 0 : (px - 0.5) * 22;
  shift = calm ? 0 : shift + (s - shift) * soft * 0.6;
  if (Math.abs(s - shift) > 0.1) busy = true;
  portrait.style.translate = `${shift.toFixed(2)}px 0`;
  raf = busy ? requestAnimationFrame(frame) : 0;
};
const go = () => { if (seen && t0 && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

/* The verbs keep turning over letter by letter for as long as the cover is on screen. */
const VERBS = ["придумываю", "рисую", "пишу", "ломаю", "чиню", "довожу до ума"].map(tr);
const visible = () => !paused() && !$(".veil");
let seen = true, verb = 0, timer = 0;
const vb = $(".vb");
const write = (value) => {
  const line = document.createElement("i");
  for (const letter of value) {
    const s = document.createElement("s");
    s.textContent = letter; line.append(s);
  }
  vb.append(line);
  return line;
};
const cycle = () => {
  const old = vb.lastElementChild;
  verb = (verb + 1) % VERBS.length;
  const line = write(VERBS[verb]);
  const roll = { duration: 1050, easing: "cubic-bezier(.72,0,.16,1)", fill: "both" };
  for (const item of [old, line]) [...item.children].forEach((s, k) => {
    s.animate({ transform: item === old ? ["none", "translateY(-115%)"] : ["translateY(115%)", "none"] }, { ...roll, delay: k * 28 });
  });
  timer = setTimeout(() => { old.remove(); cycle(); }, verb === VERBS.length - 1 ? 3600 : 2150);
};
const verbs = () => {
  clearTimeout(timer);
  if (!t0) return;
  vb.replaceChildren();
  write(calm ? VERBS.at(-1) : VERBS[verb]);
  if (seen && !calm && !hero.matches(":focus-within")) timer = setTimeout(cycle, 2600);
};
hero.addEventListener("focusin", () => verbs());
hero.addEventListener("focusout", () => queueMicrotask(verbs));

$(".cv").addEventListener("click", (e) => { const c = e.currentTarget; c.classList.add("go"); setTimeout(() => c.classList.remove("go"), 2400); });
window.cover = document.fonts.load(XC, "Akbar AI").catch(() => {}).then(() => {
  if (!pen) return;
  L = letters(word, word.textContent).map((el) => ({ el, w: 0, a: 1, b: 1 }));
  hero.dataset.ready = "";
  measure();
  t0 = performance.now() + 60;
  verbs();
  go();
});
new ResizeObserver(() => { measure(); go(); }).observe(hero);
motion.addEventListener("change", () => {
  px = null;
  verbs();
  go();
});
if (fine) {
  hero.addEventListener("pointermove", (e) => { if (!calm && width) { px = (e.clientX - box.offsetLeft - left) / width; go(); } });
  hero.addEventListener("pointerleave", () => { px = null; go(); });

  // Tilt the card independently of its scroll transform. The fan moves as one stack.
  for (const card of $$(".cards>li,.vn .st")) {
    let raf = 0;
    const reset = () => {
      cancelAnimationFrame(raf);
      card.style.removeProperty("--tilt-x"); card.style.removeProperty("--tilt-y");
    };
    card.addEventListener("pointermove", (e) => {
      if (calm || e.pointerType !== "mouse" || innerWidth <= 1000) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--tilt-x", (0.5 - (e.clientY - r.top) / r.height) * 6 + "deg");
        card.style.setProperty("--tilt-y", ((e.clientX - r.left) / r.width - 0.5) * 8 + "deg");
      });
    });
    card.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
  }
}

/* Nothing on the cover says that the page goes on. Whoever lingers there is shown it once: a mouse with a turning wheel, on a touch screen a finger that swipes. */
setTimeout(() => {
  const KEY = "studio-nudge";
  try { if (sessionStorage.getItem(KEY)) return; } catch { return; }
  if (calm || scrollY > 8 || !visible()) return;
  try { sessionStorage.setItem(KEY, "1"); } catch { return; }
  const nudge = document.createElement("span");
  nudge.className = `nudge ${fine ? "wheel" : "swipe"}`; nudge.ariaHidden = "true";
  nudge.innerHTML = fine
    ? '<svg viewBox="0 0 40 84"><rect x="3" y="3" width="34" height="56" rx="17"/><path class="move" d="M20 16v9"/><path class="move" d="m11 68 9 9 9-9"/></svg>'
    : '<svg class="move" viewBox="0 0 24 24"><path d="M22 14a8 8 0 0 1-8 8h-2c-2.8 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 1 2 2 0 0 1 4 1 2 2 0 0 1 4 0z"/><path d="M10 9v2M14 10v1M18 11v1"/></svg>';
  const gone = () => { nudge.remove(); removeEventListener("scroll", gone); };
  nudge.addEventListener("animationend", (e) => { if (e.target === nudge) gone(); });
  addEventListener("scroll", gone, { passive: true });
  hero.append(nudge);
}, 3200);

// The "Soon" stickers fall on their tiles when the caption comes into view.
for (const cap of $$(".cap")) {
  cap.classList.add("wait");
  new IntersectionObserver(([e]) => { cap.classList.toggle("wait", !e.isIntersecting); cap.classList.toggle("fell", e.isIntersecting); }, { threshold: 0.6 }).observe(cap);
}

// A covered or offscreen scene must not keep scheduling timers and WebGL draws.
function whileVisible(el, change, signal) {
  let inView = false, active;
  const sync = () => {
    const next = inView && visible();
    if (active !== next) { active = next; change(next); }
  };
  const view = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }, { rootMargin: "-2px 0px" });
  view.observe(el);
  onPause(sync, signal);
  signal?.addEventListener("abort", () => view.disconnect());
}
whileVisible(hero, (active) => {
  if (active === seen) return;
  seen = active;
  if (!active) {
    px = null; clearTimeout(timer);
    cancelAnimationFrame(raf); raf = 0;
  } else if (t0) {
    verbs(); go();
  }
});

/* The finished note slides over the one that is still being written, then its parts settle one after another. */
const BANDS = [[0, 0.105], [0.105, 0.18], [0.18, 0.317], [0.317, 0.52], [0.52, 1]], MARKS = [[0.352, 0.404, 0.455], [0.088, 0.433, 0.31]];
const develop = (phone) => {
  const [rec, note] = $$("img", phone), page = document.createElement("div");
  page.className = "pg";
  note.replaceWith(page);
  // Cloning a detached image with a src can start a request before loading="lazy" takes effect.
  const src = note.getAttribute("src");
  note.removeAttribute("src");
  const bands = BANDS.map(([a, b], i) => {
    const n = note.cloneNode();
    if (i) n.alt = "";
    n.setAttribute("src", src);
    n.style.clipPath = `inset(${a * 100}% 0 ${(1 - b) * 100}%)`;
    page.append(n);
    return n;
  });
  const marks = MARKS.map(([x, y, w]) => { const m = document.createElement("i"); m.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%`; page.append(m); return m; });
  let previous;
  return (t) => {
    if (t === previous) return;
    previous = t;
    const up = ease(span(t, 0, 0.52));
    rec.style.transform = `translateY(${-10 * up}%) scale(${1 - 0.1 * up})`; rec.style.opacity = 1 - 0.55 * up;
    page.style.visibility = t > 0 ? "visible" : "hidden";
    page.style.transform = `translateY(${(1 - up) * 101}%)`; // its rounded corners end up under the status bar
    bands.forEach((b, i) => { const k = i ? out(span(t, 0.24 + i * 0.075, 0.6 + i * 0.075)) : 1; b.style.transform = `translateY(${(1 - k) * 16}%)`; b.style.opacity = k; });
    marks.forEach((m, i) => { m.style.transform = `scaleX(${ease(span(t, 0.78 + i * 0.08, 0.92 + i * 0.08))})`; });
  };
};

// The phones of the home page stay facing the viewer. Only the project page turns them around.
const preview = { lazy: true, frontOnly: true };

/* ---------- AI Voice Notes: the title sounds by itself, one short scroll settles it ---------- */
// A separate module entry waits for body.js before native fragment navigation.
// A failed import keeps this card short without blocking the other home scenes.
export function startFan(frameBudget, phone) {
  enhance(".vn", (signal) => {
    const sec = $(".vn"), title = $(".vn h2"), L = split(title), U = $$(".fan .u");
    // On touch screens share one full-size phone's pixel allowance across the fan.
    const budget = frameBudget(), maxPixels = matchMedia("(pointer:coarse)").matches ? 6.5e6 / U.length : undefined;
    const F = U.map((u) => phone($(".phone", u), { ...preview, budget, maxPixels, signal })), reveal = develop(U[1]);
    let p = 0, live = false, id = 0, w = 1, tall = 1, titleY = 0, scale = 1, center = 0;
    // The title enters a viewport before the phones. Warm one shell per idle period.
    const pending = [F[1], F[0], F[2]];
    const screens = $$(".fan img[data-screen]", sec);
    const prepare = () => {
      if (!screens.length) return;
      // On a fragment jump the observer can fire before the smoothed draw.
      const progress = -sec.getBoundingClientRect().top / Math.max(1, sec.offsetHeight - innerHeight);
      const target = U[1].querySelector(progress > 0.6 ? ".pg img" : "img[data-screen]");
      // Reuse the format already decoded by the cover. Keep WebP as the
      // no-script fallback and for browsers that did not select AVIF.
      if (portrait.naturalWidth && portrait.currentSrc.endsWith(".avif")) {
        for (const img of screens) {
          img.dataset.screen = img.dataset.screen.replace(".webp", ".avif");
          img.src = img.getAttribute("src").replace(".webp", ".avif");
        }
      }
      for (const img of screens) {
        if (img.src !== target.src) continue;
        img.fetchPriority = "high";
        img.loading = "eager";
      }
      // Give the centre a head start, but never block the sides on a stalled request.
      const rest = screens.filter((img) => img.loading === "lazy");
      const open = () => {
        if (!signal.aborted) for (const img of rest) img.loading = "eager";
      };
      const timer = setTimeout(open, 800);
      const done = () => { clearTimeout(timer); open(); };
      target.decode().then(done, done);
      screens.length = 0;
    };
    let queued = false;
    const schedule = () => {
      if (queued || !live || !pending.length) return;
      // On the way to the top the CSS frames suffice. If the user stops here,
      // the same signal resumes loading without another scroll.
      if (returnTrip && !returnTrip.aborted) {
        returnTrip.addEventListener("abort", schedule, { once: true });
        return;
      }
      queued = true;
      const next = () => {
        queued = false;
        if (!live) return;
        pending.shift().wake();
        schedule();
      };
      if (window.requestIdleCallback) requestIdleCallback(next, { timeout: 350 });
      else setTimeout(next, 60);
    };
    const wave = (now) => {
      const quiet = calm ? 1 : ease(span(p, 0.02, 0.24)), t = now / 1000;
      L.forEach((s, i) => {
        const v = 0.3 + 0.95 * Math.abs(Math.sin(t * 2.1 + i * 0.85) * Math.sin(t * 1.3 + i * 0.37));
        s.style.transform = `scaleY(${lerp(v, 1, quiet)})`;
      });
      id = live && quiet < 1 && !calm ? requestAnimationFrame(wave) : 0;
    };
    whileVisible(sec, (active) => {
      live = active;
      if (live) { prepare(); schedule(); id ||= requestAnimationFrame(wave); }
      else { cancelAnimationFrame(id); id = 0; }
    }, signal);
    scrub(sec, (v, now) => {
      if (calm) v = v < 0.26 ? 0 : v < 0.65 ? 0.6 : 1;
      const moving = p < 0.24 || v < 0.24;
      p = v;
      if (live && moving && !calm) id ||= requestAnimationFrame(wave);
      if (calm && moving) L.forEach((s) => s.style.removeProperty("transform"));
      const side = landscape.matches, wide = innerWidth > 1000 && !side, lift = ease(span(p, 0.1, 0.42)), fan = out(span(p, 0.4, 0.78));
      title.style.transform = `translateX(${side ? -lift * innerWidth * 0.28 : 0}px) translateY(${lift * titleY}px) scale(${lerp(1, scale, lift)})`;
      // They come up half turned, showing the metal side, and open like a fan; the outer two keep a side to you.
      F.forEach((f, i) => {
        const k = i - 1, up = out(span(p, k ? 0.24 : 0.1, k ? 0.62 : 0.52));
        f.pose({ x: (k * (wide ? 0.78 : 0.5) * w + (side ? innerWidth * 0.19 : wide ? 0.12 * w : 0)) * fan, y: center + (1 - up) * 1.1 * tall, s: k ? 0.86 : 1, rx: (1 - up) * 16, ry: k ? -k * lerp(4, 24, fan) : (1 - up) * -34, rz: k * 8 * fan }, now);
      });
      reveal(span(p, 0.6, 0.97));
    }, { signal, measure: () => {
      for (const f of F) f.size();
      const r = $(".phone", U[1]), side = landscape.matches;
      const h = r.offsetHeight;
      w = r.offsetWidth; tall = U[1].clientHeight;
      // Leave room for the fixed nav, then fit the title above the phones or beside them.
      const bottom = innerWidth > 1000 || side ? tall - 20 : $(".cap", sec).offsetTop - 18;
      const top = side ? 62 : bottom - h;
      const font = parseFloat(getComputedStyle(title).fontSize);
      const roof = innerWidth > 1000 ? $(".nav").offsetHeight + 36 : 74; // the bar and the strip where it melts
      const slack = Math.max(0, top - roof - font * 0.78);
      center = (top + bottom - tall) / 2 - (side ? 0 : slack * 0.25);
      titleY = side ? 66 - tall * 0.4 : (roof - 10 + top - tall) / 2 - slack * 0.12;
      scale = side ? 0.4 : Math.min(1, Math.max(40, top - roof) / (font * 0.78));
    } });
  });
}

/* ---------- Lumingo: she hops along the name, every letter answers in its own language ---------- */
enhance(".lu", (signal) => {
  const sec = $(".lu"), h2 = $(".lu h2"), L = split(h2), cat = $(".lu .cat"), img = $("img", cat), hey = $(".hi", cat), cards = $$(".cards>li"), hours = $(".hrs b"), why = $$(".why button"), todo = $(".todo"), tasks = $$("button", todo);
  let P = [], tops = [], catWidth = 0, kick = 0, p = 0, said = -1, flip = false, picked = false, begun = false;
  // The first task is ticked off for you on arrival, the rest are yours.
  const tick = (b, on) => b.setAttribute("aria-pressed", String(on));
  for (const b of tasks) b.onclick = () => tick(b, b.getAttribute("aria-pressed") !== "true");
  // Another goal gives another task for today.
  const TASKS = [["Заказать еду в кафе", "12 новых фраз", "Quiero или quisiera", "Диалог в кафе"], ["Рассказать о себе команде", "10 новых фраз", "Soy или estoy", "Диалог на созвоне"], ["Спросить дорогу", "9 новых фраз", "Está или hay", "Диалог на улице"], ["Описать картинку", "14 новых фраз", "Fue или era", "Рассказ на минуту"]].map((t) => t.map(tr));
  why.forEach((b, i) => { b.onclick = () => {
    picked = true;
    why.forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    if ($("b", todo).textContent !== TASKS[i][0]) tasks.forEach((t, j) => tick(t, begun && !j));
    [...$$("b", todo), ...$$(".tx", todo)].forEach((el, j) => {
      if (el.textContent === TASKS[i][j]) return;
      el.textContent = TASKS[i][j];
      if (!calm) (j ? el.parentElement : el).animate({ transform: ["translateY(70%)", "none"], opacity: [0, 1] }, { duration: 600, delay: j * 70, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    });
  }; });
  /* On small screens the cards land in one pile. `order` runs from the bottom card to the top one, `landed` counts those already in the pile. */
  let stacked = false, landed = -1, order = [0, 1, 2];
  const settle = () => cards.forEach((card, i) => { card.style.setProperty("--slot", order.indexOf(i)); card.classList.toggle("top", order[Math.max(0, landed - 1)] === i); });
  const raise = (i) => {
    const from = order.indexOf(i), to = landed - 1, card = cards[i];
    if (!stacked || from >= to) return false;
    order.splice(to, 0, ...order.splice(from, 1));
    settle();
    // It slides out from under the others and comes back on top of them.
    const peek = parseFloat(getComputedStyle(card.parentElement).getPropertyValue("--peek")), aside = `62% ${((from + to) / 2) * peek}px`;
    if (!calm) card.animate([{ translate: `0 ${from * peek}px`, zIndex: from, easing: "cubic-bezier(.3,0,.4,1)" }, { translate: aside, zIndex: from, offset: 0.42 }, { translate: aside, zIndex: to, offset: 0.42, easing: "cubic-bezier(.3,0,.1,1)" }, { translate: `0 ${to * peek}px`, zIndex: to }], { duration: 560 });
    return true;
  };
  cards.forEach((card, i) => {
    card.addEventListener("click", (e) => { if (raise(i)) { e.preventDefault(); e.stopPropagation(); } }, true);
    card.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) raise(i); });
  });
  const c = document.createElement("canvas").getContext("2d");
  const build = () => {
    const fs = parseFloat(getComputedStyle(h2).fontSize), o = h2.offsetTop;
    c.font = `900 ${fs}px ${getComputedStyle(h2).fontFamily}`;
    tops = L.map((s) => { const m = c.measureText(s.textContent), base = (fs - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent; return [o + base - m.actualBoundingBoxAscent, m.actualBoundingBoxAscent]; });
    catWidth = cat.offsetWidth;
    P = [[-catWidth, o + fs * 0.4], ...L.map((s, i) => [s.offsetLeft + s.offsetWidth / 2, tops[i][0]])];
    const card = cards[2], list = card.parentElement;
    stacked = getComputedStyle(list).display === "grid";
    const front = stacked ? 2 * parseFloat(getComputedStyle(list).getPropertyValue("--peek")) : 0;
    const left = list.offsetLeft - list.offsetWidth / 2;
    P.push([left + card.offsetLeft + card.offsetWidth * (stacked ? 0.84 : 0.8), list.offsetTop + card.offsetTop + front + 4]);
  };
  const draw = (v) => {
    p = calm ? 1 : v;
    const n = P.length - 1, u = span(p, 0, 0.8) * n, j = Math.min(n - 1, Math.floor(u)), f = u >= n ? 1 : u - j;
    const m = clamp((f - 0.22) / 0.78), a = P[j], b = P[j + 1], w = catWidth, H = innerHeight; // sits 22% of a step, then flies
    const dip = j > 0 ? Math.sin(clamp(f / 0.22) * Math.PI) * 0.26 : 0;
    L.forEach((s, i) => {
      const lit = clamp(u - i - 0.86, 0, 0.14) / 0.14;
      s.style.color = `color-mix(in srgb, var(--lit) ${Math.round(lit * 100)}%, var(--unlit))`;
      s.style.transform = `scale(${i === j - 1 ? 1 + dip * 0.16 : 1},${i === j - 1 ? 1 - dip : 1})`;
    });
    const sink = j > 0 && j <= L.length ? dip * tops[j - 1][1] : 0, x = lerp(a[0], b[0], m) - w / 2;
    const base = lerp(a[1], b[1], m) - w * 0.86 + sink;
    const bar = underBar(), roof = stacked ? 74 : bar; // under the bar; on small screens the bubble rises above her head and needs room as well
    // In the air the bubble above her head stays clear of the bar too.
    const y = Math.max(roof, base - Math.sin(m * Math.PI) * clamp(base - (stacked ? roof : bar + 78), 0, H * 0.13));
    cat.style.transform = `translate(${x}px,${y}px) rotate(${j === n - 1 ? m * 360 : Math.sin(m * Math.PI) * (stacked ? 5 : 14)}deg) scale(${1 + dip * 0.3},${1 - dip * 0.5})`;
    hey.classList.toggle("fl", x > innerWidth * (innerWidth > 1000 ? 0.7 : 0.44));
    const word = f >= 1 ? n : j;
    flip = j === n - 1 && m > 0 && f < 1;
    if (flip) hey.classList.remove("on"); // no bubble during the flip
    if (word !== said) { said = word; if (word > 0 && (stacked ? word < n : y > 108)) greet(hey, word - 1); else hey.classList.remove("on"); }
    const done = u >= n - 0.02;
    if (kick !== +done) { kick = +done; img.src = POSES[+done]; }
    if (done && !begun) { begun = true; tick(tasks[0], true); }
    const ready = p > 0.3;
    if (!picked && why[0].ariaPressed !== String(ready)) why[0].ariaPressed = String(ready);
    // The first one comes at once, the last one is there before she lands on it.
    const rise = cards.map((_, i) => out(span(p, 0.03 + i * 0.24, 0.26 + i * 0.24))), inPile = rise.filter(Boolean).length;
    // The next card always lands on top, whatever was pulled out before it. A choice made at the end stays.
    if (landed !== inPile) { landed = inPile; order = [0, 1, 2]; settle(); }
    cards.forEach((card, i) => {
      const t = rise[i];
      card.style.transform = `translateY(${(1 - t) * 90}svh) rotate(${lerp(i % 2 ? 24 : -24, [-2, 1.5, -1][i], t)}deg)`;
      if (card.inert !== !t) card.inert = !t;
    });
    const h = ease(span(p, 0.38, 0.62)), sum = Math.round(lerp(10, 157, h)), count = String(sum);
    if (hours.textContent !== count) hours.textContent = count;
    cards[1].style.setProperty("--v", sum / 180); cards[1].classList.toggle("on", h > 0.97);
  };
  const { redraw } = scrub(sec, draw, { measure: build, signal });
  warmTitle(sec, h2, redraw, signal);
  lookUp(`700 20px ${getComputedStyle(hey).fontFamily}`, HELLO.map(([word]) => word));
  /* A press: she crouches, makes one full turn in the air, lands softly and only then speaks. A press during the flight does not restart it. */
  const LAND = 0.68, jump = (rise) => [ // rise: a share of her height
    { offset: 0, translate: "0 0", scale: "1 1", rotate: "0deg", easing: "ease-out" },
    { offset: 0.15, translate: "0 8%", scale: "1.08 .84", easing: "cubic-bezier(.2,.6,.4,1)" },
    { offset: 0.15, rotate: "0deg", easing: "cubic-bezier(.35,.2,.55,.95)" }, // the turn keeps its own pace, apart from the rise and the fall
    { offset: 0.42, translate: `0 ${-rise * 100}%`, scale: "1 1", easing: "cubic-bezier(.6,0,.8,.4)" },
    { offset: LAND, translate: "0 0", scale: ".96 1.05", rotate: "360deg", easing: "ease-out" },
    { offset: 0.78, translate: "0 6%", scale: "1.07 .88", easing: "ease-in-out" },
    { offset: 0.9, translate: "0 -1%", scale: ".99 1.02", easing: "ease-in-out" },
    { offset: 1, translate: "0 0", scale: "1 1", rotate: "360deg" },
  ];
  let k = 0, flying = false;
  cat.onclick = () => {
    if (flying) return;
    if (calm) { greet(hey, ++k + 2); return; }
    flying = true; hey.classList.remove("on");
    const duration = 820, spot = said;
    img.animate(jump(clamp((cat.getBoundingClientRect().top - underBar()) / catWidth, 0.3, 0.75)), { duration }); // not under the bar
    setTimeout(() => { flying = false; if (!flip && said === spot) greet(hey, ++k + 2); }, duration * LAND); // scrolled on meanwhile: the scene speaks for itself
  };
});

/* ---------- Bio: a phrase opens in place and takes the section into its colour ---------- */
enhance(".ab", (signal) => {
  const ab = $(".ab"), bio = $(".bio"), Q = $$(".q");
  const opened = []; // the last one gives the colour
  /* The closed text is centred once and its top stays there: whatever opens grows downwards and the page never has to move. */
  const center = () => {
    ab.style.alignItems = bio.style.marginTop = "";
    for (const q of opened) q.nextElementSibling.hidden = true;
    const top = bio.getBoundingClientRect().top - ab.getBoundingClientRect().top;
    for (const q of opened) q.nextElementSibling.hidden = false;
    ab.style.alignItems = "flex-start"; bio.style.marginTop = `${top}px`;
  };

  for (const q of Q) {
    q.setAttribute("role", "button");
    q.setAttribute("aria-expanded", "false");
    q.tabIndex = 0;
    const m = q.nextElementSibling;
    m.hidden = true;
    let i = 0;
    // The mark it begins with stays plain text: a box of its own could start a line without the word before it.
    m.innerHTML = m.textContent.replace(/^[,;.]|[^\s]+/g, (w) => (/^[,;.]$/.test(w) ? w : `<i style="--i:${i++}">${w}</i>`));
    q.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); q.click(); } };
    q.onclick = () => {
      const open = m.hidden;
      m.hidden = !open; q.setAttribute("aria-expanded", String(open));
      if (open) opened.push(q); else opened.splice(opened.indexOf(q), 1);
      bio.classList.add("used");
      ab.dataset.page = opened.at(-1)?.dataset.c ?? "var(--navy)";
      ab.style.backgroundColor = ab.dataset.page;
    };
  }
  center();
  document.fonts.ready.then(center);
  addEventListener("resize", center, { signal });
});

/* ---------- Footer: the headline makes room for the contact stripes ---------- */
enhance("footer", (signal) => {
  const f = $("footer"), h2 = $("footer h2"), L = split(h2), rows = board($(".rows"));
  let wordW, H, roof, gap, font, pad;
  const measure = () => {
    H = f.firstElementChild.clientHeight; pad = $(".base", f).offsetLeft;
    roof = innerWidth > 1000 ? $(".nav").offsetHeight + 12 : 54; // below the bar, where it has almost melted
    gap = $(".rows", f).offsetTop - roof;
    font = parseFloat(getComputedStyle(h2).fontSize);
    wordW = L.reduce((a, l) => a + l.offsetWidth, 0);
  };
  const { redraw } = scrub(f, (p) => {
    const t = ease(span(p, 0.06, 0.42)), wide = innerWidth > 1000, s = Math.min(wide ? 0.235 : 0.42, (gap - 10) / (font * 0.78)), W = innerWidth;
    h2.style.transform = `translate(${lerp(0, pad - ((W - wordW) / 2) * s, t)}px,${lerp(0, roof + gap / 2 - (H / 2) * s, t)}px) scale(${lerp(1, s, t)})`;
    rows.forEach((r, i) => { const q = 1 - (1 - span(p, 0.26 + i * 0.07, 0.7 + i * 0.07)) ** 3; r.style.translate = `${(i % 2 ? 101 : -101) * (1 - q)}% 0`; });
  }, { measure, soft: 60, signal });
  $(".rows", f).addEventListener("focusin", (e) => {
    if (!e.target.matches(":focus-visible")) return;
    const remaining = f.getBoundingClientRect().bottom - innerHeight;
    // After Back a previous focus can still be scrolling away from this exact position.
    scrollTo({ top: scrollY + remaining, behavior: "instant" });
    redraw();
  }, { signal });
  warmTitle(f, h2, redraw, signal, "Sofia Sans Extra Condensed");
  scrub(f, (p) => L.forEach((l, i) => { const t = out(span(p, 0.35 + i * 0.05, 0.7 + i * 0.05)); l.style.transform = `translateY(${(1 - t) * 60}%) scaleY(${lerp(0.15, 1, t)})`; l.style.transformOrigin = "50% 100%"; }), { enter: true, soft: 60, signal });
  $(".up", f).hidden = false;
  $(".up", f).onclick = () => {
    returnTrip = toTop();
  };
});

/* ---------- "About" is several scenes away: its colour rises over the page like the contact sheet and opens on the text ---------- */
{
  const link = $('.nav a[href="#about"]'), ab = $(".ab"), bio = $(".bio"), root = document.documentElement;
  let busy = false;
  link.onclick = async (e) => {
    if (calm || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // an ordinary link then
    e.preventDefault();
    if (busy) return;
    const top = ab.getBoundingClientRect().top;
    if (Math.abs(top) < innerHeight * 1.2) { travel(scrollY + top, 1000); return; } // next door: just roll there
    busy = true;
    const veil = document.createElement("div"), color = getComputedStyle(ab).backgroundColor, move = { duration: 950, easing: "cubic-bezier(.65,0,.12,1)", fill: "both" };
    veil.className = "veil"; veil.style.background = color; document.body.append(veil);
    const rise = veil.animate({ transform: ["translateY(100%)", "none"], borderRadius: ["44px 44px 0 0", "0"] }, move), shift = $("main").animate({ translate: ["0 0", "0 -24vh"] }, move);
    setTimeout(() => { root.dataset.bar = ab.dataset.bar; root.style.setProperty("--page", color); }, 560); // the colour has reached the bar
    await rise.finished.catch(() => {});
    shift.cancel();
    scrollTo({ top: scrollY + ab.getBoundingClientRect().top, behavior: "instant" });
    history.pushState(null, "", "#about");
    bio.animate({ transform: ["translateY(16vh)", "none"], opacity: [0, 1] }, { duration: 1100, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    requestAnimationFrame(() => requestAnimationFrame(() => { veil.remove(); busy = false; })); // the section below has the same colour by now
  };
}
