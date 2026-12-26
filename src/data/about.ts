import type { Locale } from "@/i18n/locales";

export type TimelineEntry = { period: string; role: string; place: string; note?: string; badge?: string };
type AboutContent = { bio: string[]; principles: Array<{ title: string; text: string }>; experience: TimelineEntry[]; education: TimelineEntry[]; meta: string[] };

export const aboutContent: Record<Locale, AboutContent> = {
  en: {
    bio: [
      "I care most about the things people only notice when they break.",
      "I like following a feature all the way from the first API sketch to the moment I try it on my phone. These are the questions I ask along the way.",
    ],
    principles: [
      { title: "Offline", text: "What happens if the connection drops just as I tap Save?" },
      { title: "AI", text: "Can I still get to the original recording if the model fails?" },
      { title: "Release", text: "Have I tried that on a real phone?" },
    ],
    experience: [
      { period: "2026 — now", role: "Android Engineer", place: "Market-R", note: "Native apps for cashbox, retail & transport — payments, auth, offline recovery.", badge: "NDA" },
      { period: "2026 — now", role: "Founder", place: "Lumingo", note: "Adaptive language-learning product across Web and Android." },
    ],
    education: [
      { period: "2025 — now", role: "Master's degree", place: "BSUIR" },
      { period: "2021 — 2025", role: "Bachelor's degree", place: "TUIT → BSUIR" },
    ],
    meta: ["Tashkent", "UTC+5"],
  },
  ru: {
    bio: [
      "Больше всего мне важно то, что пользователь замечает, только когда оно ломается.",
      "Мне нравится вести задачу от первого наброска API до момента, когда я открываю приложение на своём телефоне. По пути я задаю себе три вопроса.",
    ],
    principles: [
      { title: "Офлайн", text: "Что будет, если связь пропадёт в момент сохранения?" },
      { title: "AI", text: "Смогу ли я открыть исходную запись, если модель ошибётся?" },
      { title: "Релиз", text: "Я проверил это на настоящем телефоне?" },
    ],
    experience: [
      { period: "2026 — сейчас", role: "Android-разработчик", place: "Market-R", note: "Нативные приложения для касс, ритейла и транспорта — платежи, авторизация, офлайн-восстановление.", badge: "NDA" },
      { period: "2026 — сейчас", role: "Основатель", place: "Lumingo", note: "Адаптивный продукт для изучения языков — Web и Android." },
    ],
    education: [
      { period: "2025 — сейчас", role: "Магистратура", place: "БГУИР" },
      { period: "2021 — 2025", role: "Бакалавриат", place: "ТАТУ → БГУИР" },
    ],
    meta: ["Ташкент", "UTC+5"],
  },
};
