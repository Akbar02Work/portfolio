import type { Locale } from "../i18n/locales.ts";
import { comingSoonCards, publicProjectsCatalogByLocale } from "./projectCatalog.ts";

const cardCopy: Record<Locale, Partial<Record<string, { lead: string; summary: string }>>> = {
  en: {
    voicenotes: {
      lead: "I don’t want to lose a thought just because I lost my signal.",
      summary: "I built an Android app that saves the recording first. It can transcribe Russian speech right on the phone or wait for the connection to return.",
    },
    lumingo: {
      lead: "I want to open my study plan and know what to do today.",
      summary: "I’m building Lumingo for the web and Android, with AI helping me write and review code. Lumi helps you fit a language lesson into the time you have today.",
    },
  },
  ru: {
    voicenotes: {
      lead: "Я не хочу терять мысль только потому, что пропала связь.",
      summary: "Поэтому моё приложение сначала сохраняет голосовую заметку. Русскую речь оно может расшифровать прямо на телефоне, а для обработки в облаке дождётся сети.",
    },
    lumingo: {
      lead: "Хочу открыть план занятий и сразу понять, что учить сегодня.",
      summary: "Я делаю веб-версию и приложение для Android. Пишу и проверяю код вместе с AI. А Lumi помогает подобрать занятие по языку на то время, которое у вас есть сегодня.",
    },
  },
};

const leadsFor = (slug: string) => ({ en: cardCopy.en[slug]?.lead, ru: cardCopy.ru[slug]?.lead });

const cardsFor = (locale: Locale) => publicProjectsCatalogByLocale[locale].map((p) => ({
  id: p.id, title: p.title, slug: p.slug, leads: leadsFor(p.slug),
  summary: cardCopy[locale][p.slug]?.summary ?? p.description,
  year: p.year, media: p.media, promo: p.promo, image: p.coverImage,
  platforms: (p.platforms ?? []).map(({ id, label, status, mediaType }) => ({ id, label, status, mediaType })),
  platformPreviews: (p.platforms ?? []).flatMap(({ id, label, mediaType, summary }) => {
    const preview = p.gallery.find((s) => s.platform === id);
    return preview ? [{ id, label, mediaType, summary, image: preview.imageUrl, alt: preview.caption || p.media.alt }] : [];
  }),
}));

export type ProjectSummary = ReturnType<typeof cardsFor>[number];
export const projectsSummaryByLocale = { en: cardsFor("en"), ru: cardsFor("ru") };
export const comingSoon = comingSoonCards.map((card) => ({
  ...card,
  leads: leadsFor(card.slug),
  descriptions: { en: cardCopy.en[card.slug]?.summary ?? card.title, ru: cardCopy.ru[card.slug]?.summary ?? card.title },
}));
export type ComingSoonCard = (typeof comingSoon)[number];
