// Keeps the reader's place, the same way in Business and in Creative: when a phone is turned or a window changes size,
// and when a link leads from a project to the list of projects. The switch between the versions opens the same page there from its start (door.js).
// Back and reload are the browser's own work. Loaded by both versions before the first paint, ahead of door.js.
{
  const LINE = 0.3, GO = "place-go", PROJECT = { voicenotes: ".pin.vn", lumingo: ".pin.lu" };
  const kindOf = (path) => (/\/creative(\/|$)/.test(path) ? "creative" : "business");
  const isHome = (path) => /^\/(ru\/?)?$|\/creative\/(index\.html|en)?$/.test(path);
  const store = {
    get(key) { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* opens at the top then */ } },
    take(key) { const value = this.get(key); try { sessionStorage.removeItem(key); } catch { /* nothing was kept */ } return value; },
  };
  const key = () => `place:${kindOf(location.pathname)}`;
  const jump = (top) => scrollTo({ top, behavior: "instant" });

  /* A place is an element and how far the page has gone through it. In a scene that is pinned to the screen that is the moment of the scene, elsewhere the text a third down the window. */
  const pinned = (s, r) => r.height > innerHeight * 1.5 && s.firstElementChild && /sticky|hold/.test(getComputedStyle(s.firstElementChild).position + getComputedStyle(s.firstElementChild).animationName); // hold: css/core.css
  const find = () => {
    if (scrollY < 4) return null;
    for (const s of document.querySelectorAll("section")) {
      const r = s.getBoundingClientRect(); if (r.top > 1 || r.bottom < innerHeight - 1 || !pinned(s, r)) continue;
      const p = -r.top / (r.height - innerHeight); return { el: s, pin: true, p: s.scene ? s.scene.at(p) : p };
    }
    const line = innerHeight * LINE; let best = null, least = Infinity;
    for (const el of document.querySelectorAll("main :is(h1,h2,h3,p,li,img,video,figure,section)")) {
      const r = el.getBoundingClientRect(); if (!r.height || r.bottom < 0 || r.top > innerHeight) continue;
      const gap = line < r.top ? line - r.top : line > r.bottom ? line - r.bottom : 0, score = Math.abs(gap) * 4 + r.height;
      if (score < least) { least = score; best = { el, gap, p: Math.min(1, Math.max(0, (line - r.top) / r.height)) }; }
    }
    return best;
  };
  const put = ({ el, pin, p, gap = 0 }) => {
    const r = el.getBoundingClientRect(), top = scrollY + r.top;
    jump(pin ? top + (el.scene ? el.scene.to(p) : p) * (r.height - innerHeight) : top + p * r.height + gap - innerHeight * LINE);
  };

  /* ---------- What stays on the screen of an iPhone ---------- */
  // There the scroll itself holds the bar and the pinned scenes (creative/css/core.css, src/index.css) and has to know how far each of them goes.
  // Safari reckons with the old page until one of these numbers changes, so every new height of the page changes them all, if only by a hair.
  if (CSS.supports("(-webkit-touch-callout:none) and (display:grid-lanes)")) {
    const root = document.documentElement; let hair = 0;
    new ResizeObserver(() => {
      if (!document.body) return;
      hair = hair ? 0 : 0.01;
      root.style.setProperty("--page-run", `${document.body.offsetHeight + hair}px`);
      for (const st of document.querySelectorAll(".st")) st.style.setProperty("--run", `${st.parentElement.offsetHeight - st.offsetHeight + hair}px`);
      root.dataset.held = "";
    }).observe(root);
    // A window over the page is an ordinary block there as well, put where the page stands.
    const lay = (dialog) => dialog?.style.setProperty("--at", `${scrollY}px`);
    document.addEventListener("beforetoggle", (e) => { if (e.newState === "open" && e.target.matches("dialog")) lay(e.target); }, true);
    addEventListener("scroll", () => lay(document.querySelector("dialog[open]")), { passive: true });
  }

  /* ---------- The window changes size ---------- */
  let spot = null, width = innerWidth, height = innerHeight, timer = 0, held = null, noted = 0;
  // Height changes the whole layout on wide desktops (door.css). On a phone
  // the toolbar coming and going during a swipe must never start a restore.
  const resized = () => width !== innerWidth || (innerWidth >= 1440 && height !== innerHeight);
  const note = () => { if (resized() || held) return false; spot = find(); noted = performance.now(); return true; };
  addEventListener("scroll", () => {
    if (performance.now() - noted > 250) note(); // a phone may be turned while the page still glides
    clearTimeout(timer); timer = setTimeout(() => { if (note()) save(); }, 120);
  }, { passive: true });
  addEventListener("resize", () => {
    if (!resized()) return;
    clearTimeout(timer); width = innerWidth; height = innerHeight;
    const turn = held = spot?.el.isConnected ? { ...spot } : null;
    if (!turn) return;
    const again = () => { if (held === turn && turn.el.isConnected) put(turn); };
    // The scenes measure themselves first, a phone settles a little later. A slow phone may take longer than all of this, so the last word is a frame, not a clock.
    requestAnimationFrame(again); setTimeout(again, 100);
    setTimeout(() => requestAnimationFrame(() => { again(); setTimeout(() => { if (held === turn) held = null; }, 130); }), 320);
  });
  let touched = false;
  const interrupt = () => {
    touched = true;
    // The viewport can already have its new size before our resize event.
    // In that gap even a not-yet-started restore must yield to the reader.
    if (!held && !resized()) return;
    held = spot = null;
    requestAnimationFrame(note);
  };
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(type, interrupt, { passive: true, capture: true });

  /* ---------- The first page of each version is left and opened again ---------- */
  const sections = () => [...document.querySelectorAll("section")];
  const save = () => {
    if (!isHome(location.pathname)) return;
    const all = sections(), i = all.findIndex((s) => { const r = s.getBoundingClientRect(); return r.top <= innerHeight / 2 && r.bottom > innerHeight / 2; }), r = all[i]?.getBoundingClientRect();
    store.set(key(), { y: scrollY, w: innerWidth, h: innerHeight, i, p: r ? (innerHeight / 2 - r.top) / r.height : 0 });
  };
  addEventListener("pagehide", save);
  /** Opens the first page where it was left; with `section` only if that was inside it. Tells whether it did. */
  const back = (section) => {
    const kept = store.get(key());
    if (!Number.isInteger(kept?.i) || kept.i < 0) return false;
    const s = sections()[kept.i];
    if (!s || (section && s !== section)) return false;
    if (kept.w === innerWidth && kept.h === innerHeight && Number.isFinite(kept.y) && kept.y >= 0 && kept.y <= document.documentElement.scrollHeight) {
      jump(kept.y);
    } else {
      if (!Number.isFinite(kept.p) || kept.p < 0 || kept.p > 1) return false;
      const r = s.getBoundingClientRect();
      jump(kept.y === 0 ? 0 : scrollY + r.top + kept.p * r.height - innerHeight / 2);
    }
    return true;
  };
  window.portfolioPlace = {
    back: (id) => back(document.getElementById(id)),
    get restoring() { return Boolean(held) || resized(); },
  };

  addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]"); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== "_self")) return;
    const to = new URL(a.href), here = kindOf(location.pathname); if (to.origin !== location.origin || !isHome(to.pathname)) return;
    if (here === "creative" && kindOf(to.pathname) === here && to.hash === "#work" && !isHome(location.pathname)) store.set(GO, { project: location.pathname.replace(/(\/en|\.html)$/, "").split("/").pop() });
  });

  const go = store.take(GO), type = performance.getEntriesByType("navigation")[0]?.type;
  if (typeof go?.project === "string" && Object.hasOwn(PROJECT, go.project) && type === "navigate" && isHome(location.pathname) && location.hash === "#work") {
    history.replaceState(history.state, "", location.pathname + location.search); // the browser would scroll to the start of the section
    const land = () => {
      if (touched) return;
      const scene = document.querySelector(PROJECT[go.project]);
      if (!back(scene) && scene) jump(scrollY + scene.getBoundingClientRect().top);
    };
    addEventListener("pagereveal", land, { once: true }); addEventListener("DOMContentLoaded", land, { once: true }); addEventListener("load", land, { once: true });
  }
}
