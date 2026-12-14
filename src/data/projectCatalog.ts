import type { Locale } from "../i18n/locales.ts";
import { projectTranslationsRu } from "./i18n/projects.ru.ts";

export type ProjectMediaType = "phone" | "browser";
export type ProjectPlatformId = "android" | "web" | "ios";
export interface ProjectPromo { alt: string; captions: string; light: { video: string; poster: string }; dark: { video: string; poster: string } }
export interface ProjectPlatform { id: ProjectPlatformId; label: string; status: string; mediaType: ProjectMediaType }
export interface ProjectFeatureCopy { title: string; description?: string }
export interface ProjectPlatformContent extends ProjectPlatform {
  summary: string; overview: string; challenge: string; stack: string[]; keyFeatures: ProjectFeatureCopy[]; engineeringNote: string;
}
export interface ProjectData {
  published: boolean;
  comingSoon?: boolean;
  webPreview?: string;
  slug: string;
  title: string;
  description: string;
  year: number;
  media: { type: ProjectMediaType; alt: string };
  promo?: ProjectPromo;
  socialImage?: string;
  platforms?: ProjectPlatformContent[];
  links: { github?: string; website?: string; googlePlay?: string | null };
  gallery: Array<{ imageUrl: string; darkImageUrl?: string; caption: string; platform?: ProjectPlatformId; mediaType?: ProjectMediaType }>;
  overview: string;
  challenge: string;
  stackAndArchitecture: { stack: string[] };
  stackRoles?: Record<string, string>;
  keyFeatures: ProjectFeatureCopy[];
  engineeringNote: string;
}
export type ProjectTranslation = Partial<
  Pick<ProjectData, "description" | "overview" | "challenge" | "keyFeatures" | "engineeringNote" | "stackRoles">
> & {
  mediaAlt?: string;
  promoAlt?: string;
  galleryCaptions?: string[];
  platforms?: Partial<Record<ProjectPlatformId, Partial<Pick<ProjectPlatformContent, "status" | "summary" | "overview" | "challenge" | "stack" | "keyFeatures" | "engineeringNote">>>>;
};
type CatalogProject = ProjectData & { id: number; coverImage: string };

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

// Draft directories are omitted from production. Only the teaser is public.
const lumingoPreview = "/projects/previews/lumingo.webp";

const projectDefinitions: ProjectData[] = [
  {
    published: true,
    slug: "voicenotes",
    title: "AI Voice Notes",
    description: "Native Android voice notes that turn short recordings into searchable notes — cloud AI when useful, private on-device transcription when it matters.",
    year: 2026,
    // TODO(Akbar): add measured numbers when ready (3 items: ~X s for 30 s offline speech,
    // X MB offline Russian ASR model, X MB release APK). Mirror Russian labels in projects.ru.ts.
    media: { type: "phone", alt: "AI Voice Notes notes list with generated titles, summaries, and one-tap recording" },
    promo: {
      alt: "AI cleans it up — a spoken grocery list above a tangled voice waveform",
      captions: "/projects/voicenotes/promo-v3-en.vtt?v=10b",
      light: { video: "/projects/voicenotes/promo-v3-light-9x19.mp4?v=10b", poster: "/projects/voicenotes/promo-v3-light-9x19-poster.webp?v=10b-2" },
      dark: { video: "/projects/voicenotes/promo-v3-dark-9x19.mp4?v=10b", poster: "/projects/voicenotes/promo-v3-dark-9x19-poster.webp?v=10b-2" },
    },
    socialImage: "/projects/voicenotes/promo-v3-social.png",
    links: { github: "https://github.com/Akbar02Work/AI-Voice-Notes", googlePlay: null },
    gallery: voiceNotesGallery(vnCaptions, "en"),
    overview: "AI Voice Notes turns a short recording into a durable note: playable audio, transcription, generated title, and summary, all kept in a searchable Room-backed library. Cloud processing uses the provider selected by the user; the on-device path keeps Russian transcription on the phone after its model is installed.",
    challenge: "The product challenge was not simply calling an AI API. It was designing one reliable flow across recording, processing, failure, retry, provider and model selection, and offline inference—without making privacy or network availability an afterthought.",
    stackAndArchitecture: { stack: ["Kotlin", "Jetpack Compose", "sherpa-onnx", "Gemini API", "OpenAI API", "Groq API", "Room", "WorkManager", "Hilt"] },
    keyFeatures: [
      { title: "Nothing is lost without a network", description: "Every recording is saved before processing starts. A network failure leaves a draft that reprocesses itself when the connection returns; any other error keeps the audio with a one-tap retry." },
      { title: "Fully on-device mode", description: "Russian speech is transcribed on the phone by an INT8 Zipformer model through sherpa-onnx, and the title and summary are extracted locally. Once the model is installed, no network is needed." },
      { title: "Model downloads that cannot break the app", description: "Downloads resume with HTTP Range requests, every file is checked against its SHA-256, and a new model replaces the old one only after it fully verifies." },
      { title: "Bring your own provider", description: "Gemini, OpenAI or Groq: the app validates the key, finds compatible models and keeps transcription and summary models separate. Keys are encrypted and excluded from backup." },
    ],
    engineeringNote: "Recording, processing and storage are separate stages. The processing router picks a strategy for each note — a cloud provider or local sherpa-onnx inference — and every strategy returns the same structured result: title, summary and transcript. Room stores that result while the original audio stays in app-private storage, so a failed note can always be reprocessed from its source file.",
  },
  {
    published: false,
    comingSoon: true,
    webPreview: lumingoPreview,
    slug: "lumingo",
    title: "Lumingo",
    description: "Language learning built around your goal, level, and available time — with a personal learning path and guidance from Lumi.",
    year: 2026,
    media: { type: "phone", alt: "Lumingo adaptive learning roadmap shown across Android, Web, and iOS" },
    stackRoles: {
      TypeScript: "language", Swift: "language", SwiftUI: "ui", "Next.js": "web framework",
      React: "ui", Convex: "backend & data", Clerk: "authentication", Ktor: "networking",
      OpenAI: "cloud ai", Upstash: "rate limits", PostHog: "analytics",
    },
    platforms: [
      {
        id: "android", label: "Android", status: "Release candidate", mediaType: "phone",
        summary: "A language-learning app for Android with a personal learning path, daily activities, and guidance from Lumi.",
        overview: "Learners follow a plan built around their goal, level, and available time. The native Android client brings together daily activities, reviews, and Lumi guidance, using the same account and learning progress as the web product. The interface is available in English and Russian.",
        challenge: "Bring the web product's learning flow to Android while handling the app lifecycle, loading failures, and repeated actions. Account access, progress, and AI operations need to stay consistent across both clients.",
        stack: ["Kotlin", "Jetpack Compose", "Convex", "Clerk", "Ktor", "Hilt"],
        keyFeatures: [
          { title: "A clear daily plan", description: "Goals, weekly roadmaps, daily activities, and reviews form one learning flow in the native Compose interface." },
          { title: "Lumi in context", description: "Lumi's guidance stays connected to the learner's active goal and learning progress." },
          { title: "One account across clients", description: "Android and Web share the same account and learning state through Clerk and Convex." },
          { title: "Recovery when something fails", description: "Loading, retries, and recovery respect the Android lifecycle, with guards against duplicate actions." },
        ],
        engineeringNote: "Compose owns native navigation and screen state. The client uses Convex directly for learning data, Clerk for identity, and Ktor routes for LLM operations. Explicit mobile API contracts keep shared product behavior separate from the web implementation.",
      },
      {
        id: "web", label: "Web", status: "Public beta", mediaType: "browser",
        summary: "Can I reach my goal in nine months with 40 minutes a day? I built Lumingo to help learners answer that question and know what to practise today.",
        overview: "I wanted people to try the idea before signing up. On the landing page you can choose a reason to learn Spanish, answer a level question and adjust your daily minutes. The estimate changes as you drag the slider. In the web beta, Lumi uses your goal and schedule to guide your daily practice.",
        challenge: "Turn onboarding, an adaptive roadmap, and AI guidance into one clear learning flow. The interface needs to stay responsive while backend operations are validated, rate-limited, and observable during the public beta.",
        stack: ["TypeScript", "Next.js", "React", "Convex", "Clerk", "OpenAI", "Upstash", "PostHog"],
        keyFeatures: [
          { title: "A plan around your goal", description: "Onboarding uses the learner's goal, current level, pace, and available time to shape the learning path." },
          { title: "A clear daily plan", description: "The adaptive roadmap organizes weeks, daily activities, and reviews, with visible progress between phases." },
          { title: "Lumi in context", description: "Lumi's guidance stays connected to the learner's active goal and learning progress." },
          { title: "One account across clients", description: "Clerk and Convex keep identity and learning state shared with Android, while reactive updates keep the web interface current." },
        ],
        engineeringNote: "I used AI to help write and review the code. I designed the learning flow and chose where to draw the boundaries between services. Next.js and React handle the interface, Clerk manages identity and Convex keeps progress in sync. The server validates AI requests and limits their rate with Upstash.",
      },
      {
        id: "ios", label: "iOS", status: "In development", mediaType: "phone",
        summary: "A native iOS client in development, planned to bring Lumingo's learning paths and Lumi guidance to Apple devices.",
        overview: "The planned iOS client will bring goals, roadmaps, daily activities, and Lumi to Apple devices. It will use the same account and learning state as Web and Android, with navigation and interactions designed for iOS.",
        challenge: "Reuse shared product and API contracts while designing navigation, state ownership, and interactions for SwiftUI. Implementation and release validation are still ahead.",
        stack: ["Swift · Planned", "SwiftUI · Planned"],
        keyFeatures: [
          { title: "Daily learning", description: "Goals, roadmaps, daily activities, and Lumi guidance are planned for the native SwiftUI client." },
          { title: "A shared account", description: "The client is planned to use the existing identity, learning state, and mobile API contracts." },
          { title: "Native iOS interactions", description: "Navigation and screen state will be designed around Apple platform conventions and SwiftUI." },
          { title: "Release readiness", description: "Implementation will begin after the Android release candidate is stabilized. Product parity will need to be verified before an iOS release." },
        ],
        engineeringNote: "Swift and SwiftUI are the planned stack. Existing identity, learning state, design tokens, and mobile API contracts provide the foundation. Native implementation is scheduled after Android stabilization; the iOS client has not been released.",
      },
    ],
    links: { website: "https://lumingo.me" },
    gallery: [
      { imageUrl: "/projects/lumingo/android-01.svg", caption: "Android — active goals and the next learning activity.", platform: "android", mediaType: "phone" },
      { imageUrl: "/projects/lumingo/android-02.svg", caption: "Android — the weekly roadmap and daily activities.", platform: "android", mediaType: "phone" },
      { imageUrl: "/projects/lumingo/android-03.svg", caption: "Android — Lumi guidance connected to the learner's goal.", platform: "android", mediaType: "phone" },
      { imageUrl: lumingoPreview, caption: "Web — the public-beta landing page.", platform: "web", mediaType: "browser" },
      { imageUrl: "/projects/lumingo/web-02.webp", caption: "Web — Lumi asks why you want to learn Spanish.", platform: "web", mediaType: "browser" },
      { imageUrl: "/projects/lumingo/web-03.webp", caption: "Web — see how daily practice time changes your chances of meeting a deadline.", platform: "web", mediaType: "browser" },
      { imageUrl: "/projects/lumingo/ios-in-development.svg", caption: "iOS — native client in development; final screens are still ahead.", platform: "ios", mediaType: "phone" },
    ],
    overview: "Lumingo turns a learner's goal, level, and weekly availability into an adaptive plan with daily activities, reviews, and Lumi guidance. Web and Android share the same account and learning progress. The web product is in public beta, Android is a release candidate, and iOS is in development.",
    challenge: "Keep learning rules, account access, progress, and AI workflows consistent across clients while giving each platform its own navigation, state handling, and recovery behavior.",
    stackAndArchitecture: { stack: ["Kotlin", "Jetpack Compose", "Next.js", "Convex", "Clerk", "Ktor", "Hilt"] },
    keyFeatures: [
      { title: "A plan around your goal", description: "The learner's goal, level, pace, and available time shape a roadmap with weekly activities and reviews." },
      { title: "Lumi in context", description: "Lumi's guidance stays connected to the learner's active goal and learning progress." },
      { title: "One account across clients", description: "Web and Android share identity and learning state, with interfaces available in English and Russian." },
      { title: "Native learning on Android", description: "Compose brings goals, daily activities, and Lumi into a native client with retry, recovery, and duplicate-action guards." },
    ],
    engineeringNote: "Web and Android share Clerk identity and Convex learning data. Android uses Ktor routes for LLM operations and owns its Compose navigation and screen state. AI assisted implementation and review; I own product direction, architecture, validation, and release decisions. iOS is the next planned native client.",
  },
];

const PROJECT_ORDER = ["lumingo", "voicenotes"] as const;
const orderOf = (slug: string) => {
  const idx = PROJECT_ORDER.indexOf(slug as (typeof PROJECT_ORDER)[number]);
  return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
};

export const projectsCatalog: CatalogProject[] = projectDefinitions
  .map((project) => ({ ...project, id: 0, coverImage: project.gallery[0]?.imageUrl ?? "" }))
  .sort((a, b) => orderOf(a.slug) - orderOf(b.slug))
  .map((project, index) => ({ ...project, id: index + 1 }));

export const publicProjectsCatalog = projectsCatalog.filter((p) => p.published);

export const comingSoonCards = projectsCatalog
  .filter((p) => !p.published && p.comingSoon)
  .map(({ id, slug, title, year, webPreview }) => ({
    id, slug, title, year, webPreview,
  }));

const localizeProject = (project: CatalogProject, locale: Locale): CatalogProject => {
  const tr = locale === "ru" ? projectTranslationsRu[project.slug] : undefined;
  if (!tr) return project;
  const { mediaAlt, promoAlt, galleryCaptions, platforms, ...fields } = tr;
  const gallery = project.slug === "voicenotes" && galleryCaptions
    ? voiceNotesGallery(galleryCaptions, locale)
    : project.gallery.map((item, i) => ({ ...item, caption: galleryCaptions?.[i] ?? item.caption }));
  return {
    ...project,
    ...fields,
    media: { ...project.media, alt: mediaAlt ?? project.media.alt },
    promo: project.promo ? { ...project.promo, alt: promoAlt ?? project.promo.alt } : undefined,
    gallery,
    coverImage: gallery[0]?.imageUrl ?? project.coverImage,
    platforms: project.platforms?.map((p) => ({ ...p, ...(platforms?.[p.id] ?? {}) })),
  };
};

export const projectsCatalogByLocale: Record<Locale, CatalogProject[]> = {
  en: projectsCatalog,
  ru: projectsCatalog.map((p) => localizeProject(p, "ru")),
};

export const publicProjectsCatalogByLocale: Record<Locale, CatalogProject[]> = {
  en: publicProjectsCatalog,
  ru: projectsCatalogByLocale.ru.filter((p) => p.published),
};
