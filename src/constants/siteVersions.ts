import { withBase } from "@/lib/urls";
import { stripLocale, type Locale } from "@/i18n/locales";
import { PROJECT_DETAIL_PREFIX } from "./routes";

/** Projects with a page of their own in Creative (public/creative/<slug>.html). */
const CREATIVE_PROJECTS = ["voicenotes", "lumingo"];

/**
 * The page of Creative that tells about the same thing as `pathname` in Business: a project, otherwise the first page.
 * English has addresses of its own (`/creative/en`, `/creative/<slug>/en`), served already translated;
 * Russian, and a link without a language, stay on the plain address, which reads the stored choice.
 */
export const getCreativeUrl = (pathname = "/", locale?: Locale): string => {
  const path = stripLocale(pathname);
  const slug = path.startsWith(PROJECT_DETAIL_PREFIX) ? path.slice(PROJECT_DETAIL_PREFIX.length).replace(/\/$/, "") : "";
  const page = CREATIVE_PROJECTS.includes(slug) ? slug : "";
  const english = locale === "en" ? (page ? "/en" : "en") : "";
  return withBase(`creative/${page}${english}`);
};

export const getOldUrl = (): string => withBase("old/");
