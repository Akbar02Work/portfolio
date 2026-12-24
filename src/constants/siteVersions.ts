import { withBase } from "@/lib/urls";
import { stripLocale } from "@/i18n/locales";
import { PROJECT_DETAIL_PREFIX } from "./routes";

/** Projects with a page of their own in Creative (public/creative/<slug>.html). */
const CREATIVE_PROJECTS = ["voicenotes", "lumingo"];

/** The page of Creative that tells about the same thing as `pathname` in Business: a project, otherwise the first page. */
export const getCreativeUrl = (pathname = "/"): string => {
  const path = stripLocale(pathname);
  const slug = path.startsWith(PROJECT_DETAIL_PREFIX) ? path.slice(PROJECT_DETAIL_PREFIX.length).replace(/\/$/, "") : "";
  return withBase(`creative/${CREATIVE_PROJECTS.includes(slug) ? slug : ""}`);
};

export const getOldUrl = (): string => withBase("old/");
