// The scrollbar of both versions. It lies over the page and takes no room; the page itself still scrolls natively.
// Business draws a hairline, Creative a string that trembles with the speed and rings when it is let go. Both name the chapter:
// [data-chapter], and a long scene adds its own steps as `element.chapters`: [[share of the scene, name]].
// Mouse: it shows while the page moves; at the edge of the window it grows and tells the chapter, there it can be dragged or the edge pressed.
// Finger: it only shows and never takes a touch meant for the page; a long flick tells the chapters on the way, hold the line or pull the Creative string sideways to grab it.
// The Creative string is also a bow: pulled far and held still it gets an arrow, letting go shoots it out of the window and once across the page.
// Loaded before the first paint, so the native bar takes no room first. Without this script the native bar stays. The looks are in rail.css.
{
  const root = document.documentElement, creative = /\/creative(\/|$)/.test(location.pathname);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // An old iPhone cannot hide its own indicator, and high contrast needs the bar of the system.
  const own = "findLast" in Array.prototype && !matchMedia("(forced-colors: active)").matches && (CSS.supports("scrollbar-width", "none") || !matchMedia("(pointer: coarse)").matches);
  const NEAR = 28, AWAY = 44, HOLD = 220, REST = 900, LINGER = 500, FAR = 96, NOCK = 300, SPRING = "cubic-bezier(.3,1.5,.5,1)";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  const build = () => {
    const box = document.createElement("div");
    box.innerHTML = `<div class="rail" aria-hidden="true"><div class="rail-strip"></div>${creative
      ? `<svg class="rail-line"><defs><linearGradient id="rail-ink" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1"></linearGradient></defs><path stroke="url(#rail-ink)"/></svg><div class="rail-arrow"><svg viewBox="0 0 84 24">${'<path d="M6 12H66M40 12L34 6M40 12L34 18M49 12L43 6M49 12L43 18M64 5L79 12L64 19Z"/>'.repeat(2)}</svg></div>`
      : '<i class="rail-line"></i>'}<div class="rail-tag"><span class="rail-name"></span></div><div class="rail-hit"></div></div>`;
    const rail = box.firstElementChild, part = (name) => rail.querySelector(name);
    const strip = part(".rail-strip"), line = part(".rail-line"), tag = part(".rail-tag"), name = part(".rail-name"), hit = part(".rail-hit"), ink = part("linearGradient"), path = part("path"), arrow = part(".rail-arrow");

    let on = false, near = false, hurry = false, grab = null, finger = false, touched = false;
    let measured = -Infinity, H = 0, top = 0, max = 0, len = 0, y = 0, chapters = [], bands = [];
    let last = scrollY, speed = 0, trip = 0, raf = 0, then = 0, spare = 0, rest = 0, calmDown = 0;
    let amp = 0, wave = 0, pull = 0, ring = 0, said = "", typed = 0;

    /* ---------- What the page is made of ---------- */
    /* Creative: the ink of a scene and its colour, by the same rules as the header (bar in core.js). */
    const tint = (b) => {
      const { el } = b, end = el.matches(".ftr"), light = end || el.dataset.bar === "light" || (root.dataset.theme === "dark" && "night" in el.dataset);
      const page = end ? "var(--navy)" : el.dataset.page === "split" ? "var(--far)" : el.dataset.page ?? getComputedStyle(el).backgroundColor;
      b.ink = `var(--rail-${light ? "light" : "dark"})`; b.page = page;
      for (const s of b.stops) s.style.stopColor = b.ink;
    };
    /* Sections slide into place and pictures arrive while the page moves, so this is asked again four times a second. */
    const measure = (now) => {
      measured = now;
      const r = rail.getBoundingClientRect(), total = root.scrollHeight, from = (el) => el.getBoundingClientRect().top + scrollY;
      H = r.height; top = r.top; max = total - innerHeight; len = clamp(H * innerHeight / total, creative ? 64 : 48, H * 0.3);
      rail.classList.toggle("rail-none", max < 40);
      chapters = [...document.querySelectorAll("[data-chapter]")].flatMap((el) => {
        const start = from(el), way = el.offsetHeight - innerHeight;
        return [{ name: el.dataset.chapter, from: start - innerHeight * 0.4 }, ...(el.chapters ?? []).map(([share, word]) => ({ name: word, from: start + share * way }))];
      });
      for (const b of bands) b.from = from(b.el);
      ink?.setAttribute("y2", H);
      hit.style.height = `${len + 16}px`;
    };
    const chapter = () => {
      if (scrollY > max - 4) return chapters.at(-1);
      return chapters.findLast((c) => c.from <= scrollY) ?? chapters[0];
    };

    /* ---------- The name ---------- */
    const say = (text, back) => {
      if (text === said) return;
      const fresh = !said; said = text;
      if (!creative) { name.style.setProperty("--n", text.length + 3); typed = performance.now(); return; } // drawn letter by letter in write()
      const word = document.createElement("b"); word.textContent = text;
      const old = name.lastElementChild, width = name.offsetWidth;
      if (fresh || !old || calm.matches) { name.replaceChildren(word); return; }
      name.replaceChildren(old, word); old.className = "rail-gone";
      const side = back ? -110 : 110, time = { duration: 380, easing: SPRING };
      name.animate({ width: [`${width}px`, `${name.offsetWidth}px`] }, time);
      word.animate({ transform: [`translateY(${side}%)`, "none"] }, time);
      old.animate({ transform: ["none", `translateY(${-side}%)`] }, { duration: 200, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
    };
    /* Business types it like the logo: the caret runs ahead of the letters. */
    const write = (now) => {
      if (!typed) return;
      const n = calm.matches ? said.length : Math.max(0, Math.floor((now - typed) / 20));
      name.textContent = `<${said.slice(0, n)}${n < said.length ? "_" : "/>"}`;
      if (n >= said.length) typed = 0;
    };

    /* ---------- Drawing ---------- */
    const draw = (now) => {
      if (now - measured > 250) measure(now);
      const at = scrollY, l = len - Math.min(Math.max(0, -at, at - max) * 0.4, len * 0.5); // pulled past the end it gives way, as on a phone
      y = (max > 0 ? clamp(at / max) : 0) * (H - l);
      hit.style.transform = `translateY(${y - 8}px)`;
      if (creative) {
        bands.forEach((b, i) => {
          const a = clamp((b.from - at - top) / H), z = i + 1 < bands.length ? clamp((bands[i + 1].from - at - top) / H) : 1;
          b.stops[0].setAttribute("offset", i ? a : 0); b.stops[1].setAttribute("offset", z);
        });
        const bow = clamp((-pull - 40) / 40); // drawn far, the curve sharpens to a corner at the arrow
        let d = "";
        for (let i = 0; i <= 28; i++) { const t = i / 28, e = Math.sin(Math.PI * t) * (1 - bow) + (1 - Math.abs(2 * t - 1)) * bow; d += `${i ? "L" : "M"}${(54 + (Math.sin(t * Math.PI * 5 + wave) * amp + pull) * e).toFixed(2)} ${(y + t * l).toFixed(2)}`; }
        path.setAttribute("d", d);
        if (grab?.arrow) {
          const b = bands.findLast((s) => s.from <= at + top + y + l / 2) ?? bands[0];
          grab.x = 72 + pull + Math.cos(wave) * amp; grab.y = y + l / 2; // its tail sits on the string
          arrow.style.transform = `translate(${grab.x}px,${grab.y}px)`;
          if (b) { arrow.style.setProperty("--ink", b.ink); arrow.style.setProperty("--page", b.page); }
        }
      } else { line.style.transform = `translateY(${y}px)`; line.style.height = `${l}px`; }
      if (!near && !grab && !hurry) return;
      const c = chapter();
      if (c) say(c.name, speed < 0);
      write(now);
      const half = name.offsetHeight / 2, middle = clamp(y + l / 2, Math.max(half, 66 - top + half), H - half); // the header stays clear
      tag.style.transform = `translate(${Math.min(0, Math.max(pull, name.offsetWidth + 72 - innerWidth))}px,${middle}px)`;
      if (creative) { const b = bands.findLast((s) => s.from <= at + top + middle) ?? bands[0]; if (b) { name.style.backgroundColor = b.ink; name.style.color = b.page; } }
    };

    /* ---------- Moving ---------- */
    /* Every 8 ms, so that the string moves the same on 60 and 120 Hz. */
    const tick = () => {
      amp += ((calm.matches ? 0 : grab?.arrow ? 1 : clamp(Math.abs(speed) * 1.5, 0, 4)) - amp) * 0.08; wave += 0.2;
      if (calm.matches) { pull = ring = 0; } else if (grab) { if (finger) pull = grab.pull; else pull += (grab.pull - pull) * 0.3; ring = 0; } else { ring = (ring - pull * 0.09) * 0.95; pull += ring; }
    };
    const frame = (now) => {
      const dt = clamp(now - then, 1, 50), step = scrollY - last; then = now; last = scrollY;
      const jump = Math.abs(step) > innerHeight * 1.5; // the page was put elsewhere, it did not travel
      if (!jump) { trip += Math.abs(step); if (!grab && Math.abs(speed) > 1.5 && step && (scrollY <= 0 || scrollY >= max)) ring -= 2; } // it runs into the end
      speed += ((jump ? 0 : step / dt) - speed) * (1 - Math.exp(-dt / 40));
      if (finger && !grab) {
        const pace = Math.abs(speed) / innerHeight;
        if (pace > 0.0015 && trip > innerHeight * 1.2) { clearTimeout(calmDown); calmDown = 0; if (!hurry) { hurry = true; state(); } } else if (hurry && pace < 0.0004 && !calmDown) calmDown = setTimeout(slow, LINGER);
      }
      if (grab?.since && !grab.arrow && now - grab.since > NOCK && !calm.matches) { grab.arrow = true; if (finger) navigator.vibrate?.(8); state(); }
      for (spare += dt; spare >= 8; spare -= 8) tick();
      const live = grab || typed || Math.abs(speed) > 0.01 || amp > 0.05 || Math.abs(pull) > 0.1 || Math.abs(ring) > 0.1;
      if (!live) { speed = amp = pull = ring = 0; measured = -Infinity; } // the last frame stays on the screen, so it is measured anew
      draw(now);
      raf = live || typed ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf) { then = performance.now(); raf = requestAnimationFrame(frame); } };

    /* ---------- States ---------- */
    const state = () => {
      const open = Boolean(near || grab || hurry); if (!open) { said = ""; typed = 0; }
      for (const [k, v] of Object.entries({ on, near, grab: Boolean(grab), nock: Boolean(grab?.arrow), open, touch: finger })) rail.classList.toggle(`rail-${k}`, v); // the scenes have their own .grab, .on and .open
    };
    const fade = () => { if (near || grab || hurry) return; on = false; state(); };
    const wake = () => {
      if (!on) { on = true; measured = -Infinity; state(); }
      clearTimeout(rest); rest = setTimeout(fade, REST);
    };
    const slow = () => { calmDown = 0; hurry = false; wake(); state(); };
    const lean = (v) => { if (near === v) return; near = v; wake(); state(); kick(); };

    addEventListener("scroll", () => { if (!touched) { last = scrollY; return; } wake(); kick(); }, { passive: true }); // opening a page where it was left is not scrolling
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(type, () => {
      touched = true;
      if (type === "touchstart") { trip = 0; if (!finger) { finger = true; near = false; state(); } }
    }, { passive: true, capture: true });
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || grab || e.buttons) return;
      if (finger) { finger = hurry = false; state(); }
      lean(innerWidth - e.clientX < (near ? AWAY : NEAR));
    }, { passive: true });
    root.addEventListener("pointerleave", () => { if (!grab) lean(false); });
    addEventListener("pagehide", () => { near = hurry = false; fade(); });

    /* ---------- Taking hold of it ---------- */
    const go = (share, behavior = "instant") => scrollTo({ top: clamp(share) * max, behavior });
    let hold = 0, held = false, spot = null;
    const take = (at) => { held = true; grab = { dy: at.clientY - top - y, pull: 0 }; wake(); state(); kick(); };
    const pullTo = (at) => {
      const far = Math.max(0, innerWidth - 8 - at.clientX);
      grab.pull = -(far < 40 ? far : 40 + 80 * (1 - Math.exp((40 - far) / 80))); // the further, the tighter
      aim(at, far); go((at.clientY - top - grab.dy) / (H - len)); wake(); kick();
    };
    /* The arrow comes to a string held far and still: a hand that only drifts off the edge while it scrolls does not call it. Eased back, the string drops it. */
    const aim = (at, far) => {
      if (!creative) return;
      if (far < FAR * (grab.arrow ? 0.7 : 1)) { grab.since = 0; if (grab.arrow) { grab.arrow = false; state(); } } else if (!grab.since || (!grab.arrow && Math.abs(at.clientY - grab.still) > 24)) { grab.since = performance.now(); grab.still = at.clientY; }
    };
    /* The string stands at the right edge, so the arrow is gone at once. It comes back from the left and crosses the whole page. */
    const shoot = ({ x, y: height }) => {
      const shot = arrow.cloneNode(true), out = 100, across = 620, cut = out / (out + across), to = (left) => `translate(${left}px,${height}px)`;
      shot.classList.add("rail-shot"); rail.append(shot);
      shot.animate([{ transform: to(x) }, { transform: to(100), offset: cut }, { transform: to(-innerWidth - 16), offset: cut }, { transform: to(100) }], { duration: out + across }).onfinish = () => shot.remove();
    };
    const release = (fire) => {
      clearTimeout(hold); spot = null; if (!grab) return;
      const { arrow: loaded, x, y: height } = grab; grab = null;
      if (fire === true && loaded && x !== undefined && !calm.matches) shoot({ x, y: height });
      wake(); state(); kick();
    };
    hit.addEventListener("pointerdown", (e) => {
      if (e.button || e.pointerType === "touch") return;
      e.preventDefault(); hit.setPointerCapture(e.pointerId); take(e);
    });
    hit.addEventListener("pointermove", (e) => { if (grab && e.pointerType !== "touch") pullTo(e); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.addEventListener(type, (e) => {
      if (e.pointerType === "touch" || !grab) return;
      release(type === "pointerup"); lean(innerWidth - e.clientX < AWAY);
    });
    /* A finger is followed by its touches: when it lands on a page that still glides, the browser takes the pointer away, but not these. A swipe that starts here belongs to the page. */
    addEventListener("touchstart", (e) => {
      if (e.touches.length > 1) release();
    }, { passive: true });
    hit.addEventListener("touchstart", (e) => {
      held = false; clearTimeout(hold); spot = e.touches[0];
      if (e.touches.length === 1) hold = setTimeout(() => { take(spot); navigator.vibrate?.(8); }, HOLD); else release();
    }, { passive: true });
    hit.addEventListener("touchmove", (e) => {
      if (e.touches.length !== 1) { release(); return; }
      const at = e.touches[0];
      if (!grab && spot) {
        const dx = spot.clientX - at.clientX, dy = Math.abs(at.clientY - spot.clientY);
        if (Math.hypot(dx, dy) <= 8) return;
        clearTimeout(hold);
        // Decide once. A vertical swipe belongs to the page even if it later curves.
        if (creative && dx > dy && e.cancelable) take(spot);
        spot = null;
      }
      if (grab) { if (e.cancelable) e.preventDefault(); pullTo(at); }
    }, { passive: false });
    for (const type of ["touchend", "touchcancel"]) hit.addEventListener(type, () => release(type === "touchend"));
    hit.addEventListener("contextmenu", (e) => { if (finger) e.preventDefault(); });
    /* A tap goes through to what lies below. */
    hit.addEventListener("click", (e) => {
      if (!finger || held) return;
      document.elementsFromPoint(e.clientX, e.clientY).find((el) => !rail.contains(el))?.closest("a,button,[role=button]")?.click();
    });
    strip.addEventListener("click", (e) => { ring = calm.matches ? 0 : -5; wake(); kick(); go((e.clientY - top - len / 2) / (H - len), calm.matches ? "instant" : "smooth"); });

    /* ---------- The page changes ---------- */
    if (creative) {
      bands = [...document.querySelectorAll("[data-bar]:not(html),.ftr")].map((el) => {
        const stops = [0, 1].map(() => document.createElementNS("http://www.w3.org/2000/svg", "stop")); ink.append(...stops);
        return { el, stops, from: 0 };
      });
      const paint = () => { bands.forEach(tint); if (on) kick(); };
      const watch = new MutationObserver(paint);
      for (const b of bands) watch.observe(b.el, { attributeFilter: ["data-bar", "data-page"] });
      watch.observe(root, { attributeFilter: ["data-theme"] });
      paint();
    }
    document.body.append(rail);
    addEventListener("resize", () => { measured = -Infinity; if (on) kick(); });
  };

  if (own) {
    root.dataset.rail = creative ? "string" : "hair";
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", build, { once: true }); else build();
  }
}
