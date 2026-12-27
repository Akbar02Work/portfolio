import { LOCALES, OG_LOCALE, localizePath, type Locale } from "../i18n/locales.ts";
import { withoutLeadingSlashes } from "./urls.ts";

export type HeadTag = ["meta" | "link", Record<string, string>];
export type PageMetadata = {
  path: string; title: string; description: string; image: string;
  lang: Locale; siteName?: string; noIndex?: boolean;
};

export const alternatesFor = (path: string) => [
  ...LOCALES.map((locale) => ({ hrefLang: locale, path: localizePath(path, locale) })),
  { hrefLang: "x-default", path: localizePath(path, "en") },
];

export const siteLink = (path: string, base: string) => new URL("./" + withoutLeadingSlashes(path), base).href;

/** Shared by the static response and subsequent client-side navigation. */
export function pageTags({ path, title, description, image, lang, siteName, noIndex }: PageMetadata, base: string): HeadTag[] {
  const url = siteLink(path, base), picture = siteLink(image, base);
  const tags: HeadTag[] = [
    ["meta", { name: "title", content: title }],
    ["meta", { name: "description", content: description }],
    ["meta", { name: "robots", content: noIndex ? "noindex, nofollow" : "index, follow" }],
    ["link", { rel: "canonical", href: url }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:locale", content: OG_LOCALE[lang] }],
    ["meta", { property: "og:site_name", content: siteName ?? "Akbar Azizov Portfolio" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ];
  for (const [key, content] of Object.entries({ title, description, url, image: picture })) {
    tags.push(["meta", { property: `og:${key}`, content }], ["meta", { name: `twitter:${key}`, content }]);
  }
  if (!noIndex) tags.push(["link", { rel: "describedby", href: new URL(base).pathname + "llms.txt" }]);
  if (!noIndex) for (const alt of alternatesFor(path)) {
    tags.push(["link", { rel: "alternate", hreflang: alt.hrefLang, href: siteLink(alt.path, base) }]);
  }
  return tags;
}
