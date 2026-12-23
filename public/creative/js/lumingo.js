// The Lumingo page is one day of learning: the scroll walks Lumi through a town, the visitor picks up four words, orders a coffee with them and sees how far the minutes of a day reach.
import { $, $$, calm, clamp, ease, lerp, scrub, span } from "./core.js";
import { lang, tr } from "./lang.js";
import { WORDS, lettering, meaning, orders, reply, target } from "./town-lesson.js";
import { ISLAND, PIER, PLANKS, VAN, hour } from "./town-plan.js";

const root = $(".town"), st = $(".st", root), cv = $("canvas", st), cues = $$(".cue", st), order = $(".order"), line = $(".line"), tray = $$(".tray li"), chips = $$(".chip"), tell = $(".tell"), shout = $(".shout"), gloss = $(".gloss"), range = $("#m");
const mild = (t) => t * t * (3 - 2 * t);

/* ---------- The day in screens of scroll ---------- */
const LENGTH = 9.2, HOLD = [[1.25, 2], [2.5, 3.2], [3.7, 4.35], [4.85, 5.5]], CAFE = [6.1, 7.3], SEA = [7.95, LENGTH];
const between = (keys) => (s) => { let i = 0; while (i < keys.length - 2 && s >= keys[i + 1][0]) i++; const [a, ...A] = keys[i], [b, ...B] = keys[i + 1], t = mild(span(s, a, b)); return A.map((v, j) => lerp(v, B[j], t)); };
// eye x y z, look at x y z, field of view, slide of the picture x y
const HERO = [6, 15, 60, 23, 3, -4, 37, 0, 0.1], HEROT = [-13, 18, 52, 9, 3.4, -4, 50, 0, 0.26];
const shots = (wide) => {
  // Keep the whole word beside the desktop card or above the mobile card, including on tall phones.
  const near = ({ x, w }, side) => {
    const aspect = innerWidth / innerHeight;
    const d = 2 + w / (aspect * (wide ? 0.27 : 0.78));
    return wide ? [x + side * 4.5, 4.6, Math.max(17.5, d), x, 2.5, 1.8, 34, 0.38, -0.04]
      : [x + side * 4, 5.4, Math.max(23.8, d), x, 2.6, 1.8, 50, 0, 0.3];
  };
  const K = [[0, ...(wide ? HERO : HEROT)], [0.25, ...(wide ? HERO : HEROT)]];
  WORDS.forEach((w, i) => { const v = near(w, i % 2 ? 1 : -1); K.push([HOLD[i][0], ...v], [HOLD[i][1], ...v]); });
  const cafe = wide ? [50, 4.2, 17.5, 52, 2.7, 1, 34, 0.26, 0.06] : [50, 4.8, 23, 52, 3, 1, 50, 0, 0.3], sea = wide ? [71, 10, 46, 85.5, 1.8, 2, 34, 0, -0.12] : [52, 11.5, 20.5, 80, 0, 4.2, 56, 0, -0.12];
  K.push([CAFE[0], ...cafe], [CAFE[1], ...cafe], [SEA[0], ...sea], [LENGTH, ...sea]);
  return between(K);
};
const daylight = between([[0, 0], [4, 0.4], [6.1, 0.56], [7.3, 0.66], [8, 0.74], [8.5, 0.8], [LENGTH - 0.02, 1], [LENGTH, 1]]);

/* Lumi: along the road, then up onto the letters of every word. */
const top = (i) => WORDS[i].top - 0.12;
let SPOTS = [];
const settle = () => { SPOTS = [[0, 1.3, 0, 4.3], ...WORDS.map((w, i) => [i, w.x + [1.2, -2.6, 1.7, -1.9][i], top(i), 2.25]), [0, 49.6, 0.62, 4.85], [0, PIER - 1.4, 0, 4.4]]; };
const LEGS = [[0.3, HOLD[0][0]], [HOLD[0][1], HOLD[1][0]], [HOLD[1][1], HOLD[2][0]], [HOLD[2][1], HOLD[3][0]], [HOLD[3][1], CAFE[0]], [CAFE[1], 7.75]];
const walk = (s) => {
  let i = 0; while (i < LEGS.length - 1 && s >= LEGS[i + 1][0]) i++;
  const t = span(s, ...LEGS[i]), a = SPOTS[i], b = SPOTS[i + 1], down = span(t, 0, 0.2), go = span(t, 0.12, 0.86), up = span(t, 0.78, 1), x = lerp(a[1], b[1], mild(go));
  const arc = (k, from, to) => lerp(from, to, k) + Math.sin(k * Math.PI) * 1.5 * (Math.abs(from - to) > 0.2 ? 1 : 0), high = t < 0.5 ? arc(down, a[2], 0) : arc(up, 0, b[2]);
  const stride = go > 0.1 && go < 0.95 ? Math.abs(Math.sin(x * 1.05)) : 0;
  const roof = mild(span(x, VAN.x - 4.7, VAN.x - 3.2)) * (1 - mild(span(x, VAN.x + 2.6, VAN.x + 4))); // the post van is in the way: over its roof, not behind it
  return { x, y: Math.max(high, roof * VAN.roof) + Math.sin(roof * Math.PI) * 0.7 + stride * (roof > 0.5 ? 0.2 : 0.42), z: lerp(t < 0.5 ? lerp(a[3], 4.3, down) : lerp(4.3, b[3], up), VAN.z, roof), hop: stride };
};

/* ---------- Words: a chip flies off the letters into the pocket ---------- */
let world = null, wide = true, stage = -1, had = 0, done = false, cheer = 0, here = false, night = null;
const chipOf = (id) => chips.find((c) => c.dataset.w === id);
const collect = (n) => {
  if (n === had) return;
  WORDS.forEach((w, i) => {
    const c = chipOf(w.id), on = i < n; if (c.classList.contains("got") === on) return;
    c.classList.toggle("got", on);
    if (!on && !done && c.parentNode === line) home(c);
    if (on && !calm && world && n === had + 1) {
      const r = c.getBoundingClientRect(), o = st.getBoundingClientRect(), [x, y] = world.project([w.x, w.mid, 1.4]), dx = x + o.left - r.left - r.width / 2, dy = y + o.top - r.top - r.height / 2;
      c.animate([{ transform: `translate(${dx}px,${dy}px) scale(3.4) rotate(-8deg)`, opacity: 0 }, { transform: `translate(${dx * 0.8}px,${dy * 1.12}px) scale(2.6) rotate(6deg)`, opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }], { duration: 900, easing: "cubic-bezier(.5,0,.15,1)" });
    }
  });
  had = n;
};
/* Moves an element to a new parent and lets it travel there instead of jumping. */
const carry = (el, to) => { const a = el.getBoundingClientRect(); to.append(el); const b = el.getBoundingClientRect(); if (!calm) el.animate({ transform: [`translate(${a.left - b.left}px,${a.top - b.top}px)`, "none"] }, { duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" }); };
const slot = new Map(chips.map((c) => [c, c.parentNode])), home = (c) => carry(c, slot.get(c));

/* ---------- The order ---------- */
for (const w of WORDS) {
  const chip = chipOf(w.id);
  chip.lang = target; chip.textContent = w.label;
}
$("b", gloss).lang = shout.lang = target;
shout.dataset.text = reply;
let voice = null, back = 0;
const listen = () => { voice = speechSynthesis.getVoices().filter((v) => v.lang.split(/[-_]/)[0].toLowerCase() === target).sort((a, b) => b.localService - a.localService)[0] ?? null; for (const b of $$(".ear")) b.hidden = !voice; };
if ("speechSynthesis" in window) { listen(); speechSynthesis.addEventListener?.("voiceschanged", listen); }
const say = (text) => { if (!voice) return; const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 0.88; speechSynthesis.cancel(); speechSynthesis.speak(u); };
$$(".ear").forEach((b, i) => { b.onclick = () => say(WORDS[i].label); });
const check = () => {
  const said = $$(".chip", line).map((c) => c.dataset.w);
  if (said.length < 4) { tell.textContent = tr("Нажимайте на слова по порядку."); return; }
  const phrase = orders[said.join(" ")];
  if (phrase) {
    done = true; cheer = performance.now(); order.classList.add("done"); for (const c of chips) c.disabled = true;
    tell.textContent = tr("Вы заказали кофе. Это и была задача на сегодня, завтра будет следующая."); shout.classList.add("on"); $("h2", tell.parentNode).textContent = tr("Заказ принят"); say(phrase); loop.kick(); return;
  }
  tell.textContent = tr(said[0] !== "hola" ? "Почти. Начните с приветствия." : "Почти. После приветствия скажите «Can I get», а «please» оставьте напоследок.");
  back = setTimeout(() => { for (const c of $$(".chip", line)) home(c); }, 1700); // the words go home by themselves, the hint stays
  if (!calm) line.animate({ transform: ["none", "translateX(-9px)", "translateX(8px)", "translateX(-5px)", "none"] }, 380);
};
for (const c of chips) c.onclick = () => { clearTimeout(back); if (c.parentNode === line) home(c); else { carry(c, line); say(c.textContent); } check(); };

/* ---------- The bridge: six study days a week for nine months, one plank for every six hours ---------- */
let laid = 0, minutes = +range.value;
const planks = Array.from({ length: PLANKS }, () => ({ k: 0, v: 0 }));
const count = () => {
  minutes = +range.value;
  const h = Math.round((274 * (6 / 7) * minutes) / 60), r = h / 180, word = h % 10 === 1 && h % 100 !== 11 ? "час" : h % 10 > 1 && h % 10 < 5 && !(h % 100 > 11 && h % 100 < 15) ? "часа" : "часов";
  laid = Math.min(PLANKS, Math.floor(h / 6)); $(".sum b").textContent = h; $(".sum span").textContent = lang === "en" ? "hours in 9 months" : `${word} за 9 месяцев`; $(".drag output").textContent = minutes;
  range.style.setProperty("--v", (minutes - 10) / 50); $(".verdict").textContent = tr(r >= 1 ? "Хватит" : r >= 0.8 ? "Реально, при регулярности" : "Пока не хватает");
  range.setAttribute("aria-valuetext", lang === "en" ? `${minutes} minutes a day, ${h} hours. ${$(".verdict").textContent}` : `${minutes} минут в день, ${h} ${word}. ${$(".verdict").textContent}`);
};
range.oninput = () => { count(); loop?.kick(); }; count();

/* ---------- Without a graphics card the same walk is a row of pictures, taken in the same town: [picture, hour, what a narrow screen shows of it] ---------- */
const STILLS = [["start", 0, 12], ["hola", 0.12, 89], ["quisiera", 0.27, 89], ["cafe", 0.36, 89], ["favor", 0.47, 89], ["luz", 0.6, 75], ["sea", 0.77, 72], ["served", 0.6, 75], ["island", 1, 72]];
let plain = false, still = -1;
const paint = (n) => {
  if (n === still) return; still = n; const [name, , focus] = STILLS[n], m = new Image();
  const folder = name === "sea" || name === "island" ? "" : `${target}/`;
  m.className = "still"; m.alt = ""; m.src = `img/town/${folder}${name}.webp`; m.style.objectPosition = `${focus}% 50%`;
  m.decode().then(() => {
    if (still !== n) return; const rest = $$(".still", st), alone = () => { if (still === n) for (const o of rest) o.remove(); };
    $(".intro").before(m); if (calm) alone(); else m.animate({ opacity: [0, 1] }, 400).finished.then(alone, alone);
  }, () => {});
};

/* ---------- One frame ---------- */
let shot = shots(true), loop = null, last = 0, sea = PIER - 1.4, lean = [0, 0], aim = [0, 0], cup = 0, seen = -1, busy = false;
const show = (n) => { if (n === stage) return; stage = n; cues.forEach((c, i) => { const on = i === n || (n === 6 && i === 7); c.classList.toggle("on", on); c.inert = !on; }); };
const draw = (p, now) => {
  const calls = p !== seen || busy, going = calls && now - last < 60; // the sea alone is content with 30 frames a second, a scroll or a jump gets them all
  if (world && !calm && !calls && now - last < 30) return here;
  const s = p * LENGTH, dt = clamp((now - last) / 1000, 0, 0.05), time = now / 1000; last = now; seen = p;
  const at = HOLD.findIndex(([a, b]) => s > a - 0.2 && s < b + 0.12), atCafe = s > CAFE[0] - 0.2 && s < CAFE[1] + 0.05, atSea = s > SEA[0] - 0.35;
  show(s < 0.45 ? 0 : at >= 0 ? at + 1 : atCafe ? 5 : atSea ? 6 : -1);
  collect(HOLD.filter(([a]) => s > a + 0.3).length);
  order.classList.toggle("on", s > HOLD[0][0] - 0.3 && s < CAFE[1] + 0.05); order.classList.toggle("open", atCafe);
  for (const c of chips) { const off = !atCafe || done; if (c.disabled !== off) c.disabled = off; }
  if (!atCafe) shout.classList.remove("on");
  if (plain && stage >= 0) paint(stage === 5 && done ? 7 : stage === 6 && laid === PLANKS ? 8 : stage);
  const day = plain ? STILLS[Math.max(0, still)][1] : daylight(s)[0], o = hour(day), dark = o.night[0] > 0.4, page = `rgb(${o.top.map((v) => Math.round(v * 32) * 8).join(" ")})`;
  if (page !== night) { night = page; root.dataset.page = page; root.dataset.bar = dark ? "light" : "dark"; st.classList.toggle("dark", dark); }
  if (!world) return false;

  // planks fall one after another, each with a small bounce
  const open = s > 7.45; let ready = 0;
  planks.forEach((q, i) => {
    const goal = open && i < laid && (!i || planks[i - 1].k > 0.35) ? 1 : i + 1 < PLANKS && planks[i + 1].k > 0.6 && open ? 1 : 0;
    if (calm) { q.k = open && i < laid ? 1 : 0; q.v = 0; } else for (let j = 0; j < 3; j++) { q.v += ((goal - q.k) * 420 - q.v * 26) * (dt / 3); q.k += q.v * (dt / 3); }
    if (q.k > 0.8) ready = i + 1;
  });
  const across = ready === PLANKS, goal = ready ? (across ? ISLAND - 3.4 : PIER + ready - 1) : PIER - 1.4, gap = goal - sea, stride = clamp(gap * 2.2, -13, 13) * dt; sea = calm ? goal : sea + (Math.abs(stride) > Math.abs(gap) ? gap : stride);
  const onSea = span(s, 7.6, 7.9), w = walk(s), moving = onSea > 0.5 && Math.abs(gap) > 0.12, joy = done ? span(now - cheer, 0, 900) : 0;
  cup = done ? (calm ? 1 : Math.min(1, joy * 1.6)) : 0;
  const x = lerp(w.x, sea, onSea), jump = moving ? Math.abs(Math.sin(sea * 1.3)) : w.hop, y = lerp(w.y, 0, onSea) + (moving ? jump * 0.5 : 0) + (atCafe && joy > 0 && joy < 1 ? Math.abs(Math.sin(joy * Math.PI * 2)) * 1.1 : 0);
  const h = laid / PLANKS, pose = onSea > 0.5 ? (across ? "cool" : moving ? "main" : h < 0.8 ? "support" : "main") : atCafe ? (done ? "cool" : "main") : at >= 0 && s > HOLD[at][0] + 0.25 ? "wink" : "main";
  const breath = calm ? 1 : 1 + Math.sin(time * 2.6) * 0.018 - (1 - jump) * (moving || w.hop ? 0.09 : 0);
  lean = lean.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 5)));
  busy = !calm && (moving || (joy > 0 && joy < 1) || lean.some((v, i) => Math.abs(aim[i] - v) > 0.004) || planks.some((q) => Math.abs(q.v) > 0.02));
  const c = shot(s), away = Math.hypot(c[0] - c[3], c[2] - c[5]) * 0.035;
  world.draw({ cam: { eye: [c[0] + lean[0] * away, c[1] - lean[1] * away * 0.5, c[2]], at: c.slice(3, 6), fov: c[6], shift: c.slice(7) }, day, time: calm ? 0 : time, going, planks: planks.map((q) => q.k), cup, cat: { x, y, z: lerp(w.z, 4.4, onSea), size: wide ? 2.1 : 2.3, squash: breath, tilt: jump ? Math.sin(x * 1.05) * 0.1 : 0, pose } });
  if (shout.classList.contains("on")) { const [a, b] = world.project([53, 2.9, 0.4]); shout.style.transform = `translate(${Math.min(a, st.clientWidth - (wide ? 320 : 236))}px,${b}px)`; }
  return here && !calm && (busy || !world.lazy); // the sea and the steam never stop while they can be seen
};
const measure = () => { wide = innerWidth > 1000; shot = shots(wide); world?.size(); };
loop = scrub(root, draw, { measure });
new IntersectionObserver(([e]) => { here = e.isIntersecting; if (here) loop.kick(); }).observe(root);
const flat = () => { world = null; plain = true; root.classList.remove("ready"); root.classList.add("plain"); loop.redraw(); };
import("./town.js").then((m) => m.town(cv)).then((t) => { if (!t) return flat(); world = t; settle(); root.classList.add("ready"); loop.redraw(); loop.kick(); }).catch((e) => { console.warn(e); flat(); });
cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); flat(); });

/* Every sign of the street explains itself. */
const point = (e) => {
  const r = st.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = world?.sign(x, y);
  if (e.pointerType === "mouse") aim = [x / r.width - 0.5, y / r.height - 0.5];
  gloss.classList.toggle("on", Boolean(s)); cv.style.cursor = s ? "help" : ""; if (!s) return;
  $("b", gloss).textContent = lettering(s.text); $("span", gloss).textContent = s.text === "B1" ? tr("Можно жить и работать") : meaning(s.text); const [a, b] = world.tip(s); gloss.style.transform = `translate(${clamp(a, 110, r.width - 110)}px,${b}px)`;
};
cv.addEventListener("pointermove", point); cv.addEventListener("pointerdown", (e) => { point(e); const s = $("b", gloss).textContent; if (gloss.classList.contains("on") && s !== "B1") say(s.toLowerCase()); });
cv.addEventListener("pointerleave", () => gloss.classList.remove("on")); addEventListener("scroll", () => gloss.classList.remove("on"), { passive: true });

/* ---------- The product itself: five steps, one screen ---------- */
{
  const B = $$(".demo button"), S = $$(".screen img");
  const pick = (n) => { B.forEach((b, i) => b.setAttribute("aria-pressed", String(i === n))); S.forEach((m, i) => m.classList.toggle("on", i === n)); };
  B.forEach((b, i) => { b.onclick = () => pick(i); b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") pick(i); }); });
}
