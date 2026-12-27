import { contactLinks } from "../data/contacts.ts";
import { localizePath, type Locale } from "../i18n/locales.ts";
import { siteLink } from "./seo.ts";

export type SeoProject = { slug: string; title: string; links: { website?: string; github?: string } };

type Page = {
  path: string; lang: Locale; title: string; description: string;
  project?: SeoProject;
};

/** One author and one identity per app, regardless of language or presentation. */
export function structuredData({ path, lang, title, description, project }: Page, base: string) {
  const url = siteLink(path, base), ru = lang === "ru";
  const creative = path.startsWith("/creative/");
  const home = creative ? (ru ? "/creative/" : "/creative/en") : localizePath("/", lang);
  const author = { "@id": base + "#person" }, site = { "@id": base + "#website" };
  const person = {
    ...author, "@type": "Person", name: "Akbar Azizov", alternateName: "Акбар Азизов",
    url: base,
    description: ru ? "Android-разработчик и основатель Lumingo" : "Android engineer and founder of Lumingo",
    jobTitle: ru ? "Android-разработчик" : "Android engineer",
    sameAs: contactLinks.filter(({ id }) => id !== "telegram").map(({ href }) => href),
  };
  const page = {
    "@id": url + "#page", "@type": project ? "WebPage" : "ProfilePage",
    url, name: title, description, inLanguage: lang, isPartOf: site, author,
  };
  const graph: object[] = [
    { ...site, "@type": "WebSite", name: "Akbar Azizov", url: base, publisher: author },
    person,
  ];
  if (project) {
    const app = { "@id": siteLink("/projects/" + project.slug, base) + "#app" };
    const breadcrumb = { "@id": url + "#breadcrumbs" };
    graph.push(
      { ...page, mainEntity: app, breadcrumb },
      {
        ...app, "@type": "SoftwareApplication", name: project.title, author,
        url: project.links.website ?? siteLink("/projects/" + project.slug, base),
        ...(project.links.github && { sameAs: project.links.github }),
        ...(project.slug === "lumingo" && { applicationCategory: "EducationalApplication", operatingSystem: "Any OS with a web browser" }),
        ...(project.slug === "voicenotes" && { applicationCategory: "UtilitiesApplication", operatingSystem: "Android" }),
      },
      { ...breadcrumb, "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: creative ? "Creative" : "Akbar Azizov", item: siteLink(home, base) },
        { "@type": "ListItem", position: 2, name: project.title, item: url },
      ] },
    );
  } else {
    graph.push({ ...page, mainEntity: author });
  }
  // JSON-LD is embedded in an HTML raw-text element, including during SSR.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}
