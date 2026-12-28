// The phone menu: the same button and the same contents as in Business (src/components/layout/navbar/MobileMenu.tsx), drawn as coloured stripes like the contacts.
import { $, $$, calm, quietFocus, syncOverlay } from "./core.js";
import { settings, tr } from "./lang.js";

const open = $(".nav .burger"), nav = $(".nav"), narrow = matchMedia("(max-width:900px)");
const here = location.pathname.replace(/(\/en|\.html)$/, "").split("/").pop(), about = $('.nav a[href$="#about"]').getAttribute("href");
const PROJECTS = [["voicenotes", "AI Voice Notes", ""], ["lumingo", "Lumingo", '<img src="img/lumi-wink.webp" alt="" loading="lazy">']];

const menu = document.createElement("dialog");
menu.className = "menu"; menu.id = "menu"; menu.setAttribute("aria-label", tr("Меню"));
menu.innerHTML = `<header class="bar-w">${$(".aka", nav).outerHTML}<div>${$(".vs", nav).outerHTML}<button class="burger" type="button" aria-label="${tr("Закрыть меню")}">${$("svg", open).outerHTML}</button></div></header>
  <ul>
    <li class="m-work"><button type="button" aria-expanded="false"><b>${tr("Проекты")}</b><i class="plus"></i></button></li>
    ${PROJECTS.map(([page, name, art]) => `<li class="sub m-${page}" inert><a href="${page}${location.pathname.endsWith("/en") ? "/en" : ""}"${page === here ? ' aria-current="page"' : ""}><b>${name}</b>${art}</a></li>`).join("")}
    <li class="m-about"><a href="${about}"><b>${tr("Обо мне")}</b><picture><source type="image/avif" srcset="img/portrait-780.avif"><img src="img/portrait-586.webp" alt="" loading="lazy"></picture></a></li>
    <li class="m-contact"><button type="button" aria-haspopup="dialog"><b>${tr("Контакты")}</b></button></li>
  </ul>
  <div class="tools"></div>`;
// Reuse the selected cover, even on high-density phones.
const portrait = $(".man img");
if (portrait?.currentSrc) $(".m-about img", menu).src = portrait.currentSrc;
document.body.append(menu);
settings($(".tools", menu), $(".vs a", menu));

const work = $(".m-work button", menu), subs = $$(".sub", menu);
const unfold = (on) => { work.setAttribute("aria-expanded", String(on)); menu.classList.toggle("unfolded", on); for (const li of subs) li.inert = !on; };
work.onclick = () => unfold(work.getAttribute("aria-expanded") !== "true");

/* It grows out of its button and goes back into it. */
let grow = null, pending = null, closing = false;
const contacts = $("dialog.ct");
const restoreFocus = () => (narrow.matches ? open : $(".aka", nav)).focus({ preventScroll: true });
const finish = () => {
  if (!menu.open && open.getAttribute("aria-expanded") !== "true") return;
  const action = pending;
  pending = null; closing = false;
  if (grow) {
    grow.onfinish = grow.oncancel = null;
    grow.cancel(); grow = null;
  }
  menu.classList.remove("shown");
  if (menu.open) menu.close();
  open.setAttribute("aria-expanded", "false");
  syncOverlay();
  if (!contacts.open) restoreFocus();
  action?.();
};
const shut = (action = null) => {
  if (!menu.open) return;
  pending = action; // An explicit Escape withdraws a choice. A resize only finishes it.
  if (closing) return;
  if (calm || !grow) return finish();
  closing = true;
  menu.classList.remove("shown");
  grow.onfinish = grow.oncancel = finish;
  grow.updatePlaybackRate(-1.6); grow.play();
};
const grown = () => { menu.style.clipPath = ""; };
/* A press while it is still closing: it turns round, or the press would be lost. */
const reopen = () => {
  pending = null; closing = false;
  menu.classList.add("shown");
  grow.onfinish = grown; grow.oncancel = null;
  grow.updatePlaybackRate(1); grow.play();
};
open.onclick = () => {
  if (menu.open || contacts.open) return;
  unfold(false);
  menu.showModal(); quietFocus(menu);
  open.setAttribute("aria-expanded", "true");
  syncOverlay();
  void menu.offsetWidth; // the lines of the button turn into a cross from here
  menu.classList.add("shown");
  if (calm) return;
  const r = open.getBoundingClientRect(), at = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
  grow = menu.animate({ clipPath: [`circle(0px at ${at})`, `circle(${Math.hypot(innerWidth, innerHeight + 160)}px at ${at})`] }, { duration: 520, easing: "cubic-bezier(.6,0,.2,1)", fill: "both" });
  grow.onfinish = grown;
  $$("li:not(.sub) b", menu).forEach((b, i) => b.animate({ transform: ["translateY(130%) rotate(9deg)", "translateY(-7%) rotate(-2deg)", "none"] }, { duration: 560, delay: 150 + i * 60, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" }));
};
menu.addEventListener("close", () => { if (!menu.open) finish(); });
$(".burger", menu).onclick = () => (closing ? reopen() : shut());
menu.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
narrow.addEventListener("change", finish);
addEventListener("pageshow", (e) => { if (e.persisted) { pending = null; finish(); } });

/* The links of this very page: the menu steps aside and the page does the rest. */
const plain = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
const current = $('[aria-current="page"]', menu);
if (current) current.onclick = (e) => { if (plain(e)) { e.preventDefault(); shut(() => scrollTo({ top: 0, behavior: "instant" })); } };
if (about.startsWith("#")) $(".m-about a", menu).onclick = (e) => { if (plain(e)) { e.preventDefault(); shut(() => $(`.nav a[href="${about}"]`).click()); } };

/* The contacts rise over the menu and push it up like a page; under them it closes. */
$(".m-contact button", menu).onclick = () => {
  if (contacts.open || closing) return;
  $(".nav [data-contact]").click();
  if (!contacts.open) return;
  const timer = setTimeout(finish, calm ? 0 : 560);
  contacts.addEventListener("close", () => {
    clearTimeout(timer);
    if (contacts.open) return;
    finish();
    restoreFocus();
  }, { once: true });
};
nav.dataset.menu = "";
$(".quick", nav).remove();
