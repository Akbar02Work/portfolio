import { STORY, createApp } from "./app.js";
import { loudAt, trace } from "./trace.js";
import { $, $$, calm, clamp, ease, lerp, motion, out, scrub, span, enhance, rotateGesture, turntable, paused, onPause, arrived } from "./core.js";
import { lang, tr } from "./lang.js";
import { onTheme } from "./theme.js";
import { current, onTint, swatches } from "./tint.js";
import { phone } from "./body.js";

enhance(".story", (signal) => {
  const { mine, play, screens } = createApp(signal);
  $(".tint h2").textContent = tr("Покрасьте страницу");
  $(".tint p").textContent = tr("В приложении можно сменить акцентный цвет. Здесь тоже.");
  for (const option of $$(".place .pl")) {
    const button = document.createElement("button");
    button.className = option.className;
    button.setAttribute("aria-pressed", "false");
    button.append(...option.childNodes);
    option.replaceWith(button);
  }
  /* The whole story happens around one phone. Distances are in screens of scrolling. */
  const TALK = 2.15, FIRST = 2.85, FIND = 3.7, CHAT = 4.75, PLACE = 5.95, PAINT = 7.2, FIN = 8.3, LENGTH = FIN + 1.25, TURN = 0.44;
  const story = $(".story"), st = $(".story .st"), rig = $(".rig"), ph = $(".ph"), shell = phone(rig, { after: arrived, signal }), glass = $(".fr"), stacked = matchMedia("(max-width:539px),(max-width:1000px) and (max-aspect-ratio:1199/1000),(max-aspect-ratio:999/1000)"), low = matchMedia("(min-width:540px) and (max-height:520px) and (min-aspect-ratio:6/5)"), wide = () => !stacked.matches;
  story.style.height = `${(LENGTH + 1) * 100}svh`;

  /* One swipe on a phone runs past the whole first scene. The first time a page that rolls on by itself comes to the place where the words have landed in the note, it stops there. */
  if (matchMedia("(pointer:coarse)").matches && !calm && scrollY < 8 && !location.hash) {
    const root = document.documentElement, once = new AbortController(), on = { passive: true, signal: once.signal };
    signal.addEventListener("abort", () => once.abort(), { once: true });
    let held = false;
    addEventListener("touchstart", () => { held = true; }, on);
    for (const type of ["touchend", "touchcancel"]) addEventListener(type, (e) => { held = e.touches.length > 0; }, on);
    addEventListener("scroll", () => {
      const over = story.getBoundingClientRect().top + TALK * 0.93 * st.clientHeight;
      if (over > 0) return;
      once.abort();
      if (held || over < -innerHeight) return; // led there by the finger, or a jump from the menu
      root.style.overflow = "hidden"; // the only thing that ends the run of the page in every browser
      scrollTo({ top: scrollY + over, behavior: "instant" });
      setTimeout(() => { root.style.overflow = ""; }, 60);
    }, on);
  }

  /* ---------- Speech: words appear with the voice, then settle into the note ---------- */
  // The phone shows the list with an empty note. Every kept word flies to its own place in it and becomes the real one.
  const W = STORY.words, T = W.map((w) => w[1]), END = STORY.end;
  const say = $(".say.main"), copy = $(".dk .say"), who = $(".who"), ends = $$(".end"), hear = $(".hear");
  for (const root of [say, copy]) W.forEach(([t, , kind]) => {
    const s = document.createElement("span"), n = document.createElement("i");
    n.textContent = t; if (kind !== "k") s.className = kind;
    s.append(n); root.append(s, " ");
  });
  const E = [...say.children], D = [...copy.children];
  let nth = 0;
  const settled = W.map((w) => (w[2] === "k" ? mine.words[nth++] : null));
  let M = [], early = false, box = null; // box: the glass without its tilt, for the two halves of the text

  const talk = (p, tilt, sink) => {
    // A replay started while the button fades must also stop on exit.
    const hidden = p > 0.12;
    if (p > 0.02 && (!early || (hidden && hear.dataset.s === "on"))) {
      early = true; leave(); speak(END + 2); ui("end");
    }
    if (p <= 0.02) early = false;
    ink.scroll(p);
    const g = span(p, 0.03, 0.28);
    E.forEach((e, i) => {
      const m = M[i]; if (!m) return;
      if (m.h) { const t = ease(span(p, 0.1 + i * 0.008, 0.24 + i * 0.008)); e.style.opacity = 1 - t; e.style.transform = `translateY(${t * -0.2}em)`; D[i].style.opacity = 0; return; }
      if (m.f) { const t = clamp(g * 1.7 - i * 0.045); e.style.transform = `translateY(${t * t * 75}vh) rotate(${t * m.d}deg)`; e.style.opacity = 1 - t * t; D[i].style.opacity = 0; return; }
      const from = 0.37 + m.k * 0.018, t = ease(span(p, from, from + 0.17)), done = span(p, from + 0.165, from + 0.2);
      e.style.transform = D[i].style.transform = `translate(${m.dx * t}px,${m.dy * t - Math.sin(t * Math.PI) * m.up}px) rotate(${Math.sin(t * Math.PI) * m.r}deg) scale(${lerp(1, m.sx, t)},${lerp(1, m.sy, t)})`;
      settled[i].style.opacity = Math.min(1, done * 2); // the real word appears under the flying one, only then the flying one leaves
      e.style.opacity = D[i].style.opacity = 1 - clamp(done * 2 - 1);
    });
    say.style.visibility = copy.style.visibility = p > 0.8 ? "hidden" : "visible";
    if (box && p <= 0.8) { // white words outside the screen, dark ones over it: one text, two clips along the tilted glass
      const a = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), cx = box.cx, cy = box.cy + sink, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [cx + (x * box.w * c - y * box.h * s) / 2, cy + (x * box.w * s + y * box.h * c) / 2]);
      const at = (o) => q.map(([x, y]) => `${(x - o[0]).toFixed(1)}px ${(y - o[1]).toFixed(1)}px`), o = box.say, F = 4000, inner = at(o);
      copy.style.clipPath = `polygon(${inner.join(",")})`;
      say.style.clipPath = `polygon(evenodd,${-F}px ${-F}px,${F}px ${-F}px,${F}px ${F}px,${-F}px ${F}px,${-F}px ${-F}px,${inner.join(",")},${inner[0]},${-F}px ${-F}px)`;
    }
    mine.list.style.setProperty("--v", 0.88 * ease(span(p, 0.2, 0.38)) * (1 - ease(span(p, 0.72, 0.84))));
    const w = ease(span(p, 0.76, 0.9)); mine.title.style.setProperty("--n", w); // the app writes the title last
    mine.list.style.setProperty("--gl", Math.sin(span(p, 0.76, 1) * Math.PI));
    who.style.opacity = 1 - clamp(p / 0.12); who.style.visibility = hidden ? "hidden" : "visible";
  };

  const ink = trace(st, lang, T, W.map((w) => w[2] === "f"), END, signal);
  const speak = (t) => {
    E.forEach((e, i) => { const on = t >= T[i]; e.classList.toggle("on", on); D[i].classList.toggle("on", on); });
    const now = t < END ? T.findLastIndex((v) => v <= t) : -1; // the word being spoken grows with the voice
    E.forEach((e, i) => { e.firstChild.style.scale = i === now ? 1 + ink.loud(t) * 0.09 : ""; });
    ink.play(t);
  };
  // The text runs silently until the visitor chooses a recording. Both
  // controls share one stop action. Scrolling never grants audio permission.
  const voice = new Audio(), title = new Audio();
  const LABEL = { play: tr("Включить запись"), on: tr("Пауза записи"), end: tr("Включить сначала") };
  const ui = (s) => { hear.dataset.s = s; hear.setAttribute("aria-label", LABEL[s]); };
  let clock = 0, silent = false, take = 0, beat = 0;
  const run = () => {
    const t = silent ? (performance.now() - clock) / 1000 : voice.ended ? END + 2 : voice.currentTime;
    if (!calm) speak(t);
    if (t < END + 1.2) { run.id = requestAnimationFrame(run); return; }
    run.id = 0; ui("end");
  };
  /* Sound never breaks off when the page scrolls on: it keeps playing and gets quieter until it is gone. */
  const full = (a) => { clearInterval(a.fade); a.volume = 1; };
  const fade = (a, ms) => {
    if (a.paused) return;
    clearInterval(a.fade);
    const t0 = performance.now(), from = a.volume;
    a.fade = setInterval(() => { // a timer, not a frame: it also finishes in a hidden tab
      const k = clamp((performance.now() - t0) / ms);
      a.volume = from * (1 - k) ** 2;
      if (a.paused || (k === 1 && (a.volume < 0.01 || loudAt(a === title ? "name" : lang, a.currentTime) < 0.12))) { a.pause(); full(a); } // iPhones ignore volume: there it stops at the next breath
    }, 16);
  };
  const stopWords = () => { take++; cancelAnimationFrame(run.id); run.id = 0; silent = false; };
  const leave = () => { stopWords(); fade(voice, 2800); };
  const titleIdle = () => {
    cancelAnimationFrame(beat); beat = 0; disc.style.scale = "";
    disc.setAttribute("aria-label", tr("Послушать название"));
    logo.classList.add("ask");
  };
  const stopAudio = () => {
    stopWords();
    for (const a of [voice, title]) { a.pause(); full(a); }
    if (hear.dataset.s === "on") ui("play");
    titleIdle();
  };
  const listen = async (player, src, time) => {
    stopAudio();
    if (paused()) return;
    const id = take;
    if (!player.src) player.src = src;
    player.currentTime = time;
    if (player === voice) ui("on");
    else {
      disc.setAttribute("aria-label", tr("Остановить озвучивание названия"));
      logo.classList.remove("ask");
    }
    try {
      await player.play();
      if (id !== take) return;
      if (player === voice) run(); else pulse();
    } catch {
      if (id !== take) return;
      stopAudio();
      if (player === voice) speak(END + 2);
    }
  };
  hear.onclick = () => {
    if (hear.dataset.s === "on") return stopAudio();
    listen(voice, STORY.voice, hear.dataset.s === "end" ? 0 : voice.currentTime);
  };
  voice.onended = () => {
    if (!early) { stopWords(); speak(END + 2); ui("end"); }
  };
  voice.onerror = () => {
    if (hear.dataset.s === "on") { stopAudio(); speak(END + 2); }
  };
  title.onerror = titleIdle;
  title.onended = titleIdle;
  const quietIntro = () => {
    if (signal.aborted || early || take || paused()) return;
    if (calm) { speak(END + 2); return; }
    if ($(".hello-box") || document.documentElement.dataset.hello) {
      setTimeout(quietIntro, 120);
      return;
    }
    silent = true; clock = performance.now(); run();
  };
  Promise.all([document.fonts.ready, arrived]).then(quietIntro); // the voice starts when the page stands still

  /* ---------- One phone: it leans a little on the way and the next screen pushes the last one aside. Only for the new paint it turns round once ---------- */
  let home = [0, 0, 0, 0], drop = [0, 0, 0, 0, 0, 0];
  const POSE = () => { // x, y, scale, rotateY, rotateX, rotateZ, screen
    const w = innerWidth, k = wide(), side = parseFloat(getComputedStyle($(".nav")).paddingLeft), a = k ? Math.min(w * 0.235, w / 2 - side - rig.offsetWidth * 0.4) : 0, whole = k && !low.matches, css = getComputedStyle(place), top = parseFloat(css.getPropertyValue("--phone-top")), tall = parseFloat(css.getPropertyValue("--phone-height")) || rig.offsetHeight * 0.86;
    return [
      { x: 0, y: drop[0], s: 1, ry: 0, rx: 0, rz: 0, img: 0 },
      { x: a, y: drop[1], s: 1, ry: -16, rx: 3, rz: 2, img: 1 },
      { x: -a, y: drop[2], s: 1, ry: 16, rx: 3, rz: -2, img: 2 },
      { x: a, y: drop[3], s: 1, ry: -16, rx: 3, rz: 2, img: 3 },
      { x: 0, y: whole ? innerHeight * 0.05 : top + tall / 2 + drop[4] - rig.offsetTop, s: whole ? 0.78 : tall / rig.offsetHeight, ry: 0, rx: 0, rz: 0, img: 4 },
      { x: a * 1.12, y: drop[5], s: 1, ry: -14, rx: 3, rz: 3, img: 0 },
      { x: home[0], y: home[1], s: 0.02, ry: 0, rx: 0, rz: 0, img: 0 }, // folds into the icon
    ];
  };
  let poses, text = null, lean = [0, 0], stage = -1;
  const cream = $(".cream"), paint = $(".paint"), place = $(".place"), halves = $$(".hf"), steps = $$(".steps li"), tintBox = $(".tint"), pick = $(".pick"), grab = $(".grab"), fin = $(".fin"), logo = $(".logo"), disc = $(".disc");
  poses = POSE();
  /* One way to appear and to leave for every text: word by word up into place, then on up and away (css: .wo). */
  const words = (el, i, each = 1) => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 1) { n.classList.add("wo"); n.style.setProperty("--o", i); i += each; continue; }
      n.replaceWith(...n.textContent.split(/([ \n]+)/).filter(Boolean).map((w) => { if (!w.trim()) return " "; const o = document.createElement("span"); o.className = "wo"; o.textContent = w; o.style.setProperty("--o", i); i += each; return o; }));
    }
    return i;
  };
  const CUES = [ends, ...steps.map((l) => [l]), [place], [tintBox]];
  for (const group of CUES.slice(0, 4).concat([[tintBox]])) { let i = 0; for (const el of group) { for (const h of $$("h2", el)) i = words(h, i); for (const p of $$("p", el)) i = words(p, i, 0.4); $$(".bl", el).forEach((b) => { b.style.setProperty("--o", el.matches(".e2") ? i += 0.6 : i += 1.5); }); } }
  $(".sws").style.setProperty("--o", 6);
  $$(".pl").forEach((p, n) => { words($(".t", p), n * 3); $$(".bl", p).forEach((b, i) => b.style.setProperty("--o", 4 + i * 2 + n)); }); $(".or .wo").style.setProperty("--o", 3);
  const cue = (n) => {
    if (n === text) return; text = n;
    rig.classList.toggle("free", n === 5); if (n !== 5) { hand.held = false; face(); }
    CUES.forEach((g, i) => g.forEach((el) => { el.classList.toggle("on", n === i); el.classList.toggle("was", n > i); if (el !== place) el.inert = n !== i; }));
    for (const b of $$(".pl")) b.inert = n !== 4;
  };
  /* On a phone the text lies under the phone. Whatever height is left over is shared above and below the pair. */
  const center = () => {
    const end = (el) => (el === place ? Math.max(...$$(".col", el).map(end)) : el.offsetTop + el.offsetHeight);
    for (const el of CUES.flat()) el.style.removeProperty("--dy");
    drop = CUES.map((g) => (wide() ? 0 : Math.max(0, Math.round((Math.min(st.clientHeight, innerHeight) - 24 - Math.max(...g.map(end))) / 2))));
    CUES.forEach((g, i) => g.forEach((el) => { if (drop[i]) el.style.setProperty("--dy", `${drop[i]}px`); }));
  };
  const START = [0, FIRST, FIND, CHAT, PLACE, PAINT, FIN, LENGTH];
  story.chapters = ["Запись", "Заметка", "Поиск", "Чат", "Обработка", "Цвет", "AI Voice Notes"].map((name, i) => [START[i] / LENGTH, tr(name)]); // the scrollbar tells them (public/door/rail.js)
  /** From screen `a` to screen `b`, q = 0..1: the next one slides in from the right over the last one, as in the app. */
  const slide = (a, b, q) => {
    const still = q <= 0 || a === b ? a : q >= 1 ? b : -1;
    if (still >= 0 && still === slide.still) return;
    slide.still = still;
    screens.forEach((m, i) => {
      const next = still < 0 && i === b, last = still < 0 && i === a;
      m.classList.toggle("on", next || last || i === still);
      m.style.translate = next ? `${(1 - q) * 100}% 0` : last ? `${q * -30}% 0` : ""; m.style.zIndex = next ? 1 : "";
    });
  };

  // Scroll, pointer tilt, the colour fade and the spring share one frame and one WebGL draw.
  let tone = current(), previous = 0, to = [0, 0];
  const TIP = 42, hand = turntable(80);
  /** The phone comes back to face the visitor by the shortest way. */
  const face = () => { hand.goal = Math.round(hand.goal / 360) * 360; hand.tgoal = 0; };
  const sceneAt = (s) => {
    let k = 0; while (k < 6 && s >= START[k + 1]) k++;
    const u = k ? span(s, START[k], START[k] + TURN) : 1;
    return { s, k, u, said: clamp(s / TALK) };
  };

  const positionPhone = ({ k, u, said }, now) => {
    const dt = clamp((now - previous) / 1000, 0, 0.032), P = ease(span(said, 0.14, 0.44));
    previous = now;
    if (calm) { hand.rest(); to = lean = [0, 0]; }
    const turning = hand.step(dt);
    const e = ease(u), a = poses[Math.max(0, k - 1)], b = poses[k];
    const dir = b.x >= a.x ? 1 : -1;
    const round = k === 5, turn = calm || !k ? 0 : (round ? dir * 360 * e : 0) + hand.at, mix = (q) => lerp(a[q], b[q], e);
    const arc = Math.sin(e * Math.PI);
    if (!k || k === 6) to = [0, 0];
    const tilting = Math.abs(to[0] - lean[0]) + Math.abs(to[1] - lean[1]) > 0.05;
    lean = tilting ? lean.map((v, i) => v + (to[i] - v) * (1 - Math.exp(-dt / 0.14))) : to;
    const yaw = mix("ry") + turn + lean[0], sink = (1 - P) * 1.15 * innerHeight;
    const fading = shell.pose({ x: mix("x"), y: sink + lerp(a.y ?? 0, b.y ?? 0, e), s: mix("s") * (1 - arc * 0.1 - Math.abs(hand.whirl) * 0.09), rz: mix("rz") + (1 - P) * -9 + arc * dir * 5 + hand.whirl * 5, rx: mix("rx") + lean[1] + hand.tip, ry: yaw }, now);
    if (said !== talk.progress) {
      talk.progress = said;
      talk(said, mix("rz") + (1 - P) * -9, sink + poses[0].y);
    }
    const seen = e < 0.5 ? a.img : b.img;
    slide(a.img, b.img, round || calm ? +(e >= 0.5) : ease(span(u, 0.12, 0.8)));
    pick.classList.toggle("off", seen !== 4); rig.classList.toggle("gone", k === 6 && u >= 1);
    return fading || tilting || turning;
  };

  const lip = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--over")) || 0; // how far the colours go on above the screen, under the clock of an iPhone
  const paintScene = ({ s, k }) => {
    for (let i = 1; i < 4; i++) if (k === i || (calm && k > i)) play[i](calm ? 1 : span(s, START[i] + TURN * 0.7, START[i + 1] - 0.14));

    const cx = innerWidth / 2, r1 = ease(span(s, FIRST, FIRST + TURN)), r2 = ease(span(s, PLACE + 0.04, PLACE + TURN)), r3 = ease(span(s, PAINT, PAINT + TURN));
    const reach = Math.hypot(cx, innerHeight * 0.53 + lip) * 1.15; // the flood passes the corners while still moving
    cream.style.clipPath = r1 < 1 ? `circle(${r1 * reach}px at 50% calc(52svh + ${lip}px))` : "none"; cream.style.visibility = r1 && r1 < 1 ? "visible" : "hidden";
    place.style.visibility = r2 && r3 < 1 ? "visible" : "hidden";
    halves.forEach((el, i) => { el.style.transform = `translateX(${(i ? 1 : -1) * (1 - r2) * 101}%)`; el.style.visibility = place.style.visibility; });
    const shut = ease(span(s, FIN + 0.1, FIN + 0.5)); // the coloured page closes into the disc of the app icon
    const far = Math.hypot(cx + Math.abs(home[0]), Math.max(home[3], innerHeight - home[3]) + lip);
    paint.style.clipPath = shut ? `circle(${lerp(far, home[2], shut)}px at ${cx + home[0]}px ${home[3] + lip}px)` : r3 < 1 ? `circle(${r3 * reach}px at 50% calc(52svh + ${lip}px))` : "none";
    paint.style.setProperty("--shut", shut);
    paint.style.visibility = r3 && (r3 < 1 || shut) ? "visible" : "hidden"; fin.style.visibility = shut ? "visible" : "hidden";
    const under = shut === 1 ? "end" : r3 === 1 ? "paint" : r2 ? "split" : r1 === 1 ? "cream" : ""; // what has covered the scene is also the section's own colour, behind Safari's bars
    if (story.dataset.under !== under) story.dataset.under = under;
    snap(s > FIN + 0.52);
  };

  const captions = ({ s, k, u, said }) => {
    cue(!k ? (said < 0.7 ? -1 : s > FIRST - 0.08 ? 0.5 : 0) : k === 6 ? 6 : u < 0.1 ? (k === 1 ? 0.5 : k - 1) : u > 0.55 ? k : k - 0.5);
    const at = u > 0.5 || !k ? k : k - 1;
    if (at !== stage) {
      stage = at; story.dataset.bar = at > 0 && at < 4 ? "dark" : "light"; story.dataset.page = ["var(--loud)", "var(--calm)", "var(--calm)", "var(--calm)", "split", "var(--near)", "var(--far)"][at];
      if (at === 4) fly.start(); else fly.stop();
    }
  };

  const draw = (p, now) => {
    const scene = sceneAt(p * LENGTH);
    // Start the processing screenshot during the first transition, several chapters before use.
    if (p > 0 && screens[4].loading === "lazy") screens[4].loading = "eager";
    if (calm) {
      // Jump between readable poses instead of sweeping the phone across the page.
      scene.u = Math.round(scene.u);
      scene.said = +(scene.said >= 0.45);
      if (scene.k) scene.s = START[scene.k] + (scene.u ? 0.65 : 0);
    }
    const moving = positionPhone(scene, now);
    if (draw.last !== p) {
      draw.last = p;
      paintScene(scene);
      captions(scene);
    }
    return moving;
  };

  const measure = () => {
    slide.still = -1; for (const m of screens) m.style.translate = ""; // the words are measured in a list that stands still
    center();
    const at = disc.getBoundingClientRect(), o0 = st.getBoundingClientRect(), g0 = rig.getBoundingClientRect(), y0 = at.top + at.height / 2 - o0.top;
    home = [at.left + at.width / 2 - innerWidth / 2, y0 - (g0.top + g0.height / 2 - o0.top), at.width / 2, y0];
    poses = POSE();
    grab.style.translate = `${poses[5].x}px ${poses[5].y}px`;
    E.forEach((e) => { e.style.transform = "none"; }); ph.style.transform = "none"; say.style.clipPath = copy.style.clipPath = "none";
    shell.size();
    const r = glass.getBoundingClientRect(), o = say.getBoundingClientRect(), fs = parseFloat(getComputedStyle(say).fontSize), c = document.createElement("canvas").getContext("2d");
    box = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width - 2, h: r.height - 2, say: [o.left, o.top] };
    c.font = `500 ${fs}px Geologica, sans-serif`;
    const m = c.measureText("x"), up = m.fontBoundingBoxAscent, base = (E[0].offsetHeight - (up + m.fontBoundingBoxDescent)) / 2 + up;
    let k = 0;
    M = E.map((e, i) => {
      if (W[i][2] === "h") return { h: 1 };
      if (W[i][2] === "f") return { f: 1, d: (i % 2 ? 1 : -1) * (12 + i * 3) };
      const q = e.getBoundingClientRect(), to = settled[i].getBoundingClientRect(), sy = parseFloat(getComputedStyle(settled[i]).fontSize) / fs;
      return { k: k++, dx: to.left - q.left, dy: to.top + poses[0].y + up * sy - base * sy - q.top, sx: to.width / q.width, sy, up: 30 + (k % 3) * 26, r: k % 2 ? 5 : -5 };
    });
    draw.last = talk.progress = -1;
    fly.size();
  };

  /* ---------- On the phone or in the cloud: the sound rings around the phone and moves to where you point ---------- */
  const fly = (() => {
    const c = $(".place canvas"), g = c.getContext("2d"), btn = $$(".pl"), N = wide() ? 144 : 84, TAU = Math.PI * 2;
    const B = Array.from({ length: N }, (_, i) => ({ i, goal: 0, next: 0, due: 0, far: 1, sg: 1, r: 0, x: 0, y: 0, ox: 0, oy: 0, vx: 0, vy: 0, a: 0, h: 0, w: 1 }));
    let raf = 0, goal = 0, w = 0, h = 0, ink = "", rings = null, last = 0, heat = 0, born = 0, alive = false;
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1); ink = getComputedStyle(place).color;
      const r = place.getBoundingClientRect(), q = rig.getBoundingClientRect(), s = poses[4].s, k = wide() && !low.matches;
      w = r.width; h = r.height; c.width = w * d; c.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
      // Taken from the layout: at this moment the icon is still sliding into place, and the ring would stay below it.
      const ring = (el, pad) => { const o = el.parentElement; let x = o.offsetWidth / 2, y = o.offsetHeight / 2; for (let n = o; n && n !== place; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y, r: Math.max(o.offsetWidth, o.offsetHeight) / 2 + pad }; };
      const gap = k ? 20 : 9, line = k ? 5 : 3;
      const airy = (R) => ({ ...R, every: [1, 2, 3].find((n) => (TAU * R.r * n) / N > line * 2.4) ?? 4 }); // a small ring keeps every second, third or fourth bar
      rings = { phone: { x: q.left + q.width / 2 - r.left, y: q.top + q.height / 2 - r.top + poses[4].y, w: (q.width * s) / 2 + gap, h: (q.height * s) / 2 + gap, r: q.width * s * 0.07 + gap }, a: airy(ring($(".big.lock"), k ? 18 : 8)), b: airy(ring($(".big.cloud"), k ? 10 : 6)), top: k ? 36 : 14, small: k ? 24 : 9, line };
    };
    /** Point and outward angle at share q of a rounded rectangle. */
    const outline = (R, q) => {
      const sx = 2 * (R.w - R.r), sy = 2 * (R.h - R.r), arc = (Math.PI / 2) * R.r;
      let l = (((q % 1) + 1) % 1) * (2 * (sx + sy) + 4 * arc);
      for (const [n, len] of [[0, sx], [1, sy], [2, sx], [3, sy]]) {
        const a = (n - 1) * (Math.PI / 2), ex = Math.cos(a), ey = Math.sin(a), far = n % 2 ? R.w : R.h, half = len / 2;
        if (l < len) return [R.x + ex * far - ey * (l - half), R.y + ey * far + ex * (l - half), a];
        l -= len;
        if (l < arc) { const b = a + l / R.r; return [R.x + ex * (far - R.r) - ey * half + Math.cos(b) * R.r, R.y + ey * (far - R.r) + ex * half + Math.sin(b) * R.r, b]; }
        l -= arc;
      }
      return [R.x, R.y - R.h, -Math.PI / 2];
    };
    // Speech, not noise: slow phrases travelling along the ring carry quicker syllables.
    const voice = (q, t) => { const u = q * TAU, v = 0.5 + 0.5 * Math.sin(u * 5 - t * 1.6), s = 0.5 + 0.5 * Math.sin(u * 17 + t * 2.7) * Math.sin(u * 4 - t * 0.9 + 1); return 0.08 + 0.92 * v ** 1.4 * (0.35 + 0.65 * s); };
    const spot = (b, t) => {
      const q = b.i / N, turn = t * 0.035;
      if (!b.goal) { const [x, y, a] = outline(rings.phone, q + turn); return [x, y, a, voice(q, t) * rings.top]; }
      const R = b.goal < 0 ? rings.a : rings.b, a = (q + turn - 0.33) * TAU; // every side of the ring keeps its side
      return [R.x + Math.cos(a) * R.r, R.y + Math.sin(a) * R.r, a, voice(q, t * 1.25) * rings.small];
    };
    // A lasso: the bars nearest to the new place leave first, shrink to dots on the way and pull the rest of the loop after them.
    const step = (dt, t, jump) => {
      for (const b of B) {
        if (jump) b.goal = b.next = goal;
        else if (b.next !== b.goal && t >= b.due) {
          b.goal = b.next; const [x, y] = spot(b, t);
          b.ox = b.x - x; b.oy = b.y - y; b.far = Math.max(1, Math.hypot(b.ox, b.oy)); b.sg = b.y < rings.phone.y ? -1 : 1;
        }
        const thick = b.goal && b.i % (b.goal < 0 ? rings.a : rings.b).every ? 0 : 1; // the spare bars melt away on the way to a small ring and grow back on the way home
        b.w = jump ? thick : b.w + (thick - b.w) * (1 - Math.exp(-dt * (thick ? 4 : 7)));
        const [x, y, a, len] = spot(b, t), up = alive ? out(clamp((t - born - (b.i / N) * 0.5) / 0.7)) : 0;
        if (jump) { b.ox = b.oy = b.vx = b.vy = b.r = 0; b.a = a; b.h = calm ? len : 0; } else {
          const K = 34, z = 2 * Math.sqrt(K);
          b.vx += (-K * b.ox - z * b.vx) * dt; b.vy += (-K * b.oy - z * b.vy) * dt; b.ox += b.vx * dt; b.oy += b.vy * dt;
          const r = clamp(Math.hypot(b.ox, b.oy) / b.far), d = Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a));
          b.r = 4 * r * (1 - r); b.a += d * (1 - Math.exp(-dt * (r < 0.02 ? 60 : 8)));
          b.h += (len * up * (1 - b.r * 0.92) - b.h) * (1 - Math.exp(-dt * 12));
        }
        b.x = x + b.ox; b.y = y + b.oy + b.sg * b.r * Math.min(70, b.far * 0.13);
      }
    };
    const paint = () => {
      g.clearRect(0, 0, w, h); g.strokeStyle = ink; g.lineCap = "round"; g.lineWidth = rings.line; g.beginPath();
      const bar = (b, k = 1) => { const x = Math.cos(b.a), y = Math.sin(b.a), l = Math.max(0.5, b.h * k); g.moveTo(b.x, b.y); g.lineTo(b.x + x * l, b.y + y * l); }, some = B.filter((b) => b.h >= 0.05 || calm);
      for (const b of some) if (b.w > 0.97) bar(b);
      g.stroke();
      for (const b of some) if (b.w > 0.03 && b.w <= 0.97) { g.lineWidth = rings.line * b.w; g.beginPath(); bar(b, b.w); g.stroke(); }
    };
    const frame = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now; heat += dt;
      step(dt, heat); paint(); raf = alive || B.some((b) => b.h > 0.2) ? requestAnimationFrame(frame) : 0;
    };
    const choose = (n) => {
      if (n === goal) return;
      goal = n; const R = n < 0 ? rings?.a : n ? rings?.b : rings?.phone;
      if (R) [...B].sort((a, b) => Math.hypot(a.x - R.x, a.y - R.y) - Math.hypot(b.x - R.x, b.y - R.y)).forEach((b, i) => { b.next = n; b.due = heat + (i / N) * 0.38; });
      btn.forEach((b, i) => b.setAttribute("aria-pressed", String(n === (i ? 1 : -1))));
      place.classList.toggle("dev", n < 0); place.classList.toggle("sky", n > 0); pick.classList.toggle("sky", n > 0); pick.classList.toggle("dev", n < 0);
      if (calm && rings) { step(0, 0.6, true); paint(); }
    };
    const side = (e) => { const x = e.clientX - innerWidth / 2, half = rig.offsetWidth * poses[4].s * 0.5; choose(Math.abs(x) < half ? 0 : Math.sign(x)); }; // over the phone itself the sound stays with it
    if (matchMedia("(hover:hover)").matches) { place.onpointermove = side; place.onpointerleave = () => choose(0); }
    btn.forEach((b, i) => {
      const n = i ? 1 : -1;
      b.onclick = (e) => { if (!e.detail || matchMedia("(hover:none)").matches) choose(goal === n ? 0 : n); };
      b.onfocus = () => { if (b.matches(":focus-visible")) choose(n); }; b.onblur = () => choose(0);
    });
    return {
      start: () => { cancelAnimationFrame(raf); raf = 0; size(); alive = true; born = heat; step(0, calm ? 0.6 : heat, true); if (calm) paint(); else { last = performance.now(); raf ||= requestAnimationFrame(frame); } },
      stop: () => { alive = false; if (calm) { cancelAnimationFrame(raf); raf = 0; } if (goal) choose(0); },
      pause: () => { cancelAnimationFrame(raf); raf = 0; },
      size: () => { if (!paused() && (raf || alive)) { size(); step(0, heat, true); paint(); } },
    };
  })();

  /* ---------- The end: the page closes into the app icon and the voice says its name ---------- */
  const pulse = () => {
    beat = calm || title.paused ? 0 : requestAnimationFrame(pulse);
    disc.style.scale = beat ? 1 + loudAt("name", title.currentTime) * 0.1 : "";
  };
  const snap = (on) => {
    if (on === snap.on) return;
    snap.on = on; logo.inert = !on; logo.classList.toggle("off", !on);
    if (on) {
      stopAudio();
      $$(".wm span", logo).forEach((w, i) => w.style.setProperty("--t", `${i * 0.09}s`));
      logo.classList.add("pop");
    } else {
      take++;
      fade(title, 900);
      titleIdle();
      logo.classList.remove("pop", "ask");
    }
  };
  snap.on = false;
  disc.onclick = () => {
    if (!logo.classList.contains("ask")) stopAudio();
    else listen(title, "audio/name.mp4", 0);
  };
  const suspend = () => {
    stopAudio();
    if (!early) speak(END + 2);
  };
  signal.addEventListener("abort", stopAudio);
  addEventListener("pagehide", suspend, { signal });
  onPause(() => { if (paused()) suspend(); else if (!take) quietIntro(); }, signal);

  /* ---------- Paint: a new colour turns the phone round once ---------- */
  const palette = $(".sws");
  swatches(palette);
  const picker = document.createElement("button");
  picker.className = "pipette";
  picker.setAttribute("aria-label", tr("Свой цвет"));
  picker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20.71 5.63l-2.34-2.34a1 1 0 0 0-1.42 0L13.83 6.4 11.9 4.5l-1.4 1.4 1.42 1.42L3 16.25V21h4.75l8.93-8.92 1.42 1.42 1.4-1.4-1.9-1.93 3.11-3.12a1 1 0 0 0 0-1.42ZM6.92 19H5v-1.92l8.33-8.34 1.93 1.93Z"/></svg>`;
  const tip = document.createElement("div");
  tip.className = "colour-tip";
  tip.popover = "auto";
  tip.textContent = tr("В приложении можно выбрать любой цвет, даже если его нет в палитре.");
  picker.popoverTargetElement = tip;
  const dismiss = () => tip.hidePopover();
  tip.onbeforetoggle = ({ newState }) => {
    if (newState === "closed") return window.removeEventListener("scroll", dismiss);
    const { top } = palette.getBoundingClientRect();
    tip.style.bottom = `${innerHeight - top + 14}px`;
    tip.style.right = `${Math.max(12, innerWidth - picker.getBoundingClientRect().right)}px`;
    window.addEventListener("scroll", dismiss, { signal, once: true });
  };
  palette.append(picker, tip);
  /* Every new colour gives the phone one more turn. A spring carries it, so quick presses add up instead of starting over. */
  const { redraw, kick } = scrub(story, draw, { measure, signal });
  // Keep native Tab within groups and out of the story. Crossing a boundary
  // reveals the next chapter before its controls receive keyboard focus.
  const groups = [
    { at: 0, actions: [hear] },
    { at: (TALK + FIRST) / 2, actions: [$(".gh", story)] },
    { at: PLACE + (PAINT - PLACE) * 0.75, actions: $$(".pl", story) },
    { at: PAINT + (FIN - PAINT) * 0.75, actions: $$(".sws button", story) },
    { at: LENGTH, actions: [disc] },
  ];
  story.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const i = groups.findIndex(({ actions }) => actions.includes(e.target));
    if (i < 0 || groups[i].actions.at(e.shiftKey ? 0 : -1) !== e.target) return;
    const next = groups[i + (e.shiftKey ? -1 : 1)];
    if (!next) return;
    const top = scrollY + story.getBoundingClientRect().top + (story.offsetHeight - innerHeight) * next.at / LENGTH;
    scrollTo({ top, behavior: "instant" });
    redraw();
    const target = next.actions.at(e.shiftKey ? -1 : 0);
    target.focus({ preventScroll: true });
    if (document.activeElement === target) e.preventDefault();
  }, { signal });
  document.fonts.ready.then(redraw); onTheme(fly.size, signal);
  onPause(() => {
    if (paused()) fly.pause();
    else if (stage === 4) fly.start();
  }, signal);
  onTint((i) => {
    if (!calm && stage === 5) { hand.held = false; face(); hand.goal += i < tone ? -360 : 360; }
    tone = i;
    kick();
  }, signal);
  /* The phone can be turned by hand here. Sideways it lags a little behind the finger, glides on when let go and stays as it was left; up and down it tips by no more than TIP degrees and comes back upright. */
  {
    let x = 0, y = 0, at = 0, v = 0;
    rotateGesture(grab, signal, (e) => {
      x = e.clientX; y = e.clientY; at = e.timeStamp; v = 0; hand.held = true; hand.goal = hand.at; to = [0, 0];
    }, (e) => {
      if (!hand.held) return;
      e.stopPropagation(); // the page must not tilt the phone towards the pointer meanwhile
      const d = (e.clientX - x) * (170 / rig.offsetWidth), dt = Math.max(1, e.timeStamp - at);
      x = e.clientX; at = e.timeStamp; v = lerp(v, d / dt, 0.3);
      hand.goal = clamp(hand.goal + d, hand.at - 110, hand.at + 110); // a fast swipe does not wind it up
      hand.tgoal = -TIP * Math.tanh(((e.clientY - y) * 110) / rig.offsetHeight / TIP); // the further, the heavier
      kick();
    }, (e) => {
      hand.tgoal = 0;
      if (e.type !== "pointerup") { hand.held = false; face(); }
      if (hand.held && e.type === "pointerup" && e.timeStamp - at < 80) hand.goal += clamp(v * 160, -70, 70);
      kick();
    });
  }
  motion.addEventListener("change", () => {
    if (stage === 4 && !paused()) fly.start(); else fly.stop();
    if (calm) {
      if (silent) stopWords();
      speak(END + 2);
      cancelAnimationFrame(beat); disc.style.scale = "";
    }
  }, { signal });
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    st.addEventListener("pointermove", (e) => {
      if (calm || stage < 1 || stage === 6) return;
      to = [(e.clientX / innerWidth - 0.5) * 10, (0.5 - e.clientY / innerHeight) * 7];
      kick();
    });
    st.addEventListener("pointerleave", () => { to = [0, 0]; kick(); });
  }
});
