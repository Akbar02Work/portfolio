import type { Locale } from "../i18n/locales.ts";
import { projectTranslationsRu } from "./i18n/projects.ru.ts";

export interface ProjectPromo { alt: string; captions: string; light: { video: string; poster: string }; dark: { video: string; poster: string } }
export interface ProjectFeatureCopy { title: string; description?: string }
export type ScreenDevice = "desktop" | "phone";
export interface PlatformStack { platform: string; status: "beta" | "preparing" | "soon"; stack: string[] }
interface ProjectData {
  slug: string;
  title: string;
  description: string;
  year: number;
  icon?: string;
  media: { alt: string };
  /** Wide 1280×800 picture for the card on the home page. */
  cover?: string;
  promo?: ProjectPromo;
  socialImage?: string;
  links: { website?: string; github?: string; googlePlay?: string | null };
  /** Screens of several devices get a switch above the gallery. */
  gallery: Array<{ imageUrl: string; darkImageUrl?: string; caption: string; device?: ScreenDevice }>;
  overview: string;
  challenge: string;
  /** One list for a single app, or a separate one for every platform. */
  stackAndArchitecture: { stack: string[] } | { platforms: PlatformStack[] };
  keyFeatures: ProjectFeatureCopy[];
  engineeringNote: string;
}
export type ProjectTranslation = Partial<
  Pick<ProjectData, "description" | "socialImage" | "overview" | "challenge" | "keyFeatures" | "engineeringNote">
> & {
  mediaAlt?: string;
  website?: string;
  promoAlt?: string;
  galleryCaptions?: string[];
};
type CatalogProject = ProjectData & { coverImage: string };

const vnCaptions = [
  "Browse notes by date and read the highlights without opening each recording.",
  "Record a thought and follow the live waveform and timer.",
  "Track transcription progress from the notes list.",
  "Read the transcript while the app prepares a summary.",
  "Jump to any point in the audio and check the summary against the transcript.",
  "Choose between on-device and cloud processing during setup.",
  "Check which offline speech model is installed and ready to use.",
  "Customize the theme, language, accent color and note previews.",
];

const voiceNotesGallery = (captions: string[], locale: Locale) => {
  const directory = locale === "ru" ? "/projects/voicenotes/ru" : "/projects/voicenotes";
  return captions.map((caption, i) => ({
    imageUrl: `${directory}/screen-0${i + 1}-light.webp?v=10b`,
    darkImageUrl: `${directory}/screen-0${i + 1}-dark.webp?v=10b`,
    caption,
  }));
};

const lumingoCaptions = [
  "A test that finds your level — Tasks get harder or easier depending on your answers.",
  "Your level, explained — Lumi shows why with examples from your answers and suggests where to start.",
  "A pace that fits your week — Pick the days and how many minutes you have.",
  "A plan for every day — Weeks are made of short tasks, and today’s one is always in sight.",
  "Chat with Lumi — Ask how to say it, then try it yourself.",
  "A profile that shows progress — Days in a row, hours of study and goals in one place.",
];

/** The same six screens on a computer and on a phone, shared with the Lumingo page of Creative. */
const lumingoGallery = (captions: string[], locale: Locale) => (["desktop", "phone"] as const).flatMap((device) => (
  captions.map((caption, i) => ({
    imageUrl: `/creative/img/lumingo-${i + 1}${device === "phone" ? "-m" : ""}${locale === "en" ? "-en" : ""}.webp`,
    caption,
    device,
  }))
));

const galleryBySlug: Record<string, (captions: string[], locale: Locale) => ProjectData["gallery"]> = {
  voicenotes: voiceNotesGallery,
  lumingo: lumingoGallery,
};

const projectDefinitions: ProjectData[] = [
  {
    slug: "voicenotes",
    title: "AI Voice Notes",
    description: "Native Android voice notes that turn short recordings into searchable notes — cloud AI when useful, private on-device transcription when it matters.",
    year: 2026,
    // TODO(Akbar): add measured numbers when ready (3 items: ~X s for 30 s offline speech,
    // X MB offline Russian ASR model, X MB release APK). Mirror Russian labels in projects.ru.ts.
    icon: "/projects/voicenotes/icon.svg",
    media: { alt: "AI Voice Notes notes list with generated titles, summaries, and one-tap recording" },
    promo: {
      alt: "AI cleans it up — a spoken grocery list above a tangled voice waveform",
      captions: "/projects/voicenotes/promo-v3-en.vtt?v=10b",
      light: { video: "/projects/voicenotes/promo-v3-light-9x19.mp4?v=10b", poster: "/projects/voicenotes/promo-v3-light-9x19-poster.webp?v=10b-2" },
      dark: { video: "/projects/voicenotes/promo-v3-dark-9x19.mp4?v=10b", poster: "/projects/voicenotes/promo-v3-dark-9x19-poster.webp?v=10b-2" },
    },
    socialImage: "/og-voicenotes.png",
    links: { github: "https://github.com/Akbar02Work/AI-Voice-Notes", googlePlay: null },
    gallery: voiceNotesGallery(vnCaptions, "en"),
    overview: "AI Voice Notes turns a short recording into a durable note: playable audio, transcription, generated title, and summary, all kept in a searchable Room-backed library. On-device processing transcribes Russian and English and writes the summary on the phone once the models are installed. Cloud processing comes with a Google Play subscription and starts only with the user’s consent.",
    challenge: "The product challenge was not simply calling an AI API. It was designing one reliable flow across recording, processing, failure, retry, offline inference and a paid cloud option, without making privacy or network availability an afterthought.",
    stackAndArchitecture: { stack: ["Kotlin", "Jetpack Compose", "sherpa-onnx", "llama.cpp", "Room", "WorkManager", "Google Play Billing", "Hilt"] },
    keyFeatures: [
      { title: "A recording is never lost", description: "Audio is saved before processing starts, even when no model is installed yet. If the network drops or a model fails, the recording stays in the list with a one-tap retry." },
      { title: "Russian and English without a network", description: "Each language has a fast Zipformer model and a recommended one: GigaAM-v3 for Russian, Parakeet for English. A Qwen2.5 model writes the title and the summary on the phone." },
      { title: "Model downloads that cannot break the app", description: "Downloads resume with HTTP Range requests, every file is checked against its SHA-256, and a new model replaces the old one only after it fully verifies." },
      { title: "Cloud AI by subscription", description: "Cloud AI Premium is billed through Google Play: 400 minutes a month, notes up to 30 minutes. Audio is sent only after explicit consent, and minutes come back if processing fails." },
      { title: "A library that stays in order", description: "Search covers titles and transcripts. Notes can be pinned, renamed, selected in groups, shared, copied or saved as .txt, and the trash gives them back." },
      { title: "Looks the way you like", description: "Light, dark and black themes, system colors, a ready palette or your own HEX. The interface speaks English and Russian." },
    ],
    engineeringNote: "Recording, processing and storage are separate stages. The processing router picks a strategy for each note — the cloud service or local inference — and every strategy returns the same structured result: title, summary and transcript. Room stores that result while the original audio stays in app-private storage, so a failed note can always be reprocessed from its source file.",
  },
  {
    slug: "lumingo",
    title: "Lumingo",
    description: "Lumingo turns the wish to learn a language into a personal plan with a task for every day. It runs in the browser on a computer or a phone, and a native Android app is on its way.",
    year: 2026,
    icon: "/projects/lumingo/icon.webp",
    media: { alt: "Lumingo landing page with Lumi, a white fluffy cat" },
    cover: "/projects/previews/lumingo.webp",
    socialImage: "/og-lumingo.png",
    links: { website: "https://www.lumingo.me/en", googlePlay: null },
    gallery: lumingoGallery(lumingoCaptions, "en"),
    overview: "You say why you need the language and take a short test. Lumingo works out how many hours the goal takes and builds a plan: phases, weeks and a task for today. When something is unclear, you ask Lumi, the AI assistant. The web version is in open beta and works on a computer and on a phone. A native Android app is being prepared for release and shares the account, the plan and the progress with the web.",
    challenge: "AI can easily suggest a plan that looks good and doesn’t fit into your week. So the level, the hours to the goal and the steps between phases follow rules in code, while the models write tasks, plans and explanations. The other half of the challenge is two clients, web and Android, that have to behave the same way even when the connection drops or a model doesn’t answer.",
    // The rows of the platforms line up: language, UI, the platform's own part, data, sign-in.
    stackAndArchitecture: {
      platforms: [
        { platform: "Web", status: "beta", stack: ["TypeScript", "React", "Next.js", "Convex", "Clerk", "OpenAI"] },
        { platform: "Android", status: "preparing", stack: ["Kotlin", "Jetpack Compose", "Ktor", "Convex", "Clerk", "Hilt"] },
        { platform: "iOS", status: "soon", stack: ["Swift", "SwiftUI"] },
      ],
    },
    keyFeatures: [
      { title: "A test that adapts", description: "Right answers make the next tasks harder, mistakes make them easier. The test stops once the level is found and explains the result with examples from your answers." },
      { title: "An honest deadline", description: "Lumingo compares the hours a level takes with your schedule. If there isn’t enough time, it says so before the plan is built and suggests another pace." },
      { title: "A plan that shows today", description: "A goal splits into phases, weeks and short tasks. Every week and phase ends with a check, and readiness grows as you handle the situations of your goal." },
      { title: "Lumi remembers the conversation", description: "Lumi answers questions, reads attached files and keeps what matters from a long chat. The answer gets finished even if you close the tab." },
      { title: "One account on every screen", description: "Goals, lessons and chats are the same in the browser on a computer, on a phone and in the Android app. The interface speaks English and Russian." },
      { title: "Ready for a lost connection", description: "The Android app keeps an open lesson on the screen. A finished lesson is saved on the phone first and sent once the connection is back." },
    ],
    engineeringNote: "I decided what Lumingo is made of and what happens when one of its parts fails, and I wrote and reviewed the code together with AI. The web runs on Next.js, Android on Kotlin and Compose. Clerk handles sign-in, Convex stores goals, lessons and chats. Model requests go through the server: it checks the account and the rate limit, picks a model for the task and validates tests and plans against a schema. If the main model doesn’t answer, the request goes to a backup one.",
  },
];

export const projectsCatalog: CatalogProject[] = projectDefinitions.map((project) => ({
  ...project,
  coverImage: project.gallery[0]?.imageUrl ?? "",
}));

const localizeProject = (project: CatalogProject, locale: Locale): CatalogProject => {
  const tr = locale === "ru" ? projectTranslationsRu[project.slug] : undefined;
  if (!tr) return project;
  const { mediaAlt, promoAlt, website, galleryCaptions, ...fields } = tr;
  const gallery = galleryCaptions
    ? galleryBySlug[project.slug]?.(galleryCaptions, locale) ?? project.gallery
    : project.gallery;
  return {
    ...project,
    ...fields,
    media: { ...project.media, alt: mediaAlt ?? project.media.alt },
    links: website ? { ...project.links, website } : project.links,
    promo: project.promo ? { ...project.promo, alt: promoAlt ?? project.promo.alt } : undefined,
    gallery,
    coverImage: gallery[0]?.imageUrl ?? project.coverImage,
  };
};

export const projectsCatalogByLocale: Record<Locale, CatalogProject[]> = {
  en: projectsCatalog,
  ru: projectsCatalog.map((p) => localizeProject(p, "ru")),
};
