(function () {
  function read(key) {
    try { return window.localStorage.getItem(key); }
    catch { return null; }
  }

  var script = document.currentScript;
  var root = document.documentElement;
  var mode = (read("theme-mode") || "system").replace(/^"(.*)"$/, "$1");
  var isDark = mode === "light" || mode === "dark"
    ? mode === "dark"
    : typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;

  root.classList.toggle("dark", isDark);
  root.style.colorScheme = isDark ? "dark" : "only light"; // as in src/hooks/useTheme.tsx
  root.style.backgroundColor = isDark ? "#0A0A0A" : "#FAFAF8";

  var base = script && script.getAttribute("data-locale-redirect");
  var locale = read("locale");
  var tab = /^locale=(ru|en)(;pending)?(?:;|$)/.exec(window.name);
  if (tab?.[2] || (locale !== "ru" && locale !== "en")) locale = tab?.[1];
  var path = window.location.pathname;
  if (base && path.startsWith(base) && locale === "ru" && !/^\/*ru(?:\/|$)/i.test(path.slice(base.length))) {
    var clean = path.slice(base.length).replace(/^\/+/, "");
    window.location.replace(base + "ru" + (clean ? "/" + clean : "") + window.location.search + window.location.hash);
    return;
  }

  var image = script && script.getAttribute(isDark ? "data-preload-dark" : "data-preload-light");
  if (image) {
    var hint = document.createElement("link");
    hint.rel = "preload";
    hint.as = "image";
    hint.href = image;
    hint.setAttribute("fetchpriority", "high");
    document.head.appendChild(hint);
  }
})();
