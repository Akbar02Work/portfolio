import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_URL } from "@/data/siteMetadata";
import { useI18n } from "@/i18n/useI18n";
import { HTML_LANG, LOCALES, OG_IMAGE, OG_LOCALE, localizePath } from "@/i18n/locales";
import { withBase } from "@/lib/urls";

type PageSeoProps = {
  title?: string;
  description?: string;
  image?: string;
  noIndex?: boolean;
};

const absoluteUrl = (path: string) => new URL(withBase(path), SITE_URL).href;

type HeadTag = ["meta" | "link", Record<string, string>];

/** Marks the head tags this component owns; scripts/prerender.ts writes the same marker. */
const SEO_ATTRIBUTE = "data-seo";

const tagKey = ([name, attributes]: HeadTag) =>
  name === "meta"
    ? `meta:${attributes.name ?? attributes.property}`
    : `link:${attributes.rel}:${attributes.hreflang ?? ""}`;

const elementKey = (element: Element): string =>
  element.tagName === "META"
    ? `meta:${element.getAttribute("name") ?? element.getAttribute("property")}`
    : `link:${element.getAttribute("rel")}:${element.getAttribute("hreflang") ?? ""}`;

/** Updates the prerendered tags in place, adds missing ones and removes stale ones. */
const syncHeadTags = (tags: HeadTag[]) => {
  const existing = new Map(
    Array.from(document.head.querySelectorAll(`[${SEO_ATTRIBUTE}]`), (element) => [elementKey(element), element])
  );
  for (const tag of tags) {
    const key = tagKey(tag);
    let element = existing.get(key);
    existing.delete(key);
    if (!element) {
      element = document.createElement(tag[0]);
      element.setAttribute(SEO_ATTRIBUTE, "true");
      document.head.appendChild(element);
    }
    for (const [name, value] of Object.entries(tag[1])) {
      if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
  }
  for (const stale of existing.values()) stale.remove();
};

export const PageSeo = ({ title, description, image, noIndex = false }: PageSeoProps) => {
  const { pathname } = useLocation();
  const { locale, t } = useI18n();
  const pageTitle = title ?? t.seo.homeTitle;
  const pageDescription = description ?? t.seo.homeDescription;
  const canonicalUrl = absoluteUrl(pathname);
  const imageUrl = absoluteUrl(image ?? OG_IMAGE[locale]);

  const lang = HTML_LANG[locale];
  const tags: HeadTag[] = [
    ["meta", { name: "title", content: pageTitle }],
    ["meta", { name: "description", content: pageDescription }],
    ["meta", { name: "robots", content: noIndex ? "noindex, nofollow" : "index, follow" }],
    ["link", { rel: "canonical", href: canonicalUrl }],
    ...(noIndex
      ? []
      : [
          ...LOCALES.map((alternate): HeadTag => [
            "link",
            { rel: "alternate", hreflang: HTML_LANG[alternate], href: absoluteUrl(localizePath(pathname, alternate)) },
          ]),
          ["link", { rel: "alternate", hreflang: "x-default", href: absoluteUrl(localizePath(pathname, "en")) }] as HeadTag,
        ]),
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:url", content: canonicalUrl }],
    ["meta", { property: "og:title", content: pageTitle }],
    ["meta", { property: "og:description", content: pageDescription }],
    ["meta", { property: "og:image", content: imageUrl }],
    ["meta", { property: "og:locale", content: OG_LOCALE[locale] }],
    ["meta", { property: "og:site_name", content: t.seo.siteName }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    ["meta", { name: "twitter:url", content: canonicalUrl }],
    ["meta", { name: "twitter:title", content: pageTitle }],
    ["meta", { name: "twitter:description", content: pageDescription }],
    ["meta", { name: "twitter:image", content: imageUrl }],
  ];
  const signature = JSON.stringify(tags);

  useEffect(() => {
    document.title = pageTitle;
    document.documentElement.lang = lang;
    syncHeadTags(JSON.parse(signature) as HeadTag[]);
  }, [lang, pageTitle, signature]);

  return null;
};
