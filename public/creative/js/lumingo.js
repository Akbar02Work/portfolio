// The Lumingo page is one day of learning: the scroll walks Lumi through a town, the visitor picks up four words, orders a coffee with them and sees how far the minutes of a day reach.
import { $, $$, calm, clamp, lerp, scrub, span, enhance, paused, onPause } from "./core.js";
import { isDark, onTheme } from "./theme.js";
import { lang, tr } from "./lang.js";
import { WORDS, lettering, meaning, orders, progress, reply, target } from "./town-lesson.js";
import { ISLAND, PIER, PLANKS, VAN, hour } from "./town-plan.js";

enhance(".town", (signal) => {
  const root = $(".town"), st = $(".st", root), cv = $("canvas", st), cues = $$(".cue", st), order = $(".order"), line = $(".line"), chips = $$(".chip"), tell = $(".tell"), shout = $(".shout"), gloss = $(".gloss"), range = $("#m");
  const mild = (t) => t * t * (3 - 2 * t);

  /* ---------- The town remembers its guest: the languages a coffee was ordered in, and the minutes the bridge was left with ---------- */
  const KEY = "lumingo-town", past = { coffee: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved?.coffee)) past.coffee = ["en", "ru"].filter((l) => saved.coffee.includes(l));
    const m = saved?.minutes;
    if (Number.isInteger(m) && m >= +range.min && m <= +range.max && (m - range.min) % range.step === 0) past.minutes = m;
  } catch { /* first visit or unavailable storage */ }
  const keep = (news) => { Object.assign(past, news); try { localStorage.setItem(KEY, JSON.stringify(past)); } catch { /* remembers until the page is closed */ } };
  const served = past.coffee.includes(target);

  /* ---------- The logo after the order. The recording of the name: put it into audio/ and write its address into data-sound of .disc. Without one the sign is Lumi herself and winks ---------- */
  const brand = $(".brand", root), disc = $(".disc", brand), sound = disc.dataset.sound ? new Audio() : null;
  let wink = 0, fading = 0;
  const hush = () => {
    clearInterval(fading);
    if (!sound) return;
    sound.pause(); sound.volume = 1;
    disc.setAttribute("aria-label", tr("Послушать название"));
    brand.classList.add("listen");
  };
  const fadeOut = () => { // the voice does not break off when the page scrolls on
    if (!sound || sound.paused) return;
    clearInterval(fading);
    const t0 = performance.now();
    fading = setInterval(() => { const k = clamp((performance.now() - t0) / 900); sound.volume = (1 - k) ** 2; if (k === 1) hush(); }, 16);
  };
  if (sound) { sound.onended = sound.onerror = hush; hush(); } else disc.setAttribute("aria-label", tr("Люми, прыгни"));
  disc.onclick = async () => {
    if (!sound) {
      disc.classList.add("wink"); clearTimeout(wink); wink = setTimeout(() => disc.classList.remove("wink"), 900);
      if (!calm) disc.animate({ translate: ["0 0", "0 -12px", "0 0"], easing: ["ease-out", "ease-in", "linear"] }, { duration: 420 });
      return;
    }
    if (!sound.paused) return hush();
    hush();
    if (paused()) return;
    if (!sound.src) sound.src = disc.dataset.sound;
    sound.currentTime = 0;
    disc.setAttribute("aria-label", tr("Остановить озвучивание названия")); brand.classList.remove("listen");
    try { await sound.play(); } catch { hush(); }
  };
  const sign = (on) => {
    brand.hidden = !on;
    if (!on) { hush(); brand.classList.remove("pop"); return; }
    brand.offsetWidth; // the start of the movement is laid out first
    brand.classList.add("pop");
  };
  onPause(() => { if (paused()) hush(); }, signal);
  addEventListener("pagehide", hush, { signal });
  signal.addEventListener("abort", hush);

  /* ---------- The day in screens of scroll ---------- */
  const LENGTH = 9.2, HOLD = [[1.25, 2], [2.5, 3.2], [3.7, 4.35], [4.85, 5.5]], CAFE = [6.1, 7.3], SEA = [7.95, LENGTH];
  root.chapters = [[HOLD[0][0] - 0.2, "Слова"], [CAFE[0] - 0.2, "Кафе"], [SEA[0] - 0.35, "Мост"]].map(([at, name]) => [at / LENGTH, tr(name)]); // the scrollbar tells them (public/door/rail.js)
  const between = (keys) => (s) => { let i = 0; while (i < keys.length - 2 && s >= keys[i + 1][0]) i++; const [a, ...A] = keys[i], [b, ...B] = keys[i + 1], t = mild(span(s, a, b)); return A.map((v, j) => lerp(v, B[j], t)); };
  // eye x y z, look at x y z, field of view, slide of the picture x y
  const HERO = [6, 15, 60, 23, 3, -4, 37, 0, -0.08], HEROT = [-13, 18, 52, 9, 3.4, -4, 50, 0, 0.05];
  const shots = (wide) => {
    const height = st.clientHeight, aspect = st.clientWidth / height;
    const compact = wide && height <= 620;
    const lift = clamp((740 - height) / 170);
    const hero = [...(wide ? HERO : HEROT)];
    hero[8] += wide ? 0.06 : 0.14 * lift;
    // Keep the whole word beside the desktop card or above the mobile card, including on tall phones.
    const near = ({ x, w }, side) => {
      const d = 2 + w / (aspect * (wide ? 0.27 : 0.78));
      return wide ? [x + side * 4.5, 4.6, Math.max(17.5, d), x, 2.5, 1.8, 34, 0.38, compact ? 0.08 : -0.04]
        : [x + side * 4, 5.4, Math.max(23.8, d), x, 2.6, 1.8, 50, 0, 0.3 + 0.18 * lift];
    };
    const K = [[0, ...hero], [0.25, ...hero]];
    WORDS.forEach((w, i) => { const v = near(w, i % 2 ? 1 : -1); K.push([HOLD[i][0], ...v], [HOLD[i][1], ...v]); });
    // Reserve the bottom of the frame for the order. The cup and Lumi sit above both rows.
    const cafe = wide
      ? [50, 4.2, compact ? 21 : 18, 52, 2.7, 1, 34, 0.34, compact ? 0.29 : clamp(460 / height - 0.39, 0.1, 0.28)]
      : [50, 4.8, 23, 52, 3, 1, 50, 0, 0.3 + 0.18 * lift];
    // Include both ends of the bridge, even at the shortest and longest study times.
    const sea = wide
      ? [71, 10, Math.max(50, (compact ? 119 : 90) / aspect), 81, 1.8, 2, 34, compact ? 0.41 : 0.12, compact ? 0.06 : -0.04]
      : [40, 10, 27, 76, 0, 4.2, Math.max(51, 26 / aspect), 0, -0.04 + 0.12 * lift];
    K.push([CAFE[0], ...cafe], [CAFE[1], ...cafe], [SEA[0], ...sea], [LENGTH, ...sea]);
    return between(K);
  };
  /* Time never stands still: the sun moves with every bit of the scroll, also where the camera rests. */
  const HOURS = [[0, 0], [4, 0.4], [6.1, 0.56], [7.3, 0.66], [8, 0.74], [8.5, 0.82], [LENGTH - 0.04, 1], [LENGTH, 1]];
  const daylight = (s) => { let i = 0; while (i < HOURS.length - 2 && s >= HOURS[i + 1][0]) i++; return lerp(HOURS[i][1], HOURS[i + 1][1], span(s, HOURS[i][0], HOURS[i + 1][0])); };

  /* In the evening the camera comes down to the bridge and goes along it with Lumi. */
  const along = (s, x) => {
    const c = shot(s), k = mild(span(s, 8.05, LENGTH - 0.15)); if (!k) return c;
    const aspect = st.clientWidth / st.clientHeight, [px, py] = c.slice(7);
    const mid = lerp(x, st.clientHeight <= 620 ? 90 : 84, 0.6); // the island stays in the picture, also when the bridge is short
    const to = wide ? [mid - 5, 7.5, Math.max(36, 64 / aspect), mid + 2, 1.8, 2, 34, px, py] : [x - 13, 6.6, 20, x + 5.5, 0.6, 3.4, c[6], px, py];
    return c.map((v, i) => lerp(v, to[i], k));
  };

  /* Lumi: along the road, then up onto the letters of every word. */
  const top = (i) => WORDS[i].top - 0.12;
  let SPOTS = [];
  const settle = () => { SPOTS = [[0, Math.min(1.3, WORDS[0].x - WORDS[0].w / 2 - 1.3), 0, 4.3], ...WORDS.map((w, i) => [i, w.x + [1.2, -2.6, 1.7, -1.9][i], top(i), 2.5]), [0, 49.6, 0.62, 4.85], [0, PIER - 1.4, 0, 4.4]]; };
  const LEGS = [[0.3, HOLD[0][0]], [HOLD[0][1], HOLD[1][0]], [HOLD[1][1], HOLD[2][0]], [HOLD[2][1], HOLD[3][0]], [HOLD[3][1], CAFE[0]], [CAFE[1], 7.75]];
  const walk = (s) => {
    let i = 0; while (i < LEGS.length - 1 && s >= LEGS[i + 1][0]) i++;
    const t = span(s, ...LEGS[i]), a = SPOTS[i], b = SPOTS[i + 1], down = span(t, 0, 0.2), go = span(t, 0.12, 0.86), up = span(t, 0.78, 1), x = lerp(a[1], b[1], mild(go));
    const arc = (k, from, to) => lerp(from, to, k) + Math.sin(k * Math.PI) * 1.5 * (Math.abs(from - to) > 0.2 ? 1 : 0), high = t < 0.5 ? arc(down, a[2], 0) : arc(up, 0, b[2]);
    const run = mild(span(go, 0, 0.14)) * (1 - mild(span(go, 0.86, 1))), stride = run * Math.abs(Math.sin(x * 1.05));
    const roof = mild(span(x, VAN.x - 4.7, VAN.x - 3.2)) * (1 - mild(span(x, VAN.x + 2.6, VAN.x + 4))); // the post van is in the way: over its roof, not behind it
    return { x, y: Math.max(high, roof * VAN.roof) + Math.sin(roof * Math.PI) * 0.7 + stride * lerp(0.42, 0.2, roof), z: lerp(t < 0.5 ? lerp(a[3], 4.3, down) : lerp(4.3, b[3], up), VAN.z, roof), hop: stride, run };
  };

  /* ---------- Words: keep the arrival animation inside the pocket ---------- */
  let world = null, wide = true, stage = -1, had = 0, done = false, cheer = 0, here = false, night = null;
  const chipOf = (id) => chips.find((c) => c.dataset.w === id);
  const collect = (n) => {
    if (n === had) return;
    WORDS.forEach((w, i) => {
      const c = chipOf(w.id), on = i < n; if (c.classList.contains("got") === on) return;
      c.classList.toggle("got", on);
      if (!on && !done && c.parentNode === line) home(c);
      if (!on) for (const animation of c.getAnimations()) if (animation.id === "collect") animation.cancel();
      if (on && !done && !calm && n === had + 1) {
        c.animate({ transform: ["translateY(-5px) scale(.8)", "none"], opacity: [0, 1] }, { id: "collect", duration: 280, easing: "ease-out" });
      }
    });
    had = n;
  };
  /* Moves an element to a new parent and lets it travel there instead of jumping. */
  const carry = (el, to) => {
    const focused = document.activeElement === el, a = calm ? null : el.getBoundingClientRect();
    if (!calm) for (const move of el.getAnimations()) if (move.id === "carry") move.cancel();
    to.append(el);
    if (focused && !el.disabled) el.focus({ preventScroll: true });
    if (calm) return;
    const b = el.getBoundingClientRect();
    el.animate({ transform: [`translate(${a.left - b.left}px,${a.top - b.top}px)`, "none"] },
      { id: "carry", duration: 420, easing: "cubic-bezier(.3,1.3,.5,1)" });
  };
  const slot = new Map(chips.map((c) => [c, c.parentNode])), home = (c) => carry(c, slot.get(c));

  /* ---------- The order ---------- */
  for (const w of WORDS) {
    const chip = chipOf(w.id);
    chip.lang = target; chip.textContent = w.label;
  }
  $("b", gloss).lang = shout.lang = target;
  shout.dataset.text = reply;
  let back = 0;
  signal.addEventListener("abort", () => clearTimeout(back));
  const check = () => {
    const said = $$(".chip", line).map((c) => c.dataset.w);
    if (said.length < 4) { tell.textContent = tr("Нажимайте на слова по порядку."); return; }
    if (orders[said.join(" ")]) {
      done = true; cheer = performance.now(); order.classList.add("done");
      const heading = $("h2", tell.parentNode);
      heading.textContent = tr("Заказ принят");
      if (chips.includes(document.activeElement)) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      for (const c of chips) c.disabled = true;
      keep({ coffee: [...new Set([...past.coffee, target])] });
      tell.textContent = tr("Вы заказали кофе. Это и была задача на сегодня, завтра будет следующая."); shout.classList.add("on"); sign(true); loop.kick(); return;
    }
    const [right, id] = progress(said), word = WORDS.find((w) => w.id === id).label.replace(/ /g, "\u00a0");
    tell.textContent = !right ? tr("Почти. Начните с приветствия.") : lang === "en" ? `Good start. “${word}” comes next.` : `Начало верное. Дальше «${word}».`;
    back = setTimeout(() => { for (const c of $$(".chip", line).slice(right)) home(c); }, 1400); // what was right stays, the other words go home by themselves
    if (!calm) line.animate({ transform: ["none", "translateX(-9px)", "translateX(8px)", "translateX(-5px)", "none"] }, 380);
  };
  for (const c of chips) c.onclick = () => { clearTimeout(back); if (c.parentNode === line) home(c); else carry(c, line); check(); };

  /* Back again: the coffee stands on the table, and Lumi knows the next task of the plan. */
  if (served) {
    done = true; order.classList.add("done");
    for (const id of Object.keys(orders)[0].split(" ")) line.append(chipOf(id));
    $("h1", root).textContent = tr("Ваш кофе уже на столе");
    $(".intro p", root).textContent = tr("Вы заказали его в прошлый раз. Следующая задача по плану: спросить про аллергии и состав. Люми ждёт вас в Lumingo.");
    $(".intro .next", root).hidden = false;
    $("h2", tell.parentNode).textContent = tr("Заказ принят"); tell.textContent = tr("Кофе с прошлого раза. Хотите, закажите ещё один."); sign(true);
    const again = $(".again", root); again.hidden = false;
    again.onclick = () => {
      const focused = document.activeElement === again;
      done = false; again.hidden = true; sign(false); order.classList.remove("done"); shout.classList.remove("on");
      for (const c of chips) { home(c); c.disabled = false; }
      if (focused) chips[0].focus({ preventScroll: true });
      $("h2", tell.parentNode).textContent = tr("Теперь закажите"); check(); seen = -1; loop.kick();
    };
  }

  /* ---------- The bridge: a year of six study days a week, one plank for every six of the 180 hours to B1 ---------- */
  const NEED = 180, YEAR = 365 * (6 / 7), standing = past.minutes >= 10; // the bridge stays where it was left
  if (standing) range.value = past.minutes;
  let laid = 0, minutes = +range.value;
  const planks = Array.from({ length: PLANKS }, () => ({ k: 0, v: 0 }));
  const count = () => {
    minutes = +range.value;
    const h = Math.round((YEAR * minutes) / 60), short = NEED - h, word = h % 10 === 1 && h % 100 !== 11 ? "час" : h % 10 > 1 && h % 10 < 5 && !(h % 100 > 11 && h % 100 < 15) ? "часа" : "часов";
    laid = Math.min(PLANKS, Math.floor(h / 6)); $(".sum b").textContent = h; $(".sum span").textContent = lang === "en" ? "hours in a year" : `${word} за год`; $(".drag output").textContent = minutes;
    range.style.setProperty("--v", (minutes - 10) / 50);
    const enough = Math.ceil((NEED * 60) / YEAR), [say, how] = $$(".verdict span"), of = short % 10 === 1 && short % 100 !== 11 ? "часа" : "часов";
    say.textContent = short <= 0 ? tr("План по часам выполнен") : lang === "en" ? `${short} ${short === 1 ? "hour" : "hours"} short.` : `Не хватает ${short} ${of}.`;
    how.textContent = short <= 0 ? "" : lang === "en" ? `Study ${enough} minutes a day and you will make it` : `Занимайтесь по ${enough} минут, и успеете`;
    const verdict = $(".verdict").textContent.trim();
    range.setAttribute("aria-valuetext", lang === "en" ? `${minutes} minutes a day, ${h} hours in a year. ${verdict}` : `${minutes} минут в день, ${h} ${word} за год. ${verdict}`);
  };
  range.oninput = () => { count(); keep({ minutes }); loop?.kick(); }; count();
  if (standing) planks.forEach((q, i) => { q.k = i < laid ? 1 : 0; });

  /* ---------- Without a graphics card the same walk is a row of pictures, taken in the same town: [picture, hour, what a narrow screen shows of it] ---------- */
  const STILLS = [["start", 0, 12], ["hola", 0.12, 89], ["quisiera", 0.27, 98], ["cafe", 0.36, 89], ["favor", 0.47, 89], ["luz", 0.6, 75], ["sea", 0.77, 72], ["served", 0.6, 75], ["island", 1, 72]];
  let plain = false, preview = false, still = -1, pending = null, leaving = false;
  const picture = (name) => `img/town/${name === "sea" || name === "island" ? "" : `${target}/`}${name}.webp`;
  const sceneNow = () => Math.max(0, stage === 5 && done ? 7 : stage === 6 && laid === PLANKS ? 8 : stage);
  // Both frames use real buttons for touch and keyboard access. Only one preview can be open.
  let activeFilm = null;
  const closeFilm = () => {
    if (!activeFilm) return;
    activeFilm.preview.hidden = true;
    activeFilm.poster.setAttribute("aria-expanded", "false");
    activeFilm = null;
  };
  const makeFilm = (slot, id, rect, title, story, schedule) => {
    const poster = document.createElement("button"), preview = document.createElement("aside"), art = new Image();
    const film = { poster, preview, art, slot, id, rect, printed: null, lastFrame: null };
    poster.className = "film-poster";
    poster.hidden = preview.hidden = true;
    poster.type = "button";
    poster.setAttribute("aria-label", title);
    poster.setAttribute("aria-expanded", "false");
    poster.setAttribute("aria-controls", id);
    preview.className = "film-preview";
    preview.id = id;
    art.alt = "";
    const copy = document.createElement("p"), heading = document.createElement("strong");
    heading.textContent = title;
    copy.append(heading, story);
    preview.append(art, copy);
    if (schedule) {
      const note = document.createElement("span");
      note.textContent = schedule;
      preview.append(note);
    }
    st.append(preview);
    const open = () => {
      if (activeFilm === film) return;
      closeFilm();
      activeFilm = film;
      const box = poster.getBoundingClientRect();
      preview.hidden = false;
      poster.setAttribute("aria-expanded", "true");
      const x = clamp(box.left + box.width / 2 - preview.offsetWidth / 2, 10, st.clientWidth - preview.offsetWidth - 10);
      const above = box.top - preview.offsetHeight - 10;
      const y = above >= 64 ? above : clamp(box.bottom + 10, 64, st.clientHeight - preview.offsetHeight - 8);
      preview.style.transform = `translate(${x}px,${y}px)`;
    };
    const close = () => { if (activeFilm === film) closeFilm(); };
    poster.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") open(); });
    poster.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") close(); });
    poster.addEventListener("focus", () => { if (poster.matches(":focus-visible")) open(); });
    poster.addEventListener("blur", close);
    poster.addEventListener("click", () => preview.hidden ? open() : close());
    art.addEventListener("load", () => placePoster(film), { signal });
    return film;
  };
  const films = [
    makeFilm("poster1", "violet-eye", [939, 454, 70, 122], tr("Пурпурное око"),
      tr("Каждую ночь на этой дороге исчезают люди. Сегодня в зеркале мотоцикла она увидела одного из них.")),
    makeFilm("poster2", "unity-in-difference", [1227, 462, 84, 135], tr("Единство в различиях"),
      tr("Один строит миры за экраном. Другой наслаждается миром за его пределами. Что, если это один и тот же человек?"),
      tr("По многочисленным просьбам мы теперь показываем этот фильм ежедневно с 6 утра до 12 ночи.")),
  ];
  cv.after(...films.map((film) => film.poster));
  addEventListener("pointerdown", (e) => { if (e.target !== activeFilm?.poster) closeFilm(); }, { signal });
  addEventListener("keydown", (e) => { if (e.key === "Escape") closeFilm(); }, { signal });
  addEventListener("scroll", closeFilm, { passive: true, signal });
  addEventListener("resize", closeFilm, { signal });

  // Match object-fit: cover and object-position on the 1440 × 900 fallback still.
  const stillFrame = ([left, top, width, height]) => {
    if (!pending?.isConnected || pending.dataset.scene !== "favor") return;
    const w = pending.clientWidth, h = pending.clientHeight, scale = Math.max(w / 1440, h / 900);
    return [left * scale + (w - 1440 * scale) * STILLS[4][2] / 100, top * scale + (h - 900 * scale) * 0.8, width * scale, height * scale];
  };
  const placePoster = (film) => {
    const { poster, art, slot } = film;
    if (!art.naturalWidth) return;
    if (world && film.printed !== world) { world.showFilm(slot, art); film.printed = world; }
    const frame = world ? stage === 4 && world.filmFrame(slot) : stillFrame(film.rect);
    if (!frame) {
      if (!poster.hidden) poster.hidden = true;
      if (activeFilm === film) closeFilm();
      return;
    }
    if (poster.hidden) poster.hidden = false;
    if (film.lastFrame && frame.every((v, i) => v === film.lastFrame[i])) return;
    film.lastFrame = frame;
    const [x, y, w, h] = frame;
    poster.style.transform = `translate(${x}px,${y}px)`;
    poster.style.width = `${w}px`;
    poster.style.height = `${h}px`;
  };

  const paint = (n) => {
    if (n === still) return; still = n; const [name, , focus] = STILLS[n], m = new Image();
    m.className = "still"; m.alt = ""; m.src = picture(name); m.style.setProperty("--focus", `${focus}%`);
    m.dataset.scene = name;
    pending = m;
    for (const old of $$(".still", st)) old.remove();
    m.decode().then(() => {
      if (signal.aborted || pending !== m || world) return;
      cv.before(m);
      films.forEach(placePoster);
      if (!calm && !preview && !leaving) m.animate({ opacity: [0, 1] }, 400);
      leaving = false;
    }, () => { if (pending === m) pending = null; });
  };

  /* ---------- One frame ---------- */
  // Each quiet stop keeps the matching word, camera and character together.
  const stops = [0, ...HOLD.map(([a, b]) => (a + b) / 2), 6.7, 8.6];
  const edges = [...HOLD.map(([a]) => a - 0.2), CAFE[0] - 0.2, SEA[0] - 0.35];
  const quietPosition = (s) => {
    const next = edges.findIndex((edge) => s < edge);
    return next < 0 ? stops.at(-1) : stops[next];
  };
  let dusk = +isDark(); // the dark theme: 0 the hour of the walk, 1 night all the way
  // What moves by itself keeps its own time, so that a pause does not make the sea jump. With nobody at the page it slows down, later it waits: 30 frames a second,
  // 20 after eight seconds without a touch, none after a minute.
  let clock = 0, stirred = 0;
  const wake = () => {
    const slept = performance.now() - stirred > 60000;
    stirred = performance.now();
    if (slept && here && world) loop.kick();
  };
  for (const type of ["pointermove", "pointerdown", "touchstart", "keydown", "scroll", "wheel"]) addEventListener(type, wake, { passive: true, signal });
  document.addEventListener("visibilitychange", wake, { signal }); // a tab that is opened again is looked at
  let shot, loop = null, last = 0, sea = PIER - 1.4, lean = [0, 0], aim = [0, 0], cup = 0, seen = -1, busy = false;
  const show = (n) => {
    if (n === stage) return;
    if (stage === 5) fadeOut();
    stage = n;
    cues.forEach((c, i) => {
      const on = i === n;
      c.classList.toggle("on", on);
      c.inert = !on;
    });
  };
  const draw = (p, now) => {
    const s = calm ? quietPosition(p * LENGTH) : p * LENGTH;
    const progressChanged = s !== seen, falls = dusk !== +isDark();
    if (falls) dusk = calm || !world || !here ? +isDark() : clamp(dusk + (isDark() ? 1 : -1) * Math.min(50, now - last) / 1100);
    const calls = progressChanged || busy || falls, going = calls && now - last < 300;
    const pan = going && progressChanged && seen >= 0 && !calm;
    const alone = now - stirred;
    if (world && !world.lazy && !calm && !calls && now - last < (alone > 8000 ? 46 : 30)) return here;
    const dt = clamp((now - last) / 1000, 0, 0.05), time = clock += Math.min((now - last) / 1000, 0.1); last = now; seen = s;
    const at = HOLD.findIndex(([a, b]) => s > a - 0.2 && s < b + 0.12), atCafe = s > CAFE[0] - 0.2 && s < CAFE[1] + 0.05, atSea = s > SEA[0] - 0.35;
    if (progressChanged) {
      show(s < 0.45 ? 0 : at >= 0 ? at + 1 : atCafe ? 5 : atSea ? 6 : -1);
      collect(HOLD.filter(([a]) => s > a + 0.3).length);
      order.classList.toggle("on", s > HOLD[0][0] - 0.3 && s < CAFE[1] + 0.05);
      order.classList.toggle("open", atCafe);
      for (const c of chips) if (c.disabled !== (!atCafe || done)) c.disabled = !atCafe || done;
      shout.classList.toggle("on", atCafe && done);
      if (atSea && !past.minutes) keep({ minutes }); // seen once, it is built
    }
    // A jump can outrun the visibility observer. Skip the final poster and poses offscreen.
    if (p === 1 && root.getBoundingClientRect().bottom <= 0) return false;
    st.classList.toggle("left", s > 0.45); // the picture of the first frame belongs to the start only
    if (!world && (plain || (preview && stage > 0)) && stage >= 0) {
      paint(sceneNow());
    }
    if (!world && !plain && stage === 0 && still > 0) {
      pending?.remove(); pending = null; still = -1;
    }
    const day = plain ? STILLS[Math.max(0, still)][1] : lerp(daylight(s), lerp(0.95, 1, daylight(s)), mild(dusk));
    const lighting = hour(day), dark = lighting.night[0] > 0.4;
    const page = `rgb(${lighting.top.map((v) => Math.round(v * 32) * 8).join(" ")})`;
    const water = `rgb(${lighting.sea.map((v, i) => Math.min(255, Math.round(v * lighting.light[i] * 255))).join(" ")})`; // Safari's bars are see-through: behind the upper one is the sky, behind the lower one the water
    const mid = `${Math.round(scrollY / innerHeight * 4) / 4 * innerHeight + innerHeight / 2 | 0}px`; if (root.style.getPropertyValue("--mid") !== mid) root.style.setProperty("--mid", mid);
    if (page !== night) { night = page; root.dataset.page = page; }
    if (root.style.getPropertyValue("--sea") !== water) root.style.setProperty("--sea", water);
    const ink = dark ? "light" : "dark";
    if (root.dataset.bar !== ink) root.dataset.bar = ink;
    st.classList.toggle("dark", dark);
    if (s > 2.5 && s < 7.3) {
      for (const { art, id } of films) if (!art.src) art.src = `img/town/${id}.webp`;
    }
    if (!world) films.forEach(placePoster);
    if (!world || !here) return false;

    // planks fall one after another, each with a small bounce
    const crossing = s > 7.45, open = crossing || standing; let ready = 0;
    planks.forEach((q, i) => {
      const goal = open && i < laid && (!i || planks[i - 1].k > 0.35) ? 1 : i + 1 < PLANKS && planks[i + 1].k > 0.6 && open ? 1 : 0;
      if (calm) { q.k = open && i < laid ? 1 : 0; q.v = 0; } else for (let j = 0; j < 3; j++) { q.v += ((goal - q.k) * 420 - q.v * 26) * (dt / 3); q.k += q.v * (dt / 3); }
      if (q.k > 0.8) ready = i + 1;
    });
    const across = crossing && ready === PLANKS, goal = crossing && ready ? (across ? ISLAND - 3.4 : PIER + ready - 1) : PIER - 1.4, gap = goal - sea, stride = clamp(gap * 2.2, -13, 13) * dt; sea = calm || Math.abs(gap) < 0.02 ? goal : sea + (Math.abs(stride) > Math.abs(gap) ? gap : stride);
    // Finish the street before crossing. On the way back the same curve leads to the pier.
    const onSea = mild(span(s, LEGS.at(-1)[1], 8.55)), w = walk(s), moving = onSea > 0 && Math.abs(gap) > 0.02, joy = done ? (calm ? 1 : span(now - cheer, 0, 900)) : 0;
    cup = done ? (calm ? 1 : Math.min(1, joy * 1.6)) : 0;
    const x = lerp(w.x, sea, onSea), run = w.run + onSea * Math.max(1 - onSea, mild(span(Math.abs(gap), 0, 1)));
    const jump = w.hop + (run - w.run) * Math.abs(Math.sin(x * 1.3));
    const y = w.y + (jump - w.hop) * 0.5 + (atCafe && joy > 0 && joy < 1 ? Math.abs(Math.sin(joy * Math.PI * 2)) * 1.1 : 0);
    const h = laid / PLANKS, pose = onSea > 0.5 ? (across ? "cool" : moving ? "main" : h < 0.8 ? "support" : "main") : atCafe ? (done ? "cool" : "main") : at >= 0 && s > HOLD[at][0] + 0.25 ? "wink" : "main";
    if (s > 0.05 && s < 5.7) world.preparePose("wink");
    if (s > 4.5) world.preparePose("cool");
    if (s > 6) world.preparePose("support");
    const breath = calm ? 1 : 1 + Math.sin(time * 2.6) * 0.018 - (run - jump) * 0.09;
    const follow = 1 - Math.exp(-dt * 5);
    lean = calm ? [0, 0] : lean.map((v, i) => Math.abs(aim[i] - v) < 0.004 ? aim[i] : lerp(v, aim[i], follow));
    busy = !calm && (dusk !== +isDark() || moving || (joy > 0 && joy < 1) || lean.some((v, i) => Math.abs(aim[i] - v) > 0.004) || planks.some((q) => Math.abs(q.v) > 0.02));
    const c = along(s, x), away = Math.hypot(c[0] - c[3], c[2] - c[5]) * 0.035;
    try {
      world.draw({ cam: { eye: [c[0] + lean[0] * away, c[1] - lean[1] * away * 0.5, c[2]], at: c.slice(3, 6), fov: c[6], shift: c.slice(7) }, day, lighting, time: calm ? 0 : time, going, pan, rest: calm || (world.lazy && !calls && !busy), planks: planks.map((q) => q.k), cup, cat: { x, y, z: lerp(w.z, 4.4, onSea), size: wide ? 2.1 : 2.3, squash: breath, tilt: run * Math.sin(x * 1.05) * 0.1, pose } });
    } catch (error) {
      console.warn(error);
      flat();
      return false;
    }
    films.forEach(placePoster);
    if (world.tired) tire();
    if (!root.classList.contains("ready")) {
      root.classList.add("ready");
      pending = null; still = -1; preview = false;
      const pictures = $$(".still", st);
      Promise.allSettled(cv.getAnimations().map((a) => a.finished)).then(() => {
        for (const picture of pictures) picture.remove();
      });
    }
    if (shout.classList.contains("on")) {
      // Anchor the reply below the café sign, leaving room for the translated text.
      const [a, b] = world.project([53, 3.68, 0.32]);
      shout.style.transform = `translate(${Math.min(a, st.clientWidth - shout.offsetWidth - 16)}px,${Math.max(76, b + 8)}px)`;
    }
    return here && !calm && (busy || (!world.lazy && alone < 60000) || (calls && world.reduced)); // the sea and the steam move while somebody can see them
  };
  const measure = () => {
    wide = innerWidth > 1000 || getComputedStyle(st).getPropertyValue("--side").trim() === "1";
    shot = shots(wide);
    world?.size();
    seen = -1;
  };
  loop = scrub(root, draw, { measure, signal });
  const resume = () => {
    if (here && !paused()) { seen = -1; loop.kick(); }
  };
  const view = new IntersectionObserver(([e]) => { here = e.isIntersecting; resume(); });
  view.observe(st);
  signal.addEventListener("abort", () => view.disconnect());
  onTheme(() => loop.kick(), signal);
  // The deadline keeps running even when the visitor scrolls past the town.
  const loading = setTimeout(() => {
    if (!world && !plain) { preview = true; resume(); }
  }, 350);
  let attempt, timeout, restored = false;
  const stop = () => {
    clearTimeout(loading);
    clearTimeout(timeout);
    attempt?.abort();
  };
  signal.addEventListener("abort", stop);
  const flat = () => {
    stop();
    for (const film of films) film.printed = null;
    world = null; plain = true; preview = false;
    root.classList.remove("ready");
    root.classList.add("plain");
    loop.redraw();
  };
  // The town has eight seconds to come. They count only while the tab is looked at: in a hidden one the browser decodes no pictures, so nothing can be ready.
  const deadline = () => {
    clearTimeout(timeout);
    if (!document.hidden && !world && attempt && !attempt.signal.aborted) timeout = setTimeout(flat, 8000);
  };
  document.addEventListener("visibilitychange", deadline, { signal });
  /* This machine shows a few frames a second at best. The picture of the same place is fetched first, then it takes over, for the rest of the visit. */
  const TIRED = "town-pictures";
  const tire = () => {
    if (leaving) return;
    leaving = true;
    try { sessionStorage.setItem(TIRED, "1"); } catch { /* finds out again on the next page */ }
    const [name] = STILLS[sceneNow()], m = new Image();
    m.src = picture(name);
    m.decode().then(flat, flat);
  };
  const start = async () => {
    try { if (sessionStorage.getItem(TIRED)) { leaving = true; flat(); return; } } catch { /* starts as usual */ }
    attempt = new AbortController();
    const current = attempt.signal;
    deadline();
    try {
      const { town } = await import("./town.js");
      if (current.aborted) return;
      const next = await town(cv, current, loop.kick);
      if (current.aborted) return;
      if (!next) return flat();
      clearTimeout(timeout); clearTimeout(loading);
      world = next;
      settle();
      plain = false;
      root.classList.remove("plain");
      loop.redraw();
    } catch (error) {
      if (current.aborted) return;
      console.warn(error);
      flat();
    }
  };
  cv.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    flat();
  }, { signal });
  cv.addEventListener("webglcontextrestored", () => {
    if (restored || !plain) return;
    restored = true;
    start();
  }, { signal });
  start();

  /* Every sign of the street explains itself. */
  let lastSign = null;
  const hideGloss = () => {
    lastSign = null;
    gloss.classList.remove("on");
    cv.style.cursor = "";
  };
  const point = (e) => {
    if (!world) return;
    const r = st.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = world.sign(x, y);
    if (!calm && e.pointerType === "mouse") {
      aim = [x / r.width - 0.5, y / r.height - 0.5];
      if (world.lazy) loop.kick();
    }
    if ((s ?? null) === lastSign) return;
    if (!s) return hideGloss();
    lastSign = s;
    $("b", gloss).textContent = lettering(s.text);
    const label = $("span", gloss);
    label.textContent = s.text === "B1" ? tr("Можно жить и работать") : meaning(s.text);
    const [a, b] = world.tip(s);
    const margin = label.offsetWidth / 2 + 8;
    const tipX = clamp(a, margin, r.width - margin);
    const tipY = Math.max(60 + label.offsetHeight, b);
    gloss.style.transform = `translate(${tipX}px,${tipY}px)`;
    gloss.classList.add("on");
    cv.style.cursor = "help";
  };
  cv.addEventListener("pointermove", point); cv.addEventListener("pointerdown", point);
  cv.addEventListener("pointerleave", () => {
    hideGloss();
    aim = [0, 0];
    if (world?.lazy) loop.kick();
  });
  addEventListener("scroll", hideGloss, { passive: true, signal });
  addEventListener("resize", hideGloss, { signal });
});
