// Runs before the page is painted: picks the language and keeps the text hidden until it is translated.
{
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem("locale"); } catch { /* storage is closed: the tab remembers instead */ }
  saved ??= /^locale=(ru|en)/.exec(window.name)?.[1];
  const near = ["ru", "hy", "az", "be", "kk", "ky", "tg", "tk", "uz"].includes((navigator.language || "").slice(0, 2).toLowerCase());
  if ((saved ?? (near ? "ru" : "en")) === "en") { root.lang = "en"; root.classList.add("wait"); setTimeout(() => root.classList.remove("wait"), 3000); }
  try { const hello = sessionStorage.getItem("studio-hello"); if (hello) { sessionStorage.removeItem("studio-hello"); root.dataset.hello = hello; } } catch { if (window.name.endsWith(";hello")) { window.name = window.name.slice(0, -6); root.dataset.hello = saved; } }
  if (root.dataset.hello) { // the greeting is painted first, so its letters must be here first
    for (const part of root.dataset.hello === "ru" ? ["cyrillic", "latin"] : ["latin"]) {
      const l = document.createElement("link");
      l.rel = "preload"; l.as = "font"; l.type = "font/woff2"; l.crossOrigin = ""; l.href = `fonts/sofia-xc-${part}.woff2`;
      document.head.append(l);
    }
  }
}

// Let the selected cover grow into the project's first scene. Ordinary links and history still work without View Transitions.
const projectTransition = (transition, element) => {
  if (!element || !transition) return;
  const root = document.documentElement;
  root.classList.add("project-transition");
  element.style.viewTransitionName = "project";
  transition.finished.then(() => {
    element.style.viewTransitionName = "";
    root.classList.remove("project-transition");
  });
};
addEventListener("pageswap", (e) => {
  if (!e.viewTransition || e.activation?.navigationType !== "push" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const link = [...document.links].find((a) => {
    if (a.href !== e.activation.entry.url || a.closest("[inert]")) return false;
    const rect = a.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  });
  projectTransition(e.viewTransition, link?.closest(".hero,.pin .st,.nx"));
});
addEventListener("pagereveal", (e) => {
  const source = window.navigation?.activation;
  if (!e.viewTransition || source?.navigationType !== "push" || !source.from?.url || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (/^\/creative\/(voicenotes|lumingo)?$/.test(new URL(source.from.url).pathname)) {
    projectTransition(e.viewTransition, document.querySelector(".story .st,.town .st"));
  }
});
