// Runs before the page is painted: picks the language and keeps the text hidden until it is translated.
{
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem("locale"); } catch { /* storage is closed: the tab remembers instead */ }
  saved ??= /^locale=(ru|en)/.exec(window.name)?.[1];
  const near = ["ru", "hy", "az", "be", "kk", "ky", "tg", "tk", "uz"].includes((navigator.language || "").slice(0, 2).toLowerCase());
  if ((saved ?? (near ? "ru" : "en")) === "en") { root.lang = "en"; root.classList.add("wait"); setTimeout(() => root.classList.remove("wait"), 3000); }
  try { const hello = sessionStorage.getItem("studio-hello"); if (hello) { sessionStorage.removeItem("studio-hello"); root.dataset.hello = hello; } } catch { if (window.name.endsWith(";hello")) { window.name = window.name.slice(0, -6); root.dataset.hello = saved; } }
}
