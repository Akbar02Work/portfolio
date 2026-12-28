import type { Locale } from "@/i18n/locales";

export type ArchitectureNode = { step: string; title: string; detail: string };
type ArchitectureDiagram = { label: string; before: ArchitectureNode[]; branches: ArchitectureNode[]; branchJoiner: string; after: ArchitectureNode[] };

export const architectureBySlug: Record<string, Record<Locale, ArchitectureDiagram>> = {
  voicenotes: {
    en: {
      label: "AI Voice Notes processing architecture",
      before: [
        { step: "01 · Capture", title: "Recording", detail: "AAC in app-private storage" },
        { step: "02 · Route", title: "Processing router", detail: "Follows the mode the user chose" },
      ],
      branches: [
        { step: "Cloud", title: "Cloud AI Premium", detail: "Google Play subscription, sent only with consent" },
        { step: "On-device", title: "sherpa-onnx · llama.cpp", detail: "Russian and English speech, summaries, checksum-verified models" },
      ],
      branchJoiner: "or",
      after: [
        { step: "03 · Structure", title: "Structured note", detail: "Title, summary, full transcript" },
        { step: "04 · Store", title: "Room library", detail: "Searchable, pinned, original audio" },
      ],
    },
    ru: {
      label: "Архитектура обработки AI Voice Notes",
      before: [
        { step: "01 · Запись", title: "Запись", detail: "AAC в приватной папке приложения" },
        { step: "02 · Маршрут", title: "Роутер обработки", detail: "Режим выбирает пользователь" },
      ],
      branches: [
        { step: "Облако", title: "Cloud AI Premium", detail: "Подписка Google Play, отправка только с согласия" },
        { step: "На устройстве", title: "sherpa-onnx · llama.cpp", detail: "Русская и английская речь, краткое содержание, модели с проверкой контрольной суммы" },
      ],
      branchJoiner: "или",
      after: [
        { step: "03 · Структура", title: "Заметка", detail: "Заголовок, краткое содержание, полная расшифровка" },
        { step: "04 · Хранение", title: "Библиотека Room", detail: "Поиск, закрепление, исходное аудио" },
      ],
    },
  },
  lumingo: {
    en: {
      label: "Lumingo request architecture",
      before: [
        { step: "01 · Screens", title: "Web and Android", detail: "Next.js and Compose, one Clerk account" },
        { step: "02 · Server", title: "Request check", detail: "Account, rate limit, a model for the task" },
      ],
      branches: [
        { step: "Main", title: "Model for the task", detail: "The test, the plan and the chat use different ones" },
        { step: "Backup", title: "Second model", detail: "Takes over when the main one doesn’t answer" },
      ],
      branchJoiner: "or",
      after: [
        { step: "03 · Check", title: "Answer by schema", detail: "Tests and plans are validated before saving" },
        { step: "04 · Store", title: "Convex", detail: "Goals, lessons and chats for every device" },
      ],
    },
    ru: {
      label: "Архитектура запросов Lumingo",
      before: [
        { step: "01 · Экраны", title: "Веб и Android", detail: "Next.js и Compose, один аккаунт Clerk" },
        { step: "02 · Сервер", title: "Проверка запроса", detail: "Аккаунт, лимит, модель под задачу" },
      ],
      branches: [
        { step: "Основная", title: "Модель под задачу", detail: "Для теста, плана и чата они разные" },
        { step: "Запасная", title: "Вторая модель", detail: "Отвечает, если основная не справилась" },
      ],
      branchJoiner: "или",
      after: [
        { step: "03 · Проверка", title: "Ответ по схеме", detail: "Тесты и планы сверяются до сохранения" },
        { step: "04 · Хранение", title: "Convex", detail: "Цели, уроки и чаты для всех устройств" },
      ],
    },
  },
};
