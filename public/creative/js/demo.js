// "Take a look inside the app": one device shows six screens, a laptop on a computer and a phone on a phone. The words stand beside it, the device turns by hand.
import { $, $$, calm, clamp, ease, lerp, scrub, span } from "./core.js";
import { lang } from "./lang.js";
import { phone } from "./body.js";
import { laptop } from "./laptop.js";

const L = (ru, en) => (lang === "ru" ? ru : en);
const show = $(".show"), st = $(".st", show), title = $("h2", show), texts = $$(".demo li", show);
const N = texts.length, STEP = 1.2, REST = 0.4; // a scene is STEP screens of scrolling
const TONES = ["#fff3e6", "#ffd45e", "#f9a8ec", "#a9cbff", "#b9e58f", "#c9b5ff", "#7fdccb"];
const MOODS = ["rest", "main", "wink", "cool", "main", "wink", "cool"];
const side = matchMedia("(min-width:901px),(min-width:640px) and (max-height:620px)"); // the same line is in css/demo.css
const desk = matchMedia("(min-width:901px) and (min-height:501px)"); // and this one

/* ---------- The stage ---------- */
const add = (cls, html = "", tag = "div") => { const el = document.createElement(tag); el.className = cls; el.innerHTML = html; st.append(el); return el; };
const BAR = `<div class="sb" aria-hidden="true"><b>9:41</b><span><svg viewBox="0 0 20 16"><path d="M1 13h3v3H1zM6 9h3v7H6zM11 5h3v11h-3zM16 0h3v16h-3z" fill="currentColor"/></svg><svg viewBox="0 0 22 16"><path d="M11 16 7.500 11.500a5.500 5.500 0 0 1 7 0zM4.200 7.800a10.500 10.500 0 0 1 13.600 0l-1.700 2a7.900 7.900 0 0 0-10.200 0zM.8 3.700a15.800 15.800 0 0 1 20.400 0l-1.700 2a13.200 13.200 0 0 0-17 0z" fill="currentColor"/></svg><svg viewBox="0 0 28 16"><path d="M3 1.500h19a2.500 2.500 0 0 1 2.500 2.500v8a2.500 2.500 0 0 1-2.500 2.500H3A2.500 2.500 0 0 1 .5 12V4A2.500 2.500 0 0 1 3 1.500zM26 5.500v5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><path d="M3 4h14v8H3z" fill="currentColor"/></svg></span></div><div class="gz"></div>`;
const base = add("tone"), wave = add("tone");
const rig = add("rig", `<div class="ph"><div class="gl"><div class="fr">${BAR}</div></div><div class="bk"><svg viewBox="0 0 72 72"><use href="#logo"/></svg></div></div>`);
const glass = $(".fr", rig), pictures = texts.map((li) => $("img", li));
glass.prepend(...pictures);
const shell = phone(rig, { lazy: true, paint: "#ff7a1f", mark: "img/lumi-face.webp" }), shine = $(".gz", rig);
const lap = laptop(st, { screens: texts.map((_, i) => `img/lumingo-${i + 1}${lang === "en" ? "-en" : ""}.webp`), mark: "img/lumi-face.webp", bar: [L("Lumingo Файл Правка Вид Окно", "Lumingo File Edit View Window").split(" "), "9:41"], paint: "#ff7a1f" });
const grab = add("grab"), lumi = add("lumi", `<i>${["rest", "main", "wink", "cool"].map((n) => `<img data-mood="${n}" src="img/lumi-${n}.webp" alt="" width="300" height="300">`).join("")}</i>`), body = $("i", lumi);
lumi.setAttribute("aria-hidden", "true");

/* ---------- Lumi: she sits on the edge, breathes, and leans when it moves under her ---------- */
let mood = "";
const face = (m) => {
  if (m === mood) return;
  const first = !mood; mood = m; for (const i of $$("img", lumi)) i.classList.toggle("on", i.dataset.mood === m);
  if (!calm && !first) body.animate({ scale: ["1 1", "1.035 .955", "1 1"] }, { duration: 420, easing: "ease-in-out" });
};
const sway = { a: 0, v: 0, x: null };
/** Her base stays where it is and the head lags behind the edge, like something soft. `x` is where the edge is, `spin` how fast a hand turns the device. */
const swing = (x, spin, dt) => {
  const speed = sway.x === null ? 0 : (x - sway.x) / W / dt; sway.x = x;
  if (calm) { sway.a = sway.v = 0; return false; }
  const goal = clamp(speed * -13 - spin * 0.05, -11, 11);
  sway.v += ((goal - sway.a) * 90 - sway.v * 10) * dt; sway.a += sway.v * dt;
  if (Math.abs(goal) + Math.abs(sway.a) < 0.04 && Math.abs(sway.v) < 0.3) { sway.a = sway.v = 0; return false; }
  return true;
};

/* ---------- The scroll ---------- */
show.classList.add("live"); show.style.height = `${((N + REST) * STEP + 1) * 100}svh`;
let W = 1, H = 1, pw = 1, cx = 0, cy = 0, lw = 1, POSE = [], scene = -1, painted = "", near = false, pc = false, prev = 0, step = 0.016;
const measure = () => {
  pc = desk.matches && (!near || lap.wake()); show.classList.toggle("pc", pc);
  W = st.clientWidth; H = st.clientHeight; lw = lumi.offsetWidth;
  if (pc) { pw = Math.min(W * 0.46, H * 0.8, 980); cx = W * 0.6; cy = H * 0.55; lap.size(pw); } else { shell.size(); pw = rig.offsetWidth; cx = rig.offsetLeft; cy = rig.offsetTop; }
  if (near && !pc) shell.wake();
  const wide = side.matches, tall = pw * (pc ? 0.86 : 2.058), top = title.offsetTop + title.offsetHeight + lw * 0.86;
  const rise = Math.max(top, H * 0.56), big = pc ? 1.08 : wide ? 1.12 : clamp((H - rise) / (pw * 1.42), 0.6, 1.16); // on a phone the back is seen down to the logo, then it comes nearer
  POSE = [{ x: W / 2 - cx, y: rise + tall * big / 2 - cy, s: big, ry: 180, rx: pc ? 9 : 0, rz: 0, seat: 0 }];
  // Test → result, pace → plan, chat → progress. Keep the display facing the reader.
  // Horizontal offset from centre, scale, yaw, pitch.
  const views = [
    [0.18, 0.94, 14, 15], [0.17, 1.04, 3, 11],
    [-0.18, 0.92, -15, 18], [-0.18, 0.98, -6, 12],
    [0.18, 0.95, 12, 14], [0.17, 1.02, 0, 10],
  ];
  const phoneTop = lw * 0.86 + (wide ? 52 : Math.max(...texts.map((li) => li.offsetTop + li.offsetHeight)) + 10); // under the words, or under the links of the bar
  texts.forEach((li, i) => {
    const [offset, scale, yaw, pitch] = views[i], dir = Math.sign(offset);
    li.style.left = pc ? `${W * (dir > 0 ? 0.06 : 0.59)}px` : "";
    const x = pc ? W * (0.5 + offset) - cx : wide ? 0 : pw * offset * 0.23;
    const y = pc ? 0 : phoneTop + tall / 2 - cy;
    POSE.push({ x, y, s: pc ? scale : 1,
      ry: yaw * (wide ? 1 : 0.35), rx: pc ? pitch : 0, rz: wide ? 0 : yaw * 0.09,
      seat: -0.26 }); // Lumi keeps her place, only the device moves
  });
  grab.style.width = `${pw}px`; grab.style.height = `${tall}px`;
};
// the phone leans to the pointer and turns by hand
const SWING = 170, TIP = 45, TIPPING = 90, hand = { at: 0, v: 0, goal: 0, tip: 0, tv: 0, tgoal: 0, held: false }, lean = { x: 0, y: 0, tx: 0, ty: 0 };
const springs = (now) => {
  const dt = step = clamp((now - prev) / 1000, 0.004, 0.032); prev = now;
  if (calm) { Object.assign(hand, { at: 0, v: 0, goal: 0, tip: 0, tv: 0, tgoal: 0 }); Object.assign(lean, { x: 0, y: 0, tx: 0, ty: 0 }); return false; }
  // like something heavy: it follows without overshoot and never faster than SWING degrees a second; tipped only while it is held, let go it slowly stands up again
  if (hand.at !== hand.goal || hand.v) {
    hand.v += hand.held ? ((hand.goal - hand.at) * 26 - hand.v * 10.2) * dt : ((hand.goal - hand.at) * 17 - hand.v * 7.3) * dt; if (hand.held) hand.v = clamp(hand.v, -SWING, SWING);
    hand.at += hand.v * dt; if (Math.abs(hand.goal - hand.at) < 0.05 && Math.abs(hand.v) < 0.5) { hand.at = hand.goal; hand.v = 0; if (!hand.held) hand.at = hand.goal = 0; }
  }
  if (hand.tip !== hand.tgoal || hand.tv) {
    hand.tv = clamp(hand.tv + (hand.tgoal ? (hand.tgoal - hand.tip) * 26 - hand.tv * 10.2 : hand.tip * -12 - hand.tv * 7) * dt, -TIPPING, TIPPING);
    hand.tip += hand.tv * dt; if (Math.abs(hand.tgoal - hand.tip) < 0.03 && Math.abs(hand.tv) < 0.3) { hand.tip = hand.tgoal; hand.tv = 0; }
  }
  const k = 1 - Math.exp(-dt * 7); lean.x += (lean.tx - lean.x) * k; lean.y += (lean.ty - lean.y) * k;
  if (Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) < 0.004) { lean.x = lean.tx; lean.y = lean.ty; }
  return hand.at !== hand.goal || hand.v !== 0 || hand.tip !== hand.tgoal || hand.tv !== 0 || lean.x !== lean.tx || lean.y !== lean.ty;
};
const draw = (p, now) => {
  const busy = springs(now), u = Math.min(p * (N + REST), N), k = Math.min(Math.floor(u), N - 1);
  let t = span(u - k, 0.3, 0.95); if (calm) t = Math.round(t);
  const e = ease(t), a = POSE[k], b = POSE[k + 1], up = k ? 0 : Math.sin(t * Math.PI), mix = (n) => lerp(a[n], b[n], e), n = t < 0.5 ? k : k + 1;
  if (n !== scene) { scene = n; face(MOODS[n]); lap.show(Math.max(0, n - 1)); pictures.forEach((m, i) => m.classList.toggle("on", i === Math.max(0, n - 1))); glass.classList.toggle("pale", n === 5); show.dataset.scene = n; }
  const x = cx + mix("x"), y = cy + mix("y");
  base.style.background = TONES[k]; wave.style.background = TONES[k + 1];
  wave.style.opacity = ease(span(t, 0.12, 0.86));
  const tone = TONES[n];
  if (tone !== painted) { painted = tone; show.style.backgroundColor = tone; show.dataset.page = tone; show.style.setProperty("--low", tone); }
  // The grab surface travels with the model, including during a reversal.
  grab.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${mix("s")})`;
  const s = mix("s") * (1 - up * 0.1), rz = mix("rz"), ry = mix("ry") + hand.at + lean.x * 9;
  const seen = ((ry + 180) % 360 + 360) % 360 - 180, slide = `translateX(${clamp(seen / 50, -1.4, 1.4) * 60}%)`, haze = clamp(Math.abs(seen) / 40) * 0.9, shift = up * pw * 0.05;
  let moving = false, tx = 0, ty = 0, tilt = (rz * Math.PI) / 180; const at = mix("seat");
  if (pc) {
    lap.pose({ x, y: y + shift, s, rx: mix("rx") - lean.y * 5 - hand.tip, ry, rz: rz * 0.5, open: 103 });
    [tx, ty] = lap.tip(Math.cos((ry * Math.PI) / 180) < 0 ? -at : at); tilt *= 0.5;
  } else {
    moving = shell.pose({ x: mix("x"), y: mix("y") + shift, s, rx: mix("rx") - lean.y * 6 + up * 5 + hand.tip, ry, rz }, now); shine.style.transform = slide; shine.style.opacity = haze;
    const nod = ((mix("rx") - lean.y * 6 + up * 5 + hand.tip) * Math.PI) / 180, edge = pw * 1.029 * s, q = 1700 / (1700 + edge * Math.sin(nod)), off = pw * at * s * Math.abs(Math.cos((ry * Math.PI) / 180)), rise = edge * Math.cos(nod); // the upper edge comes nearer or goes away with the tip, 1700 is the perspective of .rig
    tx = (x - W / 2 + off * Math.cos(tilt) + rise * Math.sin(tilt)) * q + W / 2 - x; ty = (y + shift - H / 2 + off * Math.sin(tilt) - rise * Math.cos(tilt)) * q + H / 2 - y - shift;
  }
  const leaning = swing(x + tx, hand.v, step);
  lumi.style.transform = `translate(${x + tx - lw / 2}px,${y + shift + ty - lw * 0.83}px) rotate(${tilt}rad) rotate(${sway.a * 0.45}deg) skewX(${sway.a * -0.55}deg)`;
  const gone = span(t, 0, 0.32);
  title.style.opacity = k ? 0 : 1 - gone; title.style.transform = `translateY(${k ? 0 : -gone * 40}px)`;
  texts.forEach((li, i) => {
    const incoming = i === k, v = incoming ? span(t, 0.6, 1) : i === k - 1 ? 1 - gone : 0, q = 1 - (1 - v) ** 3;
    li.style.opacity = q; if (!v) return;
    li.style.transform = pc ? `translateX(${(POSE[i + 1].x + cx > W / 2 ? -30 : 30) * (1 - q)}px)` : `translateY(${(incoming ? 14 : -14) * (1 - q)}px)`;
  });
  return busy || moving || leaning;
};
const loop = scrub(show, draw, { measure });
document.fonts.ready.then(loop.redraw); for (const m of [side, desk]) m.addEventListener("change", loop.redraw);
new IntersectionObserver(([e]) => { near = e.isIntersecting; show.classList.toggle("near", near); if (near) { loop.redraw(); loop.kick(); } }, { rootMargin: "90% 0px" }).observe(show);

st.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || hand.held) return; lean.tx = (e.clientX / W) * 2 - 1; lean.ty = (e.clientY / H) * 2 - 1; loop.kick(); });
st.addEventListener("pointerleave", () => { lean.tx = lean.ty = 0; loop.kick(); });
// Sideways it lags a little behind the finger and comes round to its face when let go; up and down it tips by no more than TIP degrees.
let id = null, fx = 0, fy = 0, when = 0, fast = 0;
grab.addEventListener("pointerdown", (e) => { if (calm || scene < 1 || e.button || id !== null) return; id = e.pointerId; fx = e.clientX; fy = e.clientY; when = e.timeStamp; fast = 0; hand.goal = hand.at; hand.held = true; lean.tx = lean.ty = 0; grab.setPointerCapture(id); loop.kick(); });
grab.addEventListener("pointermove", (e) => {
  if (e.pointerId !== id) return;
  const d = ((e.clientX - fx) * (pc ? 150 : 170)) / pw; fast = lerp(fast, d / Math.max(1, e.timeStamp - when), 0.3); fx = e.clientX; when = e.timeStamp;
  hand.goal = clamp(hand.goal + d, hand.at - 110, hand.at + 110); // a fast swipe does not wind it up
  hand.tgoal = -TIP * Math.tanh(((e.clientY - fy) * 150) / grab.offsetHeight / TIP); loop.kick(); // the further, the heavier
});
const free = (e) => {
  if (e.pointerId !== id) return; id = null; hand.held = false; hand.tgoal = 0;
  const to = hand.goal + (e.type === "pointerup" && e.timeStamp - when < 80 ? clamp(fast * 160, -70, 70) : 0); hand.goal = Math.round(to / 360) * 360; loop.kick();
};
for (const n of ["pointerup", "pointercancel"]) grab.addEventListener(n, free);
