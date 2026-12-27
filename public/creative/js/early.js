// Runs before the page is painted: picks the language, holds the plain layout back while the scenes start and moves one page into the next.
{
  const root = document.documentElement;
  const translated = root.lang === "en"; // the build has written this page in English
  // The page is painted as its scenes begin. The plain layout is for a scene that did not start:
  // by then every module has run or failed, and on a very slow line nobody waits longer than three seconds.
  // The cover of the home page also needs its font (home.js), without it the whole name would show for a moment and then grow again.
  const settle = () => root.classList.remove("boot", "wait");
  root.classList.add("boot");
  document.addEventListener("DOMContentLoaded", () => {
    // English modules still wait for en.js here. Importing a running module again only tells when it is done.
    const modules = [...document.querySelectorAll("script[type=module]")].map(({ src }) => import(src));
    Promise.allSettled(modules).then(() => window.cover).then(settle, settle);
  }, { once: true });
  setTimeout(settle, 3000);
  let saved = null;
  try { saved = localStorage.getItem("locale"); } catch { /* storage is closed: the tab remembers instead */ }
  const locale = (v) => v === "ru" || v === "en" ? v : null;
  const tab = /^locale=(ru|en)(;pending)?(?:;|$)/.exec(window.name);
  if (tab?.[2] || !locale(saved)) saved = tab?.[1];
  const url = new URL(location.href);
  const english = url.pathname.endsWith("/en");
  const asked = english ? "en" : locale(url.searchParams.get("lang"));
  if (english && url.searchParams.has("lang")) {
    url.searchParams.delete("lang");
    history.replaceState(history.state, "", url);
  }
  if (asked && asked !== saved) {
    saved = asked;
    try {
      localStorage.setItem("locale", asked);
      if (tab?.[2]) window.name = "";
    } catch { window.name = `locale=${asked};pending`; }
  }
  let theme = "";
  try { theme = localStorage.getItem("theme-mode") ?? ""; } catch { /* as in the system */ }
  theme = theme.replace(/^"(.*)"$/, "$1");
  if (theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)) root.dataset.theme = "dark";
  const near = ["ru", "hy", "az", "be", "kk", "ky", "tg", "tk", "uz"].includes((navigator.language || "").split(/[-_]/)[0].toLowerCase());
  root.lang = saved ?? (near ? "ru" : "en");
  if (root.lang === "en") {
    if (!translated) root.classList.add("wait");
    // Share the early request with lang.js. Keep the three-second fallback on a stalled translation.
    window.english = import("./en.js");
    window.english.catch(settle);
  }
  if (document.currentScript?.hasAttribute("data-town")) {
    // Match the lesson language and crop in lumingo.css before importing the scene.
    const tall = matchMedia("(max-width:1000px) and (min-height:621px),(max-width:539px)").matches;
    const poster = document.createElement("link");
    poster.rel = "preload"; poster.as = "image"; poster.fetchPriority = "high";
    poster.href = `img/town/${root.lang === "en" ? "ru" : "en"}/first-${tall ? "tall" : "wide"}.webp`;
    document.head.append(poster);

    // The short static layout would otherwise start a phone download.
    // Release even if the demo fails to initialise.
    root.classList.add("pending-demo");
    const release = () => root.classList.remove("pending-demo");
    document.addEventListener("DOMContentLoaded", release, { once: true });
    setTimeout(release, 3000);
  }
  let hello;
  try {
    hello = sessionStorage.getItem("studio-hello");
    sessionStorage.removeItem("studio-hello");
  } catch {
    if (window.name.endsWith(";hello")) { window.name = window.name.slice(0, -6); hello = saved; }
  }
  if (hello === root.lang) root.dataset.hello = hello;
  // Own both halves of arrival, even when the module graph never resolves.
  if (root.classList.contains("wait") || root.dataset.hello) {
    root.dataset.helloUntil = String(performance.now() + 3000);
    setTimeout(() => {
      root.classList.remove("wait");
      delete root.dataset.hello;
      delete root.dataset.helloUntil;
      document.querySelector(".hello-box[data-arrival]")?.remove();
    }, 3000);
  }
  if (root.dataset.hello) { // the greeting is painted first, so its letters must be here first
    for (const part of root.dataset.hello === "ru" ? ["cyrillic", "latin"] : ["latin"]) {
      const l = document.createElement("link");
      l.rel = "preload"; l.as = "font"; l.type = "font/woff2"; l.crossOrigin = ""; l.href = `fonts/sofia-xc-${part}.woff2`;
      document.head.append(l);
    }
  }
}

// Settles when the page has arrived: at once, or when the transition that brought it is over.
// Whatever keeps the processor busy waits for this, so nothing stops the picture halfway.
window.arrival = "onpagereveal" in window ? new Promise((resolve) => {
  addEventListener("pagereveal", ({ viewTransition }) => {
    if (viewTransition) viewTransition.finished.then(resolve, resolve);
    else resolve();
  }, { once: true });
}) : Promise.resolve();

// The project comes up over the page it was chosen on, see core.css. Ordinary links and history still work without View Transitions.
{
  const root = document.documentElement;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rise = ({ finished }) => {
    const clean = () => root.classList.remove("project-transition");
    root.classList.add("project-transition");
    finished.then(clean, clean);
  };
  addEventListener("pageswap", ({ viewTransition, activation }) => {
    if (!viewTransition || activation?.navigationType !== "push" || document.querySelector("dialog[open]") || calm()) return;
    const chosen = [...document.links].some((a) => {
      if (a.href !== activation.entry.url || a.closest("[inert]") || !a.closest(".pin .st,.nx")) return false;
      const { top, bottom } = a.getBoundingClientRect();
      return bottom > 0 && top < innerHeight;
    });
    if (chosen) rise(viewTransition);
  });
  addEventListener("pagereveal", ({ viewTransition }) => {
    const { navigationType, from } = window.navigation?.activation ?? {};
    if (!viewTransition || navigationType !== "push" || !from?.url || calm()) return;
    if (/^\/creative\/((voicenotes|lumingo)(\/en)?|en)?$/.test(new URL(from.url).pathname) && document.querySelector(".story,.town")) rise(viewTransition);
  });
}
