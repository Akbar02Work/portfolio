import type { Locale } from "@/i18n/locales";
import { projectsCatalogByLocale, type PlatformStack, type ProjectFeatureCopy, type ProjectPromo, type ScreenDevice } from "./projectCatalog";

export interface ProjectScreen {
  id: string; title: string; image: string; darkImage?: string; device?: ScreenDevice;
}
export interface Project {
  title: string; slug: string; summary: string; icon?: string; media: { alt: string };
  promo?: ProjectPromo; socialImage?: string;
  overview: string; image: string; technologies: string[]; platforms: PlatformStack[];
  challenge: string; features: ProjectFeatureCopy[]; screens: ProjectScreen[];
  links: { website?: string; github?: string; googlePlay?: string | null }; engineeringNote: string;
}

const toProject = (p: (typeof projectsCatalogByLocale.en)[number]): Project => ({
  title: p.title, slug: p.slug, summary: p.description,
  icon: p.icon, media: p.media, promo: p.promo, socialImage: p.socialImage,
  overview: p.overview, image: p.coverImage,
  technologies: "stack" in p.stackAndArchitecture ? p.stackAndArchitecture.stack : [],
  platforms: "platforms" in p.stackAndArchitecture ? p.stackAndArchitecture.platforms : [],
  challenge: p.challenge, features: p.keyFeatures,
  screens: p.gallery.map((s, i) => ({
    id: `${p.slug}-${i + 1}`, title: s.caption, image: s.imageUrl, darkImage: s.darkImageUrl, device: s.device,
  })),
  links: { ...p.links }, engineeringNote: p.engineeringNote,
});

export const projectsByLocale: Record<Locale, Project[]> = {
  en: projectsCatalogByLocale.en.map(toProject),
  ru: projectsCatalogByLocale.ru.map(toProject),
};
export const getLocalizedProject = (project: Project, locale: Locale): Project =>
  projectsByLocale[locale].find(({ slug }) => slug === project.slug) ?? project;
