/* eslint-disable react-refresh/only-export-components */
import { PROJECT_DETAIL_PREFIX } from "@/constants/routes";
import { stripLocale } from "@/i18n/locales";

/** The logo leads home, so the menu has no link for it. */
export const navLinks = ["projects", "about"] as const;
export type NavLinkId = "home" | (typeof navLinks)[number];
export const navSectionIds: NavLinkId[] = ["home", ...navLinks];
export const getDetailActiveSection = (pathname: string): NavLinkId | "" =>
  stripLocale(pathname).startsWith(PROJECT_DETAIL_PREFIX) ? "projects" : "";

export const NAV_FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";
export const SWITCH_FRAME = "inline-flex items-center gap-0.5 rounded-lg border border-gray-200/90 dark:border-gray-800/90 bg-gray-50/80 dark:bg-slate-900/60 p-0.5 font-mono text-[0.65rem] uppercase select-none";
export const GLASS_MENU =
  "rounded-2xl border border-gray-200/80 dark:border-gray-800/80 bg-white/80 dark:bg-black/80 shadow-2xl shadow-black/10 dark:shadow-black/40 transition-[opacity,transform] duration-200 ease-out overflow-hidden before:content-[''] before:absolute before:left-0 before:h-6 before:w-full before:bg-white/80 dark:before:bg-black/80";

export const LogoMark = () => (
  <span className="self-center font-mono font-bold tracking-wider whitespace-nowrap uppercase text-gray-900 dark:text-white text-[length:clamp(13px,calc(9vw-15.6px),1.125rem)]">
    &lt;Aka<span className="logo-cursor">_</span>/Portfolio/&gt;
  </span>
);
