// The door between the versions. It stands where both pages have the same thing: on the first page the arch behind the portrait,
// and when it is not on the screen or the page has none, the switch in the header, on a phone the button of the menu that holds it.
// In: the next page spreads from the door. Out: Creative dissolves into the colour of its scene, and that plain colour draws together into the door.
// Loaded by both versions before the first paint; the drawing itself is in door.css.
{
  const root = document.documentElement, KEY = "door", $ = (s) => document.querySelector(s);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const isCreative = (url) => /\/creative(\/|$)/.test(new URL(url, location.href).pathname);
  const here = isCreative(location.href), project = /\/projects\/([^/]+)/.exec(location.pathname)?.[1];

  // Measured from the corner of the window, so the page and the header are cut along the same line.
  const outline = (x1, y1, x2, y2, round) => `xywh(${x1}px ${y1}px ${x2 - x1}px ${y2 - y1}px round ${round})`;
  // Two outlines with one centre: the door itself and the same shape grown over the whole screen. The wave never leaves the door.
  const outlines = () => {
    const a = $("[data-door-arch]")?.getBoundingClientRect();
    if (a?.width && a.top > 0 && innerHeight - a.top > a.height * 0.35) {
      const r = a.width / 2, x = a.left + r, y = a.top + r;
      const k = 1.03 * Math.max(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, 0)) / r, (innerHeight - y) / (a.bottom - y), 1);
      const arch = (n) => outline(x - r * n, y - r * n, x + r * n, y + (a.bottom - y) * n, `${r * n}px ${r * n}px 0px 0px`);
      return { door: "arch", shut: arch(1), open: arch(k), grow: `${k}`, axis: `${r}px`, foot: `${a.bottom}px`, soft: `${a.height * 0.45}px` };
    }
    const seen = (list) => [...document.querySelectorAll(list)].find((el) => el.offsetParent);
    const s = (seen("[data-version-switch] a, .vs a") ?? seen("[data-mobile-menu-trigger], .nav .burger"))?.getBoundingClientRect();
    if (!s) return {};
    const x = (s.left + s.right) / 2, y = (s.top + s.bottom) / 2, h = s.height / 2, far = 1.03 * Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    return { door: "switch", shut: outline(s.left, s.top, s.right, s.bottom, `${h}px`), open: outline(x - far, y - far, x + far, y + far, `${far}px`) };
  };
  const portraitInView = () => {
    const r = $(here ? ".stage" : "[data-door-man]")?.getBoundingClientRect();
    return Boolean(r) && r.top < innerHeight * 0.95 && r.top + r.height * 0.3 > 0;
  };
  // An open dialog lies over the header and the portrait: then the page moves as one sheet.
  const cover = () => $("dialog[open],[role=dialog]");
  const colour = () => { const over = cover(); return over ? getComputedStyle(over).backgroundColor : getComputedStyle(root).getPropertyValue("--page").trim() || getComputedStyle($(".nav") ?? root, "::before").backgroundColor; }; // the header itself is see-through on an iPhone

  const last = () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY));
      const colour = saved?.colour;
      const valid = typeof colour === "string" && /^(?:rgba?|oklch|color)\([^()]+\)$/.test(colour) && CSS.supports("color", colour);
      return { portrait: saved?.portrait === true, colour: valid ? colour : null, way: saved?.way };
    } catch { return {}; }
  };

  const mark = (transition, side, portrait) => {
    root.classList.add("door", side);
    root.classList.toggle("door-parts", !cover());
    root.classList.toggle("door-man", portrait);
    const clean = () => {
      root.classList.remove(...[...root.classList].filter((name) => /^door/.test(name)));
      for (const name of ["shut", "open", "grow", "axis", "foot", "soft"]) root.style.removeProperty(`--door-${name}`);
      $(".door-sheet")?.remove();
    };
    transition.finished.then(clean, clean);
  };
  // While it runs the browser gives every press to the root. Then the transition ends at once and the press goes to what lies under it;
  // the first moment is left out, it may be the second half of a double click on the other page.
  const interrupt = (transition) => {
    const start = performance.now();
    const press = (e) => {
      if (e.target !== root || performance.now() - start < 400) return;
      transition.finished.then(() => document.elementFromPoint(e.clientX, e.clientY)?.closest("a,button")?.click(), () => {});
      transition.skipTransition();
    };
    const stop = () => removeEventListener("click", press);
    addEventListener("click", press); transition.finished.then(stop, stop);
  };
  // The root also takes the pointer meanwhile, so :hover is silent. A pointer on the photo keeps the arch lit instead of letting it cool and light up again.
  const watch = (transition) => {
    const over = (e) => {
      const r = $(".door-link")?.getBoundingClientRect();
      if (!r?.width) return;
      // Match the rounded top of .door-link while the transition owns hit testing.
      const radius = r.width / 2;
      const x = e.clientX - r.left - radius;
      const y = Math.min(0, e.clientY - r.top - radius);
      root.classList.toggle("door-near", e.clientY < r.bottom && x * x + y * y < radius * radius);
    };
    const types = ["pointermove", "pointerover"], stop = () => { for (const type of types) removeEventListener(type, over); };
    for (const type of types) addEventListener(type, over, { passive: true });
    transition.finished.then(stop, stop);
  };
  const aim = ({ door, ...way }) => {
    if (!["arch", "switch"].includes(door)) return;
    for (const name of ["shut", "open", "grow", "axis", "foot", "soft"]) {
      const value = way[name];
      if (typeof value !== "string") continue;
      const valid = name === "shut" || name === "open"
        ? /^xywh\([^()]+\)$/.test(value) && CSS.supports("clip-path", value)
        : /^\d+(?:\.\d+)?(?:px)?$/.test(value);
      if (valid) root.style.setProperty(`--door-${name}`, value);
    }
    root.classList.toggle("door-arch", door === "arch");
  };

  addEventListener("pageswap", (e) => {
    // The browser hides where its own Back button leads: then it is the page we came from.
    const to = e.activation?.entry?.url ?? (e.activation?.navigationType === "traverse" ? window.navigation?.activation?.from?.url : null);
    if (!e.viewTransition || !to || calm.matches || isCreative(to) === here) return;
    // The portrait travels only between two pages that both show it.
    const portrait = !cover() && portraitInView();
    try { sessionStorage.setItem(KEY, JSON.stringify(here ? { portrait, colour: colour() } : { portrait, way: outlines() })); } catch { /* opens from the middle, without the portrait */ }
    mark(e.viewTransition, here ? "door-out" : "door-in", portrait);
  });

  addEventListener("pagereveal", (e) => {
    if (!e.viewTransition) return;
    const from = window.navigation?.activation?.from?.url ?? document.referrer;
    if (!from || isCreative(from) === here) { if (!here) e.viewTransition.skipTransition(); return; }
    if (calm.matches) { e.viewTransition.skipTransition(); return; }
    const left = last();
    if (here) {
      const portrait = Boolean(left.portrait) && portraitInView();
      if (portrait) root.dataset.doorArrived = ""; // it came with us and does not rise once more
      mark(e.viewTransition, "door-in", portrait); interrupt(e.viewTransition);
      root.classList.add("door-new");
      aim(left.way ?? {});
      return;
    }
    const sheet = document.createElement("div");
    sheet.className = "door-sheet"; sheet.setAttribute("aria-hidden", "true"); if (project) sheet.dataset.to = project;
    if (left.colour) sheet.style.setProperty("--door-from", left.colour);
    root.append(sheet);
    mark(e.viewTransition, "door-out", portraitInView()); interrupt(e.viewTransition); watch(e.viewTransition);
    root.classList.add("door-new", "door-wait"); root.classList.toggle("door-rise", !left.portrait); // nothing moves before the door is measured
    // A project page is drawn by its script. Until the door is there the plain colour stays, under the header of Creative.
    const start = performance.now(), wanted = project ? "[data-version-switch] a" : "[data-door-arch]";
    const go = () => {
      if (!$(wanted) && performance.now() - start < 2500) { requestAnimationFrame(go); return; }
      aim(outlines());
      root.classList.remove("door-wait");
    };
    go();
  });

  // Fetch what the other page is drawn with as soon as someone reaches for the door, and in Creative for the next page.
  const EVENTS = ["pointerover", "pointerdown", "focusin"], DOORS = "[data-version-switch] a,.vs a,.door-link", warmed = new Set([location.pathname]);
  const warm = async (e) => {
    const link = e.target.closest?.("a[href]"), href = link?.href;
    if (!href || link.origin !== location.origin || warmed.has(link.pathname) || navigator.connection?.saveData) return;
    const toCreative = isCreative(href);
    const withinCreative = here && toCreative;
    const switching = here !== toCreative && link.matches(DOORS);
    if (!withinCreative && !switching) return;
    warmed.add(link.pathname);
    try {
      const response = await fetch(href);
      if (!response.ok) return;
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      const base = new URL(page.querySelector("base")?.getAttribute("href") ?? "", response.url), full = (url) => new URL(url, base).href;
      // The pages share modules, and each entry can appear both as a script and a modulepreload.
      const known = new Set(Array.from(document.querySelectorAll("script[src],link[href]"), (el) => el.src || el.href));
      for (const el of page.querySelectorAll('link:is([rel=stylesheet],[rel=modulepreload],[as=font]),script[src]')) {
        const url = full(el.getAttribute(el.localName === "script" ? "src" : "href"));
        if (known.has(url)) continue;
        known.add(url);
        const l = document.createElement("link");
        l.rel = "prefetch"; l.href = url;
        if (el.getAttribute("as") === "font") { l.as = "font"; l.crossOrigin = ""; }
        document.head.append(l);
      }
      const hero = page.querySelector("img[fetchpriority=high]"), shown = hero?.closest("picture") ?? hero;
      if (hero?.srcset) { // the browser picks the same file here as it will there
        hero.removeAttribute("src");
        for (const el of [hero, ...shown.querySelectorAll("source")]) el.srcset = el.getAttribute("srcset").replace(/[^\s,]+(?=\s+\d+w)/g, full);
        warm.portrait = document.importNode(shown, true);
      }
    } catch { /* it loads on the way then */ }
  };
  for (const type of EVENTS) addEventListener(type, warm, { passive: true });
}
