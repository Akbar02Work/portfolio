// Site language. The markup is written in Russian, the English for it is in en.js.
import { arrive, makeSwitch } from "./switch.js";
import { isDark, makeTheme } from "./theme.js";
import { screenURL } from "./screens.js";

const root = document.documentElement;
export const lang = root.lang === "en" ? "en" : "ru";
// The lazy src works without JS. Keep English screens hidden until the URL is selected.
const ahead = new Set();
for (const img of document.querySelectorAll("img[data-screen]")) {
  const url = screenURL(img.dataset.screen, lang, isDark());
  if (img.getAttribute("src") !== url) img.src = url;
  if (!img.closest(".reel,.story")) ahead.add(img.closest("section"));
}
// Resolve screen language synchronously, even if the English dictionary is still in flight.
const en = lang === "en" ? await (window.english ?? import("./en.js")) : null;
export const tr = (s) => en ? en.english(s) : s;
export const missing = () => en ? [...en.untranslated] : [];
if (en && document.body.lang === "ru") en.translate(document);
document.body.removeAttribute("lang");

// A pinned scene moves its screens about, so the browser cannot tell by their place when they will be needed. They come with their section,
// a screen ahead of it, and only when the first screen of the page has all it needs.
const near = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    for (const img of target.querySelectorAll("img[data-screen]")) if (!img.closest(".reel")) img.loading = "eager";
  }
}, { rootMargin: "100% 0px" });
const watch = () => { for (const section of ahead) near.observe(section); };
if (document.readyState === "complete") watch(); else addEventListener("load", watch, { once: true });
root.classList.remove("wait");

/* The switch: remembers the choice, reopens the page in the other language and returns to the same place. */
const next = lang === "ru" ? "en" : "ru", KEY = "studio-scroll";
const rememberLocale = (locale) => {
  try {
    localStorage.setItem("locale", locale);
    if (/^locale=(ru|en);pending(?:;|$)/.test(window.name)) window.name = "";
  } catch { window.name = `locale=${locale};pending`; }
};
const remember = () => {
  const url = new URL(location.href);
  url.pathname = url.pathname.replace(/\/en$/, "").replace(/\/creative$/, "/creative/");
  if (next === "en") url.pathname = url.pathname.replace(/\/?$/, "/en");
  url.searchParams.delete("lang");
  history.replaceState(history.state, "", url);
  rememberLocale(next);
  const y = String(scrollY / innerHeight);
  try { sessionStorage.setItem(KEY, y); } catch {
    const pending = window.name === `locale=${next};pending` ? ";pending" : "";
    window.name = `locale=${next}${pending};y=${y}`;
  }
};
/** The language and the theme for `box`; `business` is the link to the other version beside them. */
export const settings = (box, business) => {
  box.append(makeSwitch(lang, remember), makeTheme(tr, box.matches(".tools")));
  if (lang === "en") business.href = business.getAttribute("href").replace(/^\.\.\/ru\/?/, "../");
  // Business follows the stored choice, so it opens in the language of this page.
  business.addEventListener("click", () => rememberLocale(lang));
};
settings(document.querySelector(".nav div"), document.querySelector(".nav .vs a"));
arrive();
{
  let y = null;
  try { y = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { y = /;y=([\d.]+)/.exec(window.name)?.[1] ?? null; window.name = window.name.replace(/;y=[\d.]+/, ""); }
  const ratio = Number(y);
  if (y?.trim() && Number.isFinite(ratio) && ratio >= 0) {
    history.scrollRestoration = "manual";
    const restore = () => {
      const top = ratio * innerHeight;
      if (top <= document.documentElement.scrollHeight) scrollTo({ top, behavior: "instant" });
      history.scrollRestoration = "auto";
    };
    // en.js can finish after load. Let the modules that depend on it size their scenes first.
    if (document.readyState === "complete") requestAnimationFrame(restore);
    else addEventListener("load", restore, { once: true });
  }
}
