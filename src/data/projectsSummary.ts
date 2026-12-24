import type { Locale } from "../i18n/locales.ts";
import { projectsCatalogByLocale } from "./projectCatalog.ts";

const cardCopy: Record<Locale, Partial<Record<string, { lead: string; summary: string }>>> = {
  en: {
    voicenotes: {
      lead: "I don’t want to lose a thought just because I lost my signal.",
      summary: "I built an Android app that saves the recording first. Then it turns Russian or English speech into text right on the phone, or in the cloud with a subscription.",
    },
    lumingo: {
      lead: "I want to open my study plan and know what to do today.",
      summary: "I’m building Lumingo for the web and Android, with AI helping me write and review code. Lumi helps you fit a language lesson into the time you have today.",
    },
  },
  ru: {
    voicenotes: {
      lead: "Я не хочу терять мысль только потому, что пропала связь.",
      summary: "Поэтому моё приложение сначала сохраняет голосовую заметку. Потом расшифровывает её прямо на телефоне, на русском или английском, либо в облаке по подписке.",
    },
    lumingo: {
      lead: "Хочу открыть план занятий и сразу понять, что учить сегодня.",
      summary: "Я делаю веб-версию и приложение для Android. Пишу и проверяю код вместе с AI. А Люми помогает подобрать занятие по языку на то время, которое у вас есть сегодня.",
    },
  },
};

const leadsFor = (slug: string) => ({ en: cardCopy.en[slug]?.lead, ru: cardCopy.ru[slug]?.lead });

const cardsFor = (locale: Locale) => projectsCatalogByLocale[locale].map((p) => ({
  title: p.title, slug: p.slug, leads: leadsFor(p.slug),
  summary: cardCopy[locale][p.slug]?.summary ?? p.description,
  year: p.year, media: p.media, cover: p.cover, promo: p.promo, image: p.coverImage,
}));

export type ProjectSummary = ReturnType<typeof cardsFor>[number];
export const projectsSummaryByLocale = { en: cardsFor("en"), ru: cardsFor("ru") };
