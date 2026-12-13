import type { Locale } from "../i18n/locales.ts";
import { comingSoonCards, publicProjectsCatalogByLocale } from "./projectCatalog.ts";

// The portfolio card describes the author's work. Case descriptions and the
// shared Creative catalog keep their existing product copy.
const cardDescriptions: Record<Locale, Partial<Record<string, string>>> = {
  en: {
    voicenotes: "I independently designed and built an Android voice notes app, from the Compose interface to cloud and local AI processing.",
    lumingo: "I'm building Lumingo — a language-learning product for Web and Android with a personal learning path and guidance from Lumi.",
  },
  ru: {
    voicenotes: "Самостоятельно спроектировал и разработал Android-приложение для голосовых заметок: от интерфейса на Compose до облачной и локальной AI-обработки.",
    lumingo: "Создаю Lumingo — продукт для изучения языков на Web и Android с персональным планом обучения и подсказками от Lumi.",
  },
};

const toWebpPath = (imagePath: string): string =>
  imagePath.replace(/\.(?:png|jpe?g)$/i, ".webp");

const cardsFor = (locale: Locale) => publicProjectsCatalogByLocale[locale].map((project) => ({
  id: project.id,
  title: project.title,
  slug: project.slug,
  summary: cardDescriptions[locale][project.slug] ?? project.description,
  year: project.year,
  media: project.media,
  promo: project.promo,
  platforms: (project.platforms ?? []).map(({ id, label, status, mediaType }) => ({ id, label, status, mediaType })),
  platformPreviews: (project.platforms ?? []).flatMap(({ id, label, mediaType, summary }) => {
    const preview = project.gallery.find((screen) => screen.platform === id);
    if (!preview) return [];
    return [{
      id, label, mediaType, summary,
      image: toWebpPath(preview.imageUrl),
      alt: preview.caption || project.media.alt,
    }];
  }),
  image: toWebpPath(project.coverImage),
}));

export type ProjectSummary = ReturnType<typeof cardsFor>[number];

export const projectsSummaryByLocale = { en: cardsFor("en"), ru: cardsFor("ru") };
export const comingSoon = comingSoonCards.map((card) => ({
  ...card,
  descriptions: {
    en: cardDescriptions.en[card.slug] ?? card.title,
    ru: cardDescriptions.ru[card.slug] ?? card.title,
  },
}));
export type ComingSoonCard = (typeof comingSoon)[number];
