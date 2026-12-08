(function () {
  // App pages only (not the 404): honour an explicit earlier choice of Russian
  // before the prerendered English page paints. I18nProvider does the same
  // after hydration, for browsers that still run an older copy of this file.
  try {
    var script = document.currentScript;
    var path = window.location.pathname;
    if (
      script && script.hasAttribute("data-locale-redirect") &&
      window.localStorage.getItem("locale") === "ru" &&
      !/^\/ru(?:\/|$)/.test(path)
    ) {
      window.location.replace("/ru" + (path === "/" ? "" : path) + window.location.search + window.location.hash);
      return;
    }
  } catch {
    // no-op
  }

  try {
    var root = document.documentElement;
    var stored = window.localStorage && window.localStorage.getItem("theme-mode");
    var mode = stored ? String(stored).replace(/^"(.*)"$/, "$1") : "system";
    var isDark;

    if (mode === "light" || mode === "dark") {
      isDark = mode === "dark";
    } else {
      isDark =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
    }

    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    root.style.backgroundColor = isDark ? "#0A0A0A" : "#FAFAF8";

    // Project pages: the build passes the promo poster for both themes.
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
