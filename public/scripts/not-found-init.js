(function () {
  if (!/^\/ru(?:\/|$)/i.test(window.location.pathname)) return;
  document.documentElement.lang = "ru";
  document.querySelectorAll("[data-ru]").forEach(function (el) {
    el.textContent = el.getAttribute("data-ru");
  });
  document.querySelector("[data-home-link]").setAttribute("href", "/ru");
})();
