(function () {
  var script = document.currentScript;
  try {
    var root = document.documentElement;
    var stored = window.localStorage && window.localStorage.getItem("theme-mode");
    var mode = stored ? String(stored).replace(/^"(.*)"$/, "$1") : "system";
    var isDark = mode === "light" || mode === "dark"
      ? mode === "dark"
      : typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;

    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    root.style.backgroundColor = isDark ? "#0A0A0A" : "#FAFAF8";

    var path = window.location.pathname;
    if (
      script && script.hasAttribute("data-locale-redirect") &&
      window.localStorage.getItem("locale") === "ru" &&
      !/^\/ru(?:\/|$)/i.test(path)
    ) {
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
  } catch {
    // no-op
  }
})();
