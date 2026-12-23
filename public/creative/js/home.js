import { phone } from "./body.js";
import { $, $$, board, calm, clamp, ease, lerp, motion, out, scrub, span, travel } from "./core.js";
import { tr } from "./lang.js";

const XC = '900 100px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif';
const HELLO = [
  ["Hola!", "испанский"], ["Bonjour!", "французский"], ["안녕!", "корейский"], ["Ciao!", "итальянский"], ["Hallo!", "немецкий"], ["Olá!", "португальский"], ["Merhaba!", "турецкий"], ["Hello!", "английский"], ["Привет!", "русский"],
  ["こんにちは!", "японский"], ["Salom!", "узбекский"], ["Cześć!", "польский"], ["你好!", "китайский"], ["Прывітанне!", "белорусский"], ["Γεια!", "греческий"], ["नमस्ते!", "хинди"], ["Hej!", "шведский"], ["გამარჯობა!", "грузинский"],
  ["مرحبا!", "арабский"], ["Сәлем!", "казахский"], ["Ahoj!", "чешский"], ["Xin chào!", "вьетнамский"], ["Բարև!", "армянский"], ["Hei!", "финский"], ["สวัสดี!", "тайский"], ["Szia!", "венгерский"], ["שלום!", "иврит"], ["Jambo!", "суахили"],
];
const POSES = ["lumi-main", "lumi-wink", "lumi-cool", "lumi-support"].map((n) => `img/${n}.webp`);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const split = (el) => { el.append(...[...el.getAttribute("aria-label")].map((c) => { const s = document.createElement("span"); s.textContent = c; s.ariaHidden = "true"; return s; })); return [...el.children]; };
const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;

/* ---------- Cover ---------- */
const hero = $(".hero"), box = $(".name"), stage = $(".stage"), man = $(".man"), tabs = $$(".tabs button"), panes = $$(".pane");
let cover = 0, run = 0; // `run` cancels scenes of the cover that was left

/* Every word fills the line. Letters grow from the baseline, leave by folding into their top edge, and lean gently towards the pointer. s: height of a letter now, from: where the move began, low: 1 stands on the baseline, 0 hangs from the top. */
const words = $$(".word").map((el) => {
  const text = el.textContent;
  el.textContent = "";
  return { el, on: false, t0: 0, width: 0, L: [...text].map((ch) => { const s = document.createElement("span"); s.textContent = ch; el.append(s); return { el: s, w: 0, a: 1, b: 1, s: 0, from: 0, low: 1 }; }) };
});
const portrait = $("img", man);
const pen = document.createElement("canvas").getContext("2d");
let baseline = 0.7, px = null, raf = 0, last = 0, shift = 0, width = 0, left = 0;
const measure = () => {
  width = box.clientWidth; left = box.offsetLeft;
  const wide = innerWidth > 1000, tall = Math.min(innerHeight * (wide ? 0.64 : 0.46), innerWidth * 0.84);
  // On a wide screen the list on the right stays clear of the word, even of the tail of a "g" (0.88 of the font size below the top).
  const room = panes.map((p) => { const r = $(".r", p); return wide && r?.offsetHeight ? (p.offsetTop + r.offsetTop - box.offsetTop - 26) / 0.88 : Infinity; });
  pen.font = XC;
  const face = pen.measureText("A"); // where the letters stand inside a line of .78em
  baseline = ((78 - (face.fontBoundingBoxAscent + face.fontBoundingBoxDescent)) / 2 + face.fontBoundingBoxAscent) / 100;
  // Read all three words at each size before changing any font again.
  for (const w of words) w.el.style.fontSize = "100px";
  const sizes = words.map((w, i) => {
    const n = w.L.reduce((s, l) => s + l.el.offsetWidth, 0);
    return Math.min(tall * (!i || !wide ? 1 : 0.61), (width / n) * 100, Math.max(room[i], tall * 0.36));
  });
  words.forEach((w, i) => { w.el.style.fontSize = `${sizes[i]}px`; w.base = sizes[i] * baseline; });
  for (const w of words) {
    for (const l of w.L) l.w = l.el.offsetWidth;
    w.width = w.L.reduce((s, l) => s + l.w, 0);
  }
};
const frame = (now) => {
  const dt = Math.min(50, now - last || 16), soft = calm ? 1 : 1 - Math.exp(-dt / 190), W = width;
  last = now;
  let busy = false;
  words.forEach((w, n) => {
    if (!w.width || !w.t0) return;
    const on = n === cover, sum = w.width;
    let x = 0, total = 0, hidden = !w.on;
    for (const l of w.L) {
      const mid = (x + l.w / 2) / sum;
      x += l.w;
      const goal = on && px !== null ? 1 + 0.42 * Math.exp(-(((mid - px) / 0.17) ** 2)) : 1;
      l.a += (goal - l.a) * soft; l.b += (l.a - l.b) * soft; // two stages: eases in and out, never overshoots
      if (Math.abs(goal - l.b) > 0.0006) busy = true;
      total += l.w * l.b;
    }
    x = 0;
    w.L.forEach((l, i) => {
      const t = calm ? 1 : clamp((now - w.t0 - i * (w.on ? 50 : 12)) / (w.on ? 1200 : 340));
      if (t < 1) { busy = true; hidden = false; }
      const k = (l.b * W) / total;
      l.s = w.on ? lerp(l.from, 1, 1 - (1 - t) ** 5) : l.from * (1 - t * t);
      l.el.style.opacity = span(l.s, 0.03, 0.22); // never a thin dash
      l.el.style.visibility = !w.on && t === 1 ? "hidden" : "visible";
      l.el.style.transform = `translate3d(${x}px,${(1 - l.s) * w.base * l.low}px,0) scale(${k},${l.s})`;
      x += l.w * k;
    });
    if (hidden) { w.t0 = 0; for (const l of w.L) l.a = l.b = 1; }
  });
  const s = px === null ? 0 : (px - 0.5) * 22;
  shift = calm ? 0 : shift + (s - shift) * soft * 0.6;
  if (Math.abs(s - shift) > 0.1) busy = true;
  portrait.style.translate = `${shift.toFixed(2)}px 0`;
  raf = busy ? requestAnimationFrame(frame) : 0;
};
const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

/* The verbs keep turning over letter by letter for as long as the cover is on screen. */
const VERBS = ["придумываю", "рисую", "пишу", "ломаю", "чиню", "довожу до ума"].map(tr);
let seen = true, resume;
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  if (seen) resume?.();
}).observe(hero);
const verbs = async (id) => {
  const vb = $(".vb"), roll = { duration: 1050, easing: "cubic-bezier(.72,0,.16,1)", fill: "both" };
  const set = (text) => { const n = document.createElement("i"); n.append(...[...text].map((ch) => { const s = document.createElement("s"); s.textContent = ch; return s; })); vb.append(n); return n; };
  vb.replaceChildren();
  if (calm) { set(VERBS.at(-1)); return; }
  for (let i = 0, old = null; ; i++) {
    const v = VERBS[i % VERBS.length], n = set(v), wasOld = old, first = i ? 0 : 450;
    [...n.children].forEach((s, k) => s.animate({ transform: ["translateY(115%)", "none"] }, { ...roll, delay: first + k * 28 }));
    if (old) [...old.children].forEach((s, k) => s.animate({ transform: ["none", "translateY(-115%)"] }, { ...roll, delay: k * 28 }));
    old = n;
    await wait(first + (v === VERBS.at(-1) ? 3600 : 2150));
    wasOld?.remove();
    if (!seen && id === run) await new Promise((resolve) => { resume = resolve; });
    if (id !== run) return;
  }
};

/* The finished note slides over the recording, then its parts settle one after another. */
const BANDS = [[0, 0.105], [0.105, 0.18], [0.18, 0.317], [0.317, 0.52], [0.52, 1]], MARKS = [[0.352, 0.404, 0.455], [0.088, 0.433, 0.31]];
const develop = (phone) => {
  const [rec, note] = $$("img", phone), page = document.createElement("div");
  page.className = "pg";
  note.replaceWith(page);
  const bands = BANDS.map(([a, b], i) => { const n = note.cloneNode(); if (i) n.alt = ""; n.style.clipPath = `inset(${a * 100}% 0 ${(1 - b) * 100}%)`; page.append(n); return n; });
  const marks = MARKS.map(([x, y, w]) => { const m = document.createElement("i"); m.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%`; page.append(m); return m; });
  return (t) => {
    const up = ease(span(t, 0, 0.52));
    rec.style.transform = `translateY(${-10 * up}%) scale(${1 - 0.1 * up})`; rec.style.opacity = 1 - 0.55 * up;
    page.style.visibility = t > 0 ? "visible" : "hidden";
    page.style.transform = `translateY(${(1 - up) * 101}%)`; page.style.borderRadius = `${(1 - up) * 12}% ${(1 - up) * 12}% 0 0 / ${(1 - up) * 6}% ${(1 - up) * 6}% 0 0`;
    bands.forEach((b, i) => { const k = i ? out(span(t, 0.24 + i * 0.075, 0.6 + i * 0.075)) : 1; b.style.transform = `translateY(${(1 - k) * 16}%)`; b.style.opacity = k; });
    marks.forEach((m, i) => { m.style.transform = `scaleX(${ease(span(t, 0.78 + i * 0.08, 0.92 + i * 0.08))})`; });
  };
};

/* Voice Notes: he speaks, the filler is struck out and drops, the rest is pulled into the recording and comes back as a note. */
const rec = $(".rec"), turnPage = develop(rec), recBody = phone($(".phone", rec), { lazy: true });
let recTurn = 0; // 0: he is speaking, 1: the note is ready and the phone has turned to you
const holdRec = (t) => { recTurn = t; const e = ease(t); recBody.pose({ x: 0, y: 0, s: lerp(1, 1.03, e), rx: lerp(5, 2, e), ry: lerp(-30, -15, e), rz: lerp(7, 2, e) }, performance.now()); };
const speak = async (id) => {
  const root = $(".talks");
  rec.getAnimations().forEach((a) => { if (!(a instanceof CSSTransition)) a.cancel(); });
  turnPage(calm ? 1 : 0); holdRec(calm ? 1 : 0);
  if (calm) return;
  await wait(950);
  const W = stage.clientWidth, H = stage.clientHeight, LIFE = 2100;
  const goal = [rec.offsetLeft + rec.offsetWidth * 0.5 - root.offsetLeft, rec.offsetTop + rec.offsetHeight * 0.8 - root.offsetTop];
  for (const [i, [text, keep]] of [["так,"], ["у старого моста", 1], ["э-э…"], ["в 6:30", 1], ["ну,"], ["взять штатив", 1], ["короче,"]].entries()) {
    if (id !== run) return;
    const s = document.createElement("span"), k = [];
    s.textContent = tr(text); s.className = keep ? "k" : ""; root.append(s);
    for (let j = 0; j <= 40; j++) {
      const t = j / 40, a = out(span(t, 0, 0.42)), x = W * (keep ? 0.12 : 0.07) * a + W * 0.04 * t, y = H * ((keep ? -0.07 : 0.012) * a - 0.012 * t);
      if (keep) {
        const c = ease(span(t, 0.36, 1));
        k.push({ transform: `translate(${lerp(x, goal[0], c)}px,${lerp(y, goal[1], c * c) - Math.sin(c * Math.PI) * H * 0.05}px) translate(${-50 * c}%,-50%) rotate(${Math.sin(c * Math.PI) * 9}deg) scale(${lerp(0.35, 1, a) * lerp(1, 0.24, c)})`, opacity: Math.min(span(t, 0, 0.1), 1 - span(t, 0.93, 1)) });
      } else {
        const c = span(t, 0.46, 1);
        k.push({ transform: `translate(${x + c * W * 0.03}px,${y + c * c * H * 0.4}px) translate(0,-50%) rotate(${c * c * (i % 4 ? 32 : -26)}deg) scale(${lerp(0.35, 1, a)})`, opacity: Math.min(span(t, 0, 0.1), 1 - span(t, 0.62, 0.95)) * 0.8 });
      }
    }
    s.animate(k, { duration: LIFE, fill: "both" });
    if (keep) rec.animate({ scale: ["1", "1.022", "1"] }, { duration: 520, delay: LIFE - 130, easing: "ease-in-out" });
    else { const cut = document.createElement("i"); s.append(cut); cut.animate({ transform: ["scaleX(0)", "none"] }, { duration: 380, delay: 640, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" }); }
    await wait(520);
  }
  await wait(1250);
  if (id !== run) return;
  const t0 = performance.now();
  const tick = (now) => { if (id !== run) return; const t = clamp((now - t0) / 1900); turnPage(t); holdRec(t); if (t < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

/* Lumi runs in, climbs onto his shoulder and says hello. Every press sends her somewhere else. */
const lumi = $(".lumi"), hi = $(".lumi .hi"), SPOTS = [[0.8, 0.385], [0.49, 0.03], [0.17, 0.4], [1.12, 0.5]]; // where her feet land, in shares of the stage
let at = [-1, 0.6], spot = 0, busyLumi = false, hello = 0;
/* On a wide screen neither she nor her bubble may touch the list on the right. */
const border = () => (innerWidth > 1000 ? $(".r", panes[2]).getBoundingClientRect().left - 18 : innerWidth - 10);
const landing = (i) => {
  if (i !== 3) return SPOTS[i];
  if (innerWidth <= 1000) return [0.87, 0.53];
  return [Math.min(SPOTS[3][0], (border() - stage.getBoundingClientRect().left - lumi.offsetWidth / 2) / stage.clientWidth), SPOTS[3][1]];
};
const fit = () => {
  const w = lumi.offsetWidth, over = Math.max(0, stage.getBoundingClientRect().left + at[0] * stage.clientWidth - w / 2 + hi.offsetLeft + hi.offsetWidth - border());
  hi.style.translate = over ? `${-over}px ${-0.14 * w}px` : ""; // no room beside her: up and over her head
};
const hail = () => { greet(hi, hello++); fit(); };
const pose = (src) => { $("img", lumi).src = src; };
const jump = (to, { ms = 620, up = 0.14, spin = 0 } = {}) => {
  const W = stage.clientWidth, H = stage.clientHeight, w = lumi.offsetWidth, k = [], a = at;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, x = lerp(a[0], to[0], t) * W - w / 2, y = lerp(a[1], to[1], t) * H - Math.sin(t * Math.PI) * up * H - w * 0.86;
    const sq = i === 16 ? "scale(1.14,.82)" : i === 0 ? "scale(1.08,.88)" : "scale(.96,1.05)";
    k.push({ transform: `translate(${x}px,${y}px) rotate(${spin * t}deg) ${sq}` });
  }
  at = to;
  hi.classList.toggle("right", to[0] > 0.7);
  const [x, y] = [to[0] * W - w / 2, to[1] * H - w * 0.86];
  lumi.style.transform = `translate(${x}px,${y}px)`;
  if (calm) return;
  return lumi.animate(k, { duration: ms }).finished.then(() => !calm && lumi.animate({ transform: [`translate(${x}px,${y}px) scale(1.14,.82)`, `translate(${x}px,${y}px) scale(.96,1.05)`, `translate(${x}px,${y}px)`] }, { duration: 300, easing: "ease-out" })).catch(() => {});
};
const greet = (el, n) => { const [word, lang] = HELLO[n % HELLO.length]; el.innerHTML = `<bdi${/[а-яё]/i.test(word) ? ' lang="ru"' : ""}>${word}</bdi><small>${tr(lang)}</small>`; el.classList.add("on"); clearTimeout(el.off); el.off = setTimeout(() => el.classList.remove("on"), 1900); };
const play = async (id) => {
  pose(POSES[0]); hi.classList.remove("on"); lumi.style.visibility = "visible"; spot = 0; busyLumi = true;
  if (calm) { at = SPOTS[0]; jump(at, { ms: 1, up: 0 }); busyLumi = false; return; }
  at = [-1.1, 0.5];
  jump(at, { ms: 1, up: 0 });
  await wait(450);
  for (const [to, o] of [[[-0.7, 0.5], {}], [[-0.3, 0.5], {}], [SPOTS[2], { up: 0.16 }], [SPOTS[0], { up: 0.3, ms: 820, spin: 360 }]]) {
    if (id !== run) return;
    await jump(to, { ms: 420, up: 0.08, ...o });
  }
  if (id !== run) return;
  pose(POSES[1]); hail(); busyLumi = false;
  await wait(2600);
  if (id !== run || spot) return;
  spot = 1; busyLumi = true;
  await jump(SPOTS[1], { up: 0.16, ms: 700 });
  if (id !== run) return;
  busyLumi = false; pose(POSES[2]); hail();
};
lumi.onclick = async () => {
  if (busyLumi) return;
  const id = run;
  busyLumi = true; spot = (spot + 1) % SPOTS.length;
  hi.classList.remove("on"); pose(POSES[0]);
  await jump(landing(spot), { up: 0.22, ms: 760, spin: hello % 2 ? 360 : -360 });
  if (id !== run) return;
  pose(POSES[1 + (hello % 3)]); hail(); busyLumi = false;
};

const scene = (n) => {
  run += 1;
  resume?.(); resume = undefined;
  lumi.getAnimations().forEach((a) => a.cancel());
  $(".talks").replaceChildren();
  lumi.style.visibility = "hidden"; hi.classList.remove("on");
  if (n === 0) verbs(run); else if (n === 1) speak(run); else play(run);
};
const turn = (next, e) => {
  if (next === cover) return;
  const bg = $$(".bg")[next], r = hero.getBoundingClientRect(), x = e?.detail ? e.clientX - r.left : r.width / 2, y = e?.detail ? e.clientY - r.top : r.height * 0.6;
  for (const n of [cover, next]) for (const l of words[n].L) { if (l.s === 0 || l.s === 1) l.low = +(n === next); l.from = l.s; } // a letter caught halfway goes on from there
  words[cover].on = false; words[cover].t0 = performance.now();
  words[next].on = true; words[next].t0 = performance.now() + (calm ? 0 : 300);
  $$(".bg").forEach((b, i) => { b.style.zIndex = i === next ? -1 : i === cover ? -2 : -3; });
  if (!calm) bg.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(r.width, r.height)}px at ${x}px ${y}px)`] }, { duration: 1100, easing: "cubic-bezier(.65,0,.15,1)" });
  cover = next; hero.dataset.cover = next;
  tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === next)));
  panes.forEach((p, i) => { p.classList.toggle("on", false); p.inert = i !== next; });
  panes[next].classList.add("pre"); void panes[next].offsetWidth; panes[next].classList.remove("pre"); panes[next].classList.add("on");
  scene(next); go();
};
panes.forEach((p) => $$(".l>*,.r>*", p).forEach((el, i) => el.style.setProperty("--n", i)));
panes[0].classList.add("on");
$$(".bg").forEach((b, i) => { b.style.zIndex = -1 - i; });
man.onclick = (e) => turn((cover + 1) % 3, e);
tabs.forEach((b, i) => { b.onclick = (e) => turn(i, e); });
$(".cv").addEventListener("click", (e) => { const c = e.currentTarget; c.classList.add("go"); setTimeout(() => c.classList.remove("go"), 2400); });
const sizeRec = () => { recBody.size(); holdRec(recTurn); };
sizeRec();
document.fonts.load(XC, "Akbar AI").catch(() => {}).then(() => {
  measure();
  if (!run) { words[0].on = true; words[0].t0 = performance.now() + 60; scene(0); }
  go();
});
addEventListener("resize", () => { measure(); sizeRec(); go(); if (cover === 2) { jump(busyLumi ? at : landing(spot), { ms: 1, up: 0 }); fit(); } });
motion.addEventListener("change", () => {
  px = null;
  if (run) scene(cover);
  go();
});
if (fine) {
  hero.addEventListener("pointermove", (e) => { if (!calm && width) { px = (e.clientX - left) / width; go(); } });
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

// Decode the phone screens and light the 3D bodies ahead of time, one per pause, so that scrolling into them does not stall.
const bodies = [recBody], pause = () => new Promise((r) => { if (window.requestIdleCallback) requestIdleCallback(r, { timeout: 1200 }); else setTimeout(r, 200); });
addEventListener("load", async () => {
  for (const b of bodies) { await pause(); b.wake(); }
  for (const i of $$(".fan img, .rec img, .lumi img")) await i.decode().catch(() => {});
});

/* ---------- AI Voice Notes: the title sounds by itself, one short scroll settles it ---------- */
{
  const sec = $(".vn"), title = $(".vn h2"), L = split(title), U = $$(".fan .u"), F = U.map((u) => phone($(".phone", u), { lazy: true })), reveal = develop(U[1]);
  bodies.push(F[1], F[0], F[2]);
  let p = 0, live = false, id = 0, w = 1, h = 1, tall = 1;
  const wave = (now) => {
    const quiet = calm ? 1 : ease(span(p, 0.02, 0.24)), t = now / 1000;
    L.forEach((s, i) => {
      const v = 0.3 + 0.95 * Math.abs(Math.sin(t * 2.1 + i * 0.85) * Math.sin(t * 1.3 + i * 0.37));
      s.style.transform = `scaleY(${lerp(v, 1, quiet)})`;
    });
    id = live && quiet < 1 && !calm ? requestAnimationFrame(wave) : 0;
  };
  const kick = () => { if (live) id ||= requestAnimationFrame(wave); };
  new IntersectionObserver(([e]) => { live = e.isIntersecting; if (live) kick(); }).observe(sec);
  scrub(sec, (v) => {
    p = v; kick();
    const wide = innerWidth > 1000, lift = ease(span(p, 0.1, 0.42)), fan = out(span(p, 0.4, 0.78));
    title.style.transform = `translateY(${-lift * (wide ? 30 : 34)}svh)`;
    // They come up half turned, showing the metal side, and open like a fan; the outer two keep a side to you.
    F.forEach((f, i) => {
      const k = i - 1, up = out(span(p, k ? 0.24 : 0.1, k ? 0.62 : 0.52));
      f.pose({ x: ((k * (wide ? 78 : 46) + (wide ? 14 : 0)) / 100) * fan * w, y: (wide ? 0.14 : 0.06) * h + (1 - up) * 1.1 * tall, s: k ? 0.86 : 1, rx: (1 - up) * 16, ry: k ? -k * lerp(4, 24, fan) : (1 - up) * -34, rz: k * 8 * fan }, performance.now());
    });
    reveal(span(p, 0.6, 0.97));
  }, { measure: () => { for (const f of F) f.size(); const r = $(".phone", U[1]); w = r.offsetWidth; h = r.offsetHeight; tall = U[1].clientHeight; } });
}

/* ---------- Lumingo: she hops along the name, every letter answers in its own language ---------- */
{
  const sec = $(".lu"), h2 = $(".lu h2"), L = split(h2), cat = $(".lu .cat"), img = $("img", cat), hey = $(".hi", cat), cards = $$(".cards>li"), hours = $(".hrs b"), why = $$(".why button"), todo = $(".todo"), tasks = $$("button", todo);
  let P = [], tops = [], catWidth = 0, kick = 0, p = 0, said = -1, picked = false, begun = false;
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
  const c = document.createElement("canvas").getContext("2d");
  const build = () => {
    const fs = parseFloat(getComputedStyle(h2).fontSize), o = h2.offsetTop;
    c.font = `900 ${fs}px Unbounded, sans-serif`;
    tops = L.map((s) => { const m = c.measureText(s.textContent), base = (fs - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent; return [o + base - m.actualBoundingBoxAscent, m.actualBoundingBoxAscent]; });
    catWidth = cat.offsetWidth;
    P = [[-catWidth, o + fs * 0.4], ...L.map((s, i) => [s.offsetLeft + s.offsetWidth / 2, tops[i][0]])];
    const card = cards[2], list = card.parentElement, narrow = innerWidth <= 1000;
    const left = list.offsetLeft - (narrow ? list.offsetWidth / 2 : list.offsetWidth / 2);
    P.push([left + card.offsetLeft + card.offsetWidth * (narrow ? 0.84 : 0.8), list.offsetTop + card.offsetTop + 4]);
  };
  const draw = (v) => {
    p = v;
    const n = P.length - 1, u = span(p, 0, 0.8) * n, j = Math.min(n - 1, Math.floor(u)), f = u >= n ? 1 : u - j;
    const m = clamp((f - 0.22) / 0.78), a = P[j], b = P[j + 1], w = catWidth, H = innerHeight; // sits 22% of a step, then flies
    const dip = j > 0 ? Math.sin(clamp(f / 0.22) * Math.PI) * 0.26 : 0;
    L.forEach((s, i) => {
      const lit = clamp(u - i - 0.86, 0, 0.14) / 0.14;
      s.style.color = `color-mix(in srgb, #24130a ${Math.round(lit * 100)}%, #d85f0c)`;
      s.style.transform = `scale(${i === j - 1 ? 1 + dip * 0.16 : 1},${i === j - 1 ? 1 - dip : 1})`;
    });
    const sink = j > 0 && j <= L.length ? dip * tops[j - 1][1] : 0, x = lerp(a[0], b[0], m) - w / 2;
    const y = lerp(a[1], b[1], m) - Math.sin(m * Math.PI) * H * 0.13 - w * 0.86 + sink;
    cat.style.transform = `translate(${x}px,${y}px) rotate(${j === n - 1 ? m * 360 : Math.sin(m * Math.PI) * 14}deg) scale(${1 + dip * 0.3},${1 - dip * 0.5})`;
    hey.classList.toggle("fl", x > innerWidth * (innerWidth > 1000 ? 0.7 : 0.44));
    const word = f >= 1 ? n : j;
    if (j === n - 1 && m > 0 && f < 1) hey.classList.remove("on"); // no bubble during the flip
    if (word !== said) { said = word; if (word > 0) greet(hey, word - 1); else hey.classList.remove("on"); }
    const done = u >= n - 0.02;
    if (kick !== +done) { kick = +done; img.src = done ? POSES[2] : POSES[0]; }
    if (done && !begun) { begun = true; tick(tasks[0], true); }
    if (!picked && why[0].ariaPressed !== String(p > 0.44)) why[0].ariaPressed = String(p > 0.44);
    cards.forEach((card, i) => { const t = out(span(p, 0.26 + i * 0.17, 0.46 + i * 0.17)); card.style.transform = `translateY(${(1 - t) * 90}svh) rotate(${lerp(i % 2 ? 24 : -24, [-2, 1.5, -1][i], t)}deg)`; });
    const h = ease(span(p, 0.5, 0.72));
    const count = String(Math.round(h * 157));
    if (hours.textContent !== count) hours.textContent = count;
    cards[1].style.setProperty("--v", h * 0.872); cards[1].classList.toggle("on", h > 0.97);
  };
  const { redraw } = scrub(sec, draw, { measure: build });
  document.fonts.load("900 100px Unbounded", "Lumingo").catch(() => {}).then(redraw);
  let k = 0;
  cat.onclick = () => { greet(hey, ++k + 2); if (!calm) img.animate({ transform: ["none", "translateY(-90%) rotate(180deg)", "rotate(360deg)"] }, { duration: 700, easing: "cubic-bezier(.4,0,.3,1)" }); };
}

/* ---------- Bio: a phrase opens in place and takes the section into its colour ---------- */
{
  const ab = $(".ab"), bio = $(".bio"), Q = $$(".q");
  const set = (q, open) => { q.setAttribute("aria-expanded", String(open)); q.nextElementSibling.hidden = !open; };
  for (const q of Q) {
    const m = q.nextElementSibling;
    let i = 0;
    m.innerHTML = m.textContent.replace(/[^\s]+/g, (w) => `<i style="--i:${i++}">${w}</i>`);
    q.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); q.click(); } };
    q.onclick = () => {
      const open = m.hidden, y = q.getBoundingClientRect().top;
      for (const o of Q) set(o, o === q && open);
      bio.classList.add("used");
      ab.style.backgroundColor = open ? q.dataset.c : "";
      scrollBy({ top: q.getBoundingClientRect().top - y, behavior: "instant" }); // keep the pressed phrase under the pointer
    };
  }
}

/* ---------- Footer: the headline makes room for the contact stripes ---------- */
{
  const f = $("footer"), h2 = $("footer h2"), L = split(h2), rows = board($(".rows"));
  let wordW, H;
  const measure = () => {
    H = f.firstElementChild.clientHeight;
    wordW = L.reduce((a, l) => a + l.offsetWidth, 0);
  };
  const { redraw } = scrub(f, (p) => {
    const t = ease(span(p, 0.06, 0.42)), wide = innerWidth > 1000, s = wide ? 0.235 : 0.42, W = innerWidth;
    const pad = wide ? Math.min(56, W * 0.04) : 20;
    h2.style.transform = `translate(${lerp(0, pad - ((W - wordW) / 2) * s, t)}px,${lerp(0, 31 + H * (wide ? 0.11 : 0.1) - (H / 2) * s, t)}px) scale(${lerp(1, s, t)})`;
    rows.forEach((r, i) => { const q = 1 - (1 - span(p, 0.26 + i * 0.07, 0.7 + i * 0.07)) ** 3; r.style.translate = `${(i % 2 ? 101 : -101) * (1 - q)}% 0`; });
  }, { measure, soft: 60 });
  document.fonts.ready.then(redraw);
  scrub(f, (p) => L.forEach((l, i) => { const t = out(span(p, 0.35 + i * 0.05, 0.7 + i * 0.05)); l.style.transform = `translateY(${(1 - t) * 60}%) scaleY(${lerp(0.15, 1, t)})`; l.style.transformOrigin = "50% 100%"; }), { enter: true, soft: 60 });
  $(".up", f).onclick = () => travel(0, clamp(900 + (scrollY / innerHeight) * 170, 1000, 2600)); // back through the whole page
}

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
