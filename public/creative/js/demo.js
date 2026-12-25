// "Take a look inside the app": six screens. A phone shows them all; on a computer a laptop shows the first three, closes, and the phone takes over. The words stand beside the device, it turns by hand.
import { $, $$, calm, clamp, ease, lerp, scrub, span, enhance, rotateGesture } from "./core.js";
import { lang } from "./lang.js";
import { isDark, onTheme } from "./theme.js";
import { screenURL } from "./screens.js";

enhance(".show", (signal) => {
  const L = (ru, en) => (lang === "ru" ? ru : en);
  const show = $(".show"), st = $(".st", show), title = $("h2", show), texts = $$(".demo li", show);
  const N = texts.length, STEP = 0.8, REST = 0.4, SWAP = 3, SLOW = 0.7; // a scene is STEP screens of scrolling; after scene SWAP the laptop gives way to the phone, that takes SLOW scenes more
  const DAY = ["#fff3e6", "#ffd45e", "#f9a8ec", "#a9cbff", "#b9e58f", "#c9b5ff", "#7fdccb"];
  const NIGHT = ["#241005", "#171f73", "#470f3e", "#073a5e", "#17400f", "#2f1d6b", "#053f39"]; // a deep shade of the same colour, the bright one goes into the words. Dark yellow turns brown, so yellow stands on blue, as on the first page
  let TONES = isDark() ? NIGHT : DAY;
  texts.forEach((li, i) => li.style.setProperty("--tone", DAY[i + 1]));
  const MOODS = ["rest", "main", "wink", "cool", "main", "wink", "cool"];
  const side = matchMedia("(min-width:901px),(min-width:640px) and (max-height:620px)"); // the same line is in css/demo.css
  const desk = matchMedia("(min-width:901px) and (min-height:501px)"); // and this one

  /* ---------- The stage ---------- */
  const add = (cls, html = "", tag = "div") => { const el = document.createElement(tag); el.className = cls; el.innerHTML = html; st.append(el); return el; };
  const BAR = `<div class="sb" aria-hidden="true"><b>9:41</b><span><svg viewBox="0 0 20 16"><path d="M1 13h3v3H1zM6 9h3v7H6zM11 5h3v11h-3zM16 0h3v16h-3z" fill="currentColor"/></svg><svg viewBox="0 0 22 16"><path d="M11 16 7.500 11.500a5.500 5.500 0 0 1 7 0zM4.200 7.800a10.500 10.500 0 0 1 13.600 0l-1.700 2a7.900 7.900 0 0 0-10.200 0zM.8 3.700a15.800 15.800 0 0 1 20.400 0l-1.700 2a13.200 13.200 0 0 0-17 0z" fill="currentColor"/></svg><svg viewBox="0 0 28 16"><path d="M3 1.500h19a2.500 2.500 0 0 1 2.500 2.500v8a2.500 2.500 0 0 1-2.500 2.500H3A2.500 2.500 0 0 1 .5 12V4A2.500 2.500 0 0 1 3 1.500zM26 5.500v5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/><path d="M3 4h14v8H3z" fill="currentColor"/></svg></span></div>`;
  const base = add("tone"), wave = add("tone");
  const rig = add("rig", `<div class="ph"><div class="gl"><div class="fr">${BAR}</div></div><div class="bk"><svg viewBox="0 0 72 72"><use href="#logo"/></svg></div></div>`);
  const glass = $(".fr", rig), pictures = texts.map((li) => $("img", li));
  glass.prepend(...pictures);
  // The layout, controls and fallback image work before either 3D renderer arrives.
  // On resolution redraw from the current scroll position, even after a jump or rotation.
  let shell, lap, phoneLoad, laptopLoad, failed = false, displayed = 0;
  const loadDevices = () => {
    phoneLoad ??= import("./body.js").then(({ phone }) => {
      if (signal.aborted) return;
      shell = phone(rig, { lazy: true, maxDpr: 2, paint: "#ff7a1f", mark: "img/lumi-face.webp", signal });
      loop.redraw();
    }, () => { /* Keep the flat HTML phone. */ });
    if (!desk.matches) return;
    laptopLoad ??= import("./laptop.js").then(({ laptop }) => {
      if (signal.aborted) return;
      lap = laptop(st, {
        signal, mark: "img/lumi-face.webp", paint: "#ff7a1f",
        onDisplay(view) { displayed = view; syncScreen(); },
        onDead: () => queueMicrotask(loop.redraw),
        screens: pictures.slice(0, SWAP).map((img) => screenURL(img.dataset.screen, lang, isDark(), "laptop")),
        bar: [L("Lumingo Файл Правка Вид Окно", "Lumingo File Edit View Window").split(" "), "9:41"],
      });
      wasPC = undefined;
      loop.redraw();
    }, () => { failed = true; loop.redraw(); });
  };
  const grab = add("grab"), lumi = add("lumi", `<i>${["rest", "main", "wink", "cool"].map((n) => `<img data-mood="${n}" fetchpriority="low" alt="" width="300" height="300">`).join("")}</i>`), body = $("i", lumi);
  lumi.setAttribute("aria-hidden", "true");

  /* ---------- Lumi: she sits on the edge, breathes, and leans when it moves under her ---------- */
  let mood = "";
  // All moods overlap. Native lazy loading would download all four on a direct jump.
  const face = async (m) => {
    if (!near || m === mood) return;
    const next = $(`[data-mood="${m}"]`, lumi);
    mood = m;
    if (!next.src) next.src = `img/lumi-${m}.webp`;
    try { await next.decode(); } catch { return; }
    if (m !== mood || signal.aborted) return;
    const first = !$(".on", lumi);
    for (const i of $$("img", lumi)) i.classList.toggle("on", i === next);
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
  show.classList.add("live");
  let W = 1, H = 1, pw = 1, tall = 1, cx = 0, cy = 0, lw = 1, extra = 0, F = { w: 1, x: 0, y: 0 }, POSE = [], // F: the phone; pw, tall, cx, cy: the device in front
     scene = -1, painted = "", near = false, pc = false, prev = 0, step = 0.016;
  const measure = () => {
    extra = desk.matches ? SLOW : 0; show.style.height = `${((N + REST + extra) * STEP + 1) * 100}svh`;
    if (near) loadDevices();
    pc = desk.matches && !failed && (!near || !lap || lap.wake()); show.classList.toggle("pc", pc);
    W = st.clientWidth; H = st.clientHeight; lw = lumi.offsetWidth;
    if (pc) { pw = Math.min(W * 0.46, H * 0.8, 980); cx = W * 0.6; cy = H * 0.55; lap?.size(pw); }
    shell?.size(); F = { w: rig.offsetWidth, x: rig.offsetLeft, y: rig.offsetTop }; if (!pc) { pw = F.w; cx = F.x; cy = F.y; }
    if (near && !pc) shell?.wake();
    const wide = side.matches, top = title.offsetTop + title.offsetHeight + lw * 0.86;
    tall = pw * (pc ? 0.86 : 2.058);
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
      if (pc && i >= SWAP) { // Lumi sits on the phone under the links of the bar
        const s = Math.min(1, (H * 0.96 - 58 - lw * 0.8) / (F.w * 2.058));
        POSE.push({ x: W * (0.5 + dir * 0.21) - F.x, y: 58 + lw * 0.8 + F.w * 1.029 * s - F.y, s, ry: yaw, rx: 0, rz: 0, seat: -0.2 }); return;
      }
      const x = pc ? W * (0.5 + offset) - cx : wide ? 0 : pw * offset * 0.23;
      const y = pc ? 0 : phoneTop + tall / 2 - cy;
      POSE.push({ x, y, s: pc ? scale : 1,
        ry: yaw * (wide ? 1 : 0.35), rx: pc ? pitch : 0, rz: wide ? 0 : yaw * 0.09,
        seat: -0.26 }); // Lumi keeps her place, only the device moves
    });
    front.is = null;
  };
  /** What a hand takes hold of: the laptop or the phone. */
  const front = (w, h) => { if (front.is === w) return; front.is = w; front.h = h; grab.style.width = `${w}px`; grab.style.height = `${h}px`; };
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
  /** Lumi on the upper edge of the phone: where she stands on the stage. `v` is the pose of the phone, `at` her seat. */
  const perch = (v, at) => {
    const r = Math.PI / 180, tilt = v.rz * r, nod = v.rx * r, edge = F.w * 1.029 * v.s, q = 1700 / (1700 + edge * Math.sin(nod)), off = F.w * at * v.s * Math.abs(Math.cos(v.ry * r)), rise = edge * Math.cos(nod); // the edge comes nearer or goes away with the tip, 1700 is the perspective of .rig
    return [(F.x + v.x - W / 2 + off * Math.cos(tilt) + rise * Math.sin(tilt)) * q + W / 2, (F.y + v.y - H / 2 + off * Math.sin(tilt) - rise * Math.cos(tilt)) * q + H / 2, tilt];
  };
  // Which scene a place of the page shows and the other way round: the pages with the laptop and without it differ in length (public/door/place.js).
  show.scene = {
    at(p) { const z = p * (N + REST + extra); return z < SWAP ? z : z < SWAP + 1 + extra ? SWAP + (z - SWAP) / (1 + extra) : z - extra; },
    to(u) { return (u < SWAP ? u : u < SWAP + 1 ? SWAP + (u - SWAP) * (1 + extra) : u + extra) / (N + REST + extra); },
  };
  // Keep the fallback independent of the animated rig and its measurements.
  const spare = add("spare", "", "img"), link = add("retry", "", "a"), go = $(".where .go");
  spare.alt = ""; spare.hidden = link.hidden = true;
  link.href = go.href; link.target = go.target; link.rel = go.rel; link.textContent = go.textContent;
  function syncScreen() {
    const picture = pictures[scene - 1];
    const missing = pc && scene > 0 && scene <= SWAP && displayed !== scene;
    const failed = (picture && picture.complete && !picture.naturalWidth)
      || (missing && spare.src === picture.src && spare.complete && !spare.naturalWidth);
    const useLink = failed && (missing || !pc || scene > SWAP);
    show.toggleAttribute("data-spare", missing || !!useLink);
    // The old bitmap can remain visible until the next request finishes.
    // In that interval keep the project's link available under the new caption.
    if (missing && !failed && spare.src !== picture.src) spare.src = picture.src;
    spare.hidden = !missing || !spare.complete || !spare.naturalWidth || !!failed;
    link.hidden = !useLink && !(missing && spare.hidden);
  }
  spare.addEventListener("error", syncScreen, { signal });
  spare.addEventListener("load", syncScreen, { signal });
  for (const picture of pictures) {
    picture.addEventListener("error", syncScreen, { signal });
    picture.addEventListener("load", syncScreen, { signal });
  }
  const stepAt = (p) => {
    const u = Math.min(show.scene.at(p), N), k = Math.min(Math.floor(u), N - 1);
    const swap = pc && k === SWAP, late = pc && k > SWAP;
    const progress = span(u - k, swap ? 0.18 : 0.3, 0.95);
    const t = calm ? Math.round(progress) : progress, n = t < 0.5 ? k : k + 1;
    return { k, swap, late, t, n, phoneIndex: Math.max(pc ? SWAP : 0, n - 1), laptopIndex: clamp(n - 1, 0, SWAP - 1) };
  };
  // The six images share the same rectangle. Native lazy loading alone
  // would fetch all six on a jump. Prefer the selected step, then its neighbours.
  let pendingScreen;
  function prepare(index) {
    const selected = pictures[index];
    if (selected === pendingScreen) return;
    pendingScreen = selected;
    selected.fetchPriority = "high";
    selected.loading = "eager";
    const neighbours = () => {
      if (selected !== pendingScreen || signal.aborted) return;
      for (const i of [index + 1, index - 1]) {
        const img = pictures[i];
        if (!img || (pc && i < SWAP) || img.loading !== "lazy") continue;
        img.fetchPriority = "low";
        img.loading = "eager";
      }
    };
    selected.decode().then(neighbours, neighbours);
  }
  let wasPC;
  const draw = (p, now) => {
    const { k, swap, late, t, n, phoneIndex, laptopIndex } = stepAt(p);
    const busy = springs(now), e = ease(t), a = POSE[k], b = POSE[k + 1], up = k ? 0 : Math.sin(t * Math.PI), mix = (n) => lerp(a[n], b[n], e);
    if (n !== scene || pc !== wasPC) {
      scene = n; wasPC = pc;
      if (near || (p > 0 && p < 1)) prepare(phoneIndex);
      face(MOODS[n]); lap?.show(laptopIndex);
      pictures.forEach((m, i) => m.classList.toggle("on", i === phoneIndex));
      glass.classList.toggle("pale", n === 5);
      show.dataset.scene = n;
      syncScreen();
    }
    base.style.background = TONES[k]; wave.style.background = TONES[k + 1];
    wave.style.opacity = ease(span(t, 0.12, 0.86));
    const tone = TONES[n];
    if (tone !== painted) { painted = tone; show.style.backgroundColor = tone; show.dataset.page = tone; show.style.setProperty("--low", tone); }
    if (pc && k >= SWAP - 1) shell?.wake(); // the phone gets ready behind the scenes
    show.classList.toggle("both", swap && t > 0.3); show.classList.toggle("late", late || (swap && t > 0.8));
    const turn = hand.at + lean.x * 9, shift = up * pw * 0.05;
    let moving = false, spot, held; // where Lumi stands; the device under the hand
    if (pc && !late) {
      // The lid comes down, the closed laptop shows its back with Lumi's face and sinks out of the picture.
      const shut = swap ? ease(span(t, 0, 0.4)) : 0, sink = swap ? span(t, 0.42, 0.8) ** 2 : 0, v = swap ? { ...a } : { x: mix("x"), y: mix("y"), s: mix("s"), rx: mix("rx"), ry: mix("ry"), rz: mix("rz") };
      const pose = { x: cx + v.x, y: cy + v.y + shift + sink * H * 0.95, s: v.s * (1 - up * 0.1), rx: lerp(v.rx - lean.y * 5 - hand.tip, 34, shut), ry: v.ry * (1 - shut * 0.6) + turn, rz: v.rz * 0.5, open: lerp(103, 0, shut) };
      lap?.pose(pose, now);
      const seat = swap ? a.seat : mix("seat"), [tx, ty] = lap?.tip(Math.cos((pose.ry * Math.PI) / 180) < 0 ? -seat : seat) ?? [0, -tall / 2];
      spot = [pose.x + tx, pose.y + ty, (pose.rz * Math.PI) / 180]; held = pose; if (!swap || t < 0.5) front(pw, tall);
    }
    if (!pc || late || swap) {
      // On a computer the phone rises after the laptop has closed, back first, and turns to the reader on the way.
      const rise = swap ? ease(span(t, 0.36, 0.86)) : 1, round = swap ? 1 - ease(span(t, 0.56, 1)) : 0, from = swap ? b : a, v = (q) => (swap ? from[q] : mix(q));
      const pose = { x: v("x"), y: v("y") + (pc ? 0 : shift) + (1 - rise) * H * 1.25, s: v("s") * (1 - up * 0.1), rx: v("rx") - lean.y * 6 + up * 5 + hand.tip, ry: v("ry") + turn + round * 180, rz: v("rz") - round * 7 };
      if (shell) moving = shell.pose(pose, now);
      else $(".ph", rig).style.transform = `translate(${pose.x}px,${pose.y}px) scale(${pose.s})`;
      const there = perch(pose, v("seat")), own = { ...pose, x: F.x + pose.x, y: F.y + pose.y };
      if (!swap) { spot = there; held = own; front(F.w, F.w * 2.058); } else {
        const hop = span(t, 0.4, 0.74), h = ease(hop); // she jumps over from the lid
        spot = [lerp(spot[0], there[0], h), lerp(spot[1], there[1], h) - Math.sin(hop * Math.PI) * H * 0.2, lerp(spot[2], there[2], h)];
        if (t >= 0.5) { held = own; front(F.w, F.w * 2.058); }
      }
    }
    // The grab surface travels with the model, including during a reversal.
    grab.style.transform = `translate(${held.x}px,${held.y}px) translate(-50%,-50%) scale(${held.s})`;
    const leaning = swing(spot[0], hand.v, step);
    lumi.style.transform = `translate(${spot[0] - lw / 2}px,${spot[1] - lw * 0.83}px) rotate(${spot[2]}rad) rotate(${sway.a * 0.45}deg) skewX(${sway.a * -0.55}deg)`;
    const gone = span(t, 0, swap ? 0.2 : 0.32);
    title.style.opacity = k ? 0 : 1 - gone; title.style.transform = `translateY(${k ? 0 : -gone * 40}px)`;
    texts.forEach((li, i) => {
      const incoming = i === k, v = incoming ? span(t, swap ? 0.74 : 0.6, 1) : i === k - 1 ? 1 - gone : 0, q = 1 - (1 - v) ** 3;
      li.style.opacity = q; if (!v) return;
      li.style.transform = pc ? `translateX(${(parseFloat(li.style.left) < W * 0.3 ? -30 : 30) * (1 - q)}px)` : `translateY(${(incoming ? 14 : -14) * (1 - q)}px)`;
    });
    return busy || moving || leaning;
  };
  const loop = scrub(show, draw, { measure, signal });
  document.fonts.ready.then(loop.redraw); onTheme((dark) => { TONES = dark ? NIGHT : DAY; loop.redraw(); }, signal);
  for (const m of [side, desk]) m.addEventListener("change", loop.redraw, { signal });
  // Use spare time just ahead of the WebGL activation zone on desktop.
  if (window.requestIdleCallback) {
    let idle = 0;
    const ahead = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !desk.matches || idle) return;
      ahead.disconnect();
      loadDevices();
      laptopLoad.then(() => {
        if (signal.aborted || !lap || near) return;
        idle = requestIdleCallback((deadline) => {
          if (desk.matches && deadline.timeRemaining() > 10) lap.prepare();
        });
      });
    }, { rootMargin: "180% 0px" });
    ahead.observe(show);
    signal.addEventListener("abort", () => { ahead.disconnect(); cancelIdleCallback(idle); }, { once: true });
  }
  // Warm the first mobile screenshot without waking WebGL. A jump into the
  // middle bypasses this path so the requested step retains first priority.
  const ahead = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    ahead.disconnect();
    loadDevices();
    if (!desk.matches && entry.boundingClientRect.top > innerHeight && !navigator.connection?.saveData) {
      pictures[0].loading = "eager";
    }
  }, { rootMargin: `0px 0px ${innerHeight * 2}px` });
  ahead.observe(show);
  signal.addEventListener("abort", () => ahead.disconnect(), { once: true });
  const view = new IntersectionObserver(([e]) => {
    near = e.isIntersecting;
    show.classList.toggle("near", near);
    if (near) {
      wasPC = undefined; // resolve the selected screen and mood even if the step hasn't changed
      loop.redraw();
      loop.kick();
    }
  }, { rootMargin: "90% 0px" });
  view.observe(show);
  signal.addEventListener("abort", () => view.disconnect());

  st.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || hand.held) return; lean.tx = (e.clientX / W) * 2 - 1; lean.ty = (e.clientY / H) * 2 - 1; loop.kick(); });
  st.addEventListener("pointerleave", () => { lean.tx = lean.ty = 0; loop.kick(); });
  // Sideways it lags a little behind the finger and comes round to its face when let go; up and down it tips by no more than TIP degrees.
  let fx = 0, fy = 0, when = 0, fast = 0;
  rotateGesture(grab, signal, (e) => {
    if (scene < 1) return false;
    fx = e.clientX; fy = e.clientY; when = e.timeStamp; fast = 0;
    hand.goal = hand.at; hand.held = true; lean.tx = lean.ty = 0; loop.kick();
  }, (e) => {
    const d = ((e.clientX - fx) * (front.is === pw && pc ? 150 : 170)) / front.is; fast = lerp(fast, d / Math.max(1, e.timeStamp - when), 0.3); fx = e.clientX; when = e.timeStamp;
    hand.goal = clamp(hand.goal + d, hand.at - 110, hand.at + 110); // a fast swipe does not wind it up
    hand.tgoal = -TIP * Math.tanh(((e.clientY - fy) * 150) / front.h / TIP); loop.kick(); // the further, the heavier
  }, (e) => {
    hand.held = false; hand.tgoal = 0;
    const to = hand.goal + (e.type === "pointerup" && e.timeStamp - when < 80 ? clamp(fast * 160, -70, 70) : 0); hand.goal = Math.round(to / 360) * 360; loop.kick();
  });
});
