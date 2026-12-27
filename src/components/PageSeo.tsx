import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_URL } from "@/data/siteMetadata";
import { useI18n } from "@/i18n/useI18n";
import { OG_IMAGE } from "@/i18n/locales";
import { trimSlash } from "@/lib/urls";
import { structuredData, type SeoProject } from "@/lib/structuredData";
import { pageTags, type HeadTag } from "@/lib/seo";

const base = new URL(import.meta.env.BASE_URL, SITE_URL).href;
const SEO_ATTR = "data-seo";
const keyOf = (name: string, get: (k: string) => string | undefined | null) =>
  name === "meta" ? `meta:${get("name") ?? get("property")}` : `link:${get("rel")}:${get("hreflang") ?? ""}`;

// eslint-disable-next-line react-refresh/only-export-components
export const syncHeadTags = (tags: HeadTag[]) => {
  const existing = new Map<string, Element>();
  for (const el of document.head.querySelectorAll(`[${SEO_ATTR}]`)) {
    const key = keyOf(el.localName, (k) => el.getAttribute(k));
    if (existing.has(key)) el.remove();
    else existing.set(key, el);
  }
  for (const [tag, attrs] of tags) {
    const key = keyOf(tag, (k) => attrs[k]);
    let el = existing.get(key);
    existing.delete(key);
    if (!el) { el = document.createElement(tag); el.setAttribute(SEO_ATTR, "true"); document.head.appendChild(el); }
    for (const [k, v] of Object.entries(attrs)) if (el.getAttribute(k) !== v) el.setAttribute(k, v);
  }
  existing.forEach((stale) => stale.remove());
};

export const PageSeo = ({ title, description, image, project, noIndex = false }: {
  title?: string; description?: string; image?: string; project?: SeoProject; noIndex?: boolean;
}) => {
  const { pathname } = useLocation();
  const { locale, t } = useI18n();
  const pageTitle = title ?? t.seo.homeTitle;
  const summary = description ?? t.seo.homeDescription;
  const path = trimSlash(pathname);
  useEffect(() => {
    document.title = pageTitle;
    document.documentElement.lang = locale;
    syncHeadTags(pageTags({
      path, lang: locale, title: pageTitle, siteName: t.seo.siteName,
      description: summary, image: image ?? OG_IMAGE[locale], noIndex,
    }, base));
  }, [summary, image, locale, noIndex, path, t, pageTitle]);
  if (noIndex) return null;
  const json = structuredData({ path, lang: locale, title: pageTitle, description: summary, project }, base);
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
};
