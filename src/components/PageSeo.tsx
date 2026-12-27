import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_URL } from "@/data/siteMetadata";
import { useI18n } from "@/i18n/useI18n";
import { LOCALES, OG_IMAGE, OG_LOCALE, localizePath } from "@/i18n/locales";
import { trimSlash, withBase } from "@/lib/urls";

const absoluteUrl = (path: string) => new URL(withBase(path), SITE_URL).href;
type HeadTag = ["meta" | "link", Record<string, string>];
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

export const PageSeo = ({ title, description, image, noIndex = false }: { title?: string; description?: string; image?: string; noIndex?: boolean }) => {
  const { pathname } = useLocation();
  const { locale, t } = useI18n();
  const cleanPath = trimSlash(pathname);
  const pageTitle = title ?? t.seo.homeTitle, pageDescription = description ?? t.seo.homeDescription;
  const canonicalUrl = absoluteUrl(cleanPath), imageUrl = absoluteUrl(image ?? OG_IMAGE[locale]);
  const ogLocale = OG_LOCALE[locale], siteName = t.seo.siteName;

  useEffect(() => {
    document.title = pageTitle;
    document.documentElement.lang = locale;
    syncHeadTags([
      ["meta", { name: "title", content: pageTitle }], ["meta", { name: "description", content: pageDescription }],
      ["meta", { name: "robots", content: noIndex ? "noindex, nofollow" : "index, follow" }],
      ["link", { rel: "canonical", href: canonicalUrl }],
      ...(noIndex ? [] : [
        ...LOCALES.map((alt): HeadTag => ["link", { rel: "alternate", hreflang: alt, href: absoluteUrl(localizePath(cleanPath, alt)) }]),
        ["link", { rel: "alternate", hreflang: "x-default", href: absoluteUrl(localizePath(cleanPath, "en")) }] as HeadTag,
      ]),
      ["meta", { property: "og:type", content: "website" }], ["meta", { property: "og:url", content: canonicalUrl }],
      ["meta", { property: "og:title", content: pageTitle }], ["meta", { property: "og:description", content: pageDescription }],
      ["meta", { property: "og:image", content: imageUrl }], ["meta", { property: "og:locale", content: ogLocale }], ["meta", { property: "og:site_name", content: siteName }],
      ["meta", { name: "twitter:card", content: "summary_large_image" }], ["meta", { name: "twitter:url", content: canonicalUrl }],
      ["meta", { name: "twitter:title", content: pageTitle }], ["meta", { name: "twitter:description", content: pageDescription }], ["meta", { name: "twitter:image", content: imageUrl }],
    ]);
  }, [canonicalUrl, cleanPath, imageUrl, locale, noIndex, ogLocale, pageDescription, pageTitle, siteName]);

  return null;
};
