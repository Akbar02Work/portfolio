// The end of a project page: the next project introduces itself in its own manner.
import { $, calm, clamp, lerp, motion, toTop, warmTitle, onPause, paused } from "./core.js";
import { lang } from "./lang.js";

$(".ftr .up").onclick = toTop;
$(".ftr .up").hidden = false;

const root = $(".nx"), word = $(".wd2", root), label = $(".lb", root);
const letters = (text) => [...text].map((c) => { const s = document.createElement("span"); s.textContent = c; word.append(s); return s; });

/** Runs `frame` only while the block is on screen. */
const live = (frame, enter) => {
  let raf = 0, last = 0, visible = false;
  const step = (now) => { frame(Math.min(0.04, (now - last) / 1000), now / 1000); last = now; raf = requestAnimationFrame(step); };
  const update = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (!visible || paused()) return;
    enter?.(); last = performance.now();
    if (calm) frame(0, 0); else raf = requestAnimationFrame(step);
  };
  motion.addEventListener("change", update);
  onPause(update);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }, { threshold: 0.12 }).observe(root);
};
let mouse = null;
root.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") mouse = e.clientX; });
root.addEventListener("pointerleave", () => { mouse = null; });

/* Lumi strolls over the letters, takes her time on each one and greets in another language. A press sends her up and on to the project. */
if (root.classList.contains("lum")) {
  const SAY = [["Hola!", "こんにちは!"], ["Bonjour!", "Salom!"], ["Hallo!", "Cześć!"], ["Ciao!", "你好!"], ["Olá!", "Hej!"], ["Merhaba!", "Сәлем!"], ["Привет!", "Ahoj!"]], met = SAY.map(() => 0);
  const L = letters("Lumıngo"), cat = $(".run"), img = $("img", cat), hey = $(".hi", cat), dot = document.createElement("i");
  dot.className = "odot"; L[3].append(dot);
  const POSE = ["main", "wink", "main", "cool", "main", "support"].map((n) => `img/lumi-${n}.webp`);
  new IntersectionObserver(([e], observer) => {
    if (!e.isIntersecting) return;
    observer.disconnect();
    for (const n of new Set(POSE)) new Image().src = n;
  }, { rootMargin: "100% 0px" }).observe(root);
  const S = L.map(() => ({ y: 0, v: 0 })), ball = { y: 0, v: 0, r: 0, spin: 0 }, body = { y: 0, v: 0 }, c = document.createElement("canvas").getContext("2d");
  const CROUCH = 0.3, STAY = 3.2; // seconds: getting ready to jump, resting on a letter
  let P = [], fs = 100, at = -1, from = -1, to = -1, t = 1, long = 1, wind = 0, rest = 0.6, way = 1, lean = 1, up = -1, hide = 0, pose = 0;
  let w, height;
  const build = () => {
    w = cat.offsetWidth; height = root.clientHeight;
    fs = parseFloat(getComputedStyle(word).fontSize); c.font = `900 ${fs}px ${getComputedStyle(word).fontFamily}`;
    const m0 = c.measureText("L"), base = (fs - (m0.fontBoundingBoxAscent + m0.fontBoundingBoxDescent)) / 2 + m0.fontBoundingBoxAscent;
    dot.style.top = `${base - fs * 0.85}px`;
    P = L.map((s, i) => { const h = i === 3 ? fs * 0.84 : c.measureText(s.textContent).actualBoundingBoxAscent; return [s.offsetLeft + s.offsetWidth / 2, word.offsetTop + base - h, h]; });
  };
  const greet = () => { hey.textContent = SAY[at][met[at]++ % 2]; hey.classList.toggle("flip", at > 4); hey.classList.toggle("lo", !at); /* beside her on the first letter, so the label stays readable */ hey.classList.add("on"); hide = 2.4; };
  const land = (i) => {
    at = i; S[i].v += 3.4; body.v = -4.2; rest = STAY; img.src = POSE[pose++ % POSE.length]; greet();
    if (i === 3) { ball.v = -fs * 3.4; ball.spin = lean * 360; } // the dot of the i hops along
  };
  const go = (i) => { from = at; to = i; wind = at < 0 ? 0 : CROUCH; t = 0; long = 0.85 + 0.09 * Math.min(4, Math.abs(i - Math.max(0, at))); lean = i > at ? 1 : -1; hide = 0; hey.classList.remove("on"); };
  const frame = (d, now) => {
    const goal = mouse === null ? null : P.reduce((b, p, i) => (Math.abs(p[0] - mouse) < Math.abs(P[b][0] - mouse) ? i : b), 0);
    if (up >= 0) up += d;
    else if (wind > 0) wind = Math.max(0, wind - d);
    else if (t < 1) { t = Math.min(1, t + d / long); if (t === 1) land(to); }
    else {
      rest -= d;
      if (goal !== null) { if (goal !== at && rest < STAY - 0.55) go(goal); } // one long jump to the pointer, after a short pause
      else if (rest <= 0) { if (at + way > 6 || at + way < 0) way *= -1; go(at + way); }
    }
    if (hide > 0 && (hide -= d) <= 0) hey.classList.remove("on");
    S.forEach((s, i) => { s.v += (-110 * s.y - 11 * s.v) * d; s.y += s.v * d; L[i].style.transform = `scale(${1 + s.y * 0.16},${1 - s.y * 0.4})`; });
    body.v += (-120 * body.y - 10 * body.v) * d; body.y += body.v * d;
    if (ball.y < 0 || ball.v < 0) { ball.v += fs * 9 * d; ball.y += ball.v * d; ball.r += ball.spin * d; if (ball.y > 0) { ball.y = 0; ball.v = ball.v > fs ? -ball.v * 0.36 : 0; ball.r = 0; ball.spin = 0; } }
    dot.style.transform = `translate(${Math.sin((ball.r * Math.PI) / 180) * fs * 0.08}px,${ball.y}px) rotate(${ball.r}deg)`;
    const a = from < 0 ? [-w, P[0][1], 0] : P[from], b = P[Math.max(0, to)], air = wind > 0 ? 0 : t, q = air * air * (3 - 2 * air) * 0.55 + air * 0.45; // soft take-off and landing
    const crouch = Math.sin((1 - wind / CROUCH) * Math.PI) * (wind > 0), here = wind > 0 ? from : at, sink = (wind > 0 || t === 1) && here >= 0 ? S[here].y * 0.4 * P[here][2] : 0;
    const dip = up < 0 ? 0 : Math.sin(clamp(up / 0.2) * Math.PI) * 0.3, fly = up < 0.14 ? 0 : (up - 0.14) / 0.3, idle = t === 1 && up < 0 ? Math.sin(now * 2.1) : 0, arc = Math.sin(q * Math.PI);
    const x = lerp(a[0], b[0], q) - w / 2, y = lerp(a[1], b[1], q) - arc * height * (0.1 + 0.02 * Math.abs(b[0] - a[0]) / w) - w * 0.8 + sink - (fly * (1 + fly)) * height * 0.55;
    const sq = t < 1 && !wind ? -Math.sin(q * Math.PI * 2) * 0.1 * (q < 0.5) - 0.05 * arc : clamp(-body.y, -0.25, 0.3) + crouch * 0.22 + idle * 0.018 + dip - Math.min(0.22, fly * 0.4);
    cat.style.transform = `translate(${x}px,${y}px) rotate(${t < 1 && !wind ? Math.sin(q * Math.PI * 2) * -7 * lean : idle * 1.6}deg) scale(${1 + sq * 0.5},${1 - sq * 0.7})`;
  };
  const set = () => { build(); if (calm) { at = to = 6; from = 5; t = 1; frame(0, 0); } };
  warmTitle(root, word, set);
  set();
  addEventListener("resize", set);
  motion.addEventListener("change", set);
  cat.onclick = (e) => {
    if (calm || e.ctrlKey || e.metaKey || e.shiftKey) return; // an ordinary link then
    e.preventDefault();
    if (up >= 0) return;
    up = 0; hide = 0; hey.classList.remove("on");
    setTimeout(() => $("a", root).click(), 420);
  };
  addEventListener("pageshow", (e) => { if (e.persisted) up = -1; }); // back from the project: she is on her letter again
  live(frame);
}

/* The name behaves like a recording: it swells where the pointer speaks and murmurs on its own. */
if (root.classList.contains("vn")) {
  (lang === "en" ? [["So,", 1], ["um…", 1], ["next"], ["like,", 1], ["project"]] : [["Ну,", 1], ["э-э…", 1], ["следующий"], ["короче,", 1], ["проект"]]).forEach(([w, f], i) => {
    const s = document.createElement("span"); s.textContent = `${w} `; if (f) { s.className = "f"; s.style.setProperty("--a", `${i % 2 ? 40 : -35}deg`); }
    label.append(s);
  });
  const L = letters("AI Voice Notes"), H = L.map(() => 1);
  let X = [];
  const build = () => { X = L.map((s) => s.offsetLeft + s.offsetWidth / 2); };
  warmTitle(root, word, build, undefined, "Sofia Sans Extra Condensed");
  addEventListener("resize", build); build();
  live((d, now) => {
    L.forEach((s, i) => {
      const near = mouse === null ? 0 : Math.exp(-(((X[i] - mouse) / (innerWidth * 0.11)) ** 2));
      const talk = clamp(Math.sin(now * 0.9)) * (0.5 + 0.5 * Math.sin(now * 9 + i * 1.9)) * (0.5 + 0.5 * Math.sin(now * 5.3 + i * 0.8));
      const goal = calm ? 1 : 0.86 + (mouse === null ? talk * 0.4 : near * (0.6 + 0.12 * Math.sin(now * 14 + i * 2)));
      H[i] += (goal - H[i]) * (calm ? 1 : 1 - Math.exp(-d * 11)); s.style.transform = `scaleY(${H[i]})`;
    });
  }, () => { label.classList.remove("go"); setTimeout(() => label.classList.add("go"), calm ? 0 : 900); });
}
root.dataset.ready = "";
