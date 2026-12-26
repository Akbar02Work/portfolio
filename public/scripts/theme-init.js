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
  root.style.colorScheme = isDark ? "dark" : "light";
  root.style.backgroundColor = isDark ? "#0A0A0A" : "#FAFAF8";

  var path = window.location.pathname;
  if (script && script.hasAttribute("data-locale-redirect") && read("locale") === "ru" && !/^\/ru(?:\/|$)/i.test(path)) {
    var clean = path.replace(/^\/+/, "/");
    window.location.replace("/ru" + (clean === "/" ? "" : clean) + window.location.search + window.location.hash);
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
