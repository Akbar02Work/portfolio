import type { Locale } from "@/i18n/locales";
import {
  projectsCatalogByLocale,
  type ProjectFeatureCopy,
  type ProjectMediaType,
  type ProjectPlatform,
  type ProjectPlatformId,
  type ProjectPromo,
} from "./projectCatalog";

export interface ProjectScreen {
  id: string; title: string; image: string; darkImage?: string; platform: ProjectPlatformId; mediaType: ProjectMediaType;
}
export interface ProjectPlatformView extends ProjectPlatform {
  summary: string; overview: string; technologies: string[]; challenge: string; features: ProjectFeatureCopy[]; engineeringNote: string;
}
export interface Project {
  published: boolean; id: number; title: string; slug: string; activePlatform?: ProjectPlatformId;
  summary: string; year: number; media: { type: ProjectMediaType; alt: string };
  promo?: ProjectPromo; socialImage?: string; platforms: ProjectPlatformView[];
  overview: string; image: string; technologies: string[]; stackRoles?: Record<string, string>;
  challenge: string; features: ProjectFeatureCopy[]; screens: ProjectScreen[];
  links: { github?: string; website?: string; googlePlay?: string | null }; engineeringNote: string;
}

const toProject = (p: (typeof projectsCatalogByLocale.en)[number]): Project => ({
  published: p.published, id: p.id, title: p.title, slug: p.slug, summary: p.description,
  year: p.year, media: p.media, promo: p.promo, socialImage: p.socialImage,
  platforms: (p.platforms ?? []).map(({ stack, keyFeatures, ...rest }) => ({ ...rest, technologies: stack, features: keyFeatures })),
  overview: p.overview, image: p.coverImage ?? p.gallery[0]?.imageUrl ?? "",
  technologies: p.stackAndArchitecture.stack, stackRoles: p.stackRoles,
  challenge: p.challenge, features: p.keyFeatures,
  screens: p.gallery.map((s, i) => ({
    id: `${p.slug}-${i + 1}`, title: s.caption, image: s.imageUrl, darkImage: s.darkImageUrl,
    platform: s.platform ?? "android", mediaType: s.mediaType ?? p.media.type,
  })),
  links: { ...p.links }, engineeringNote: p.engineeringNote,
});

export const allProjectsByLocale: Record<Locale, Project[]> = {
  en: projectsCatalogByLocale.en.map(toProject),
  ru: projectsCatalogByLocale.ru.map(toProject),
};
export const projectsByLocale: Record<Locale, Project[]> = {
  en: allProjectsByLocale.en.filter((p) => p.published),
  ru: allProjectsByLocale.ru.filter((p) => p.published),
};

export const resolveProjectPlatform = (project: Project, platformId: ProjectPlatformId | string | null | undefined): Project => {
  if (!project.platforms.length) return project;
  const platform = project.platforms.find((c) => c.id === platformId) ?? project.platforms[0];
  if (!platform) return project;
  const screen = project.screens.find((s) => s.platform === platform.id);
  return {
    ...project,
    activePlatform: platform.id,
    summary: platform.summary,
    media: { ...project.media, type: platform.mediaType, alt: screen?.title || project.media.alt },
    overview: platform.overview,
    image: screen?.image ?? project.image,
    technologies: platform.technologies,
    challenge: platform.challenge,
    features: platform.features,
    engineeringNote: platform.engineeringNote,
  };
};

export const getLocalizedProject = (project: Project, locale: Locale): Project => {
  const translated = allProjectsByLocale[locale].find(({ slug }) => slug === project.slug);
  return translated ? (project.activePlatform ? resolveProjectPlatform(translated, project.activePlatform) : translated) : project;
};
