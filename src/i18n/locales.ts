export const LOCALES = ["en", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "locale";
export const HTML_LANG: Record<Locale, string> = { en: "en", ru: "ru" };
export const OG_LOCALE: Record<Locale, string> = { en: "en_US", ru: "ru_RU" };
export const OG_IMAGE: Record<Locale, string> = { en: "/og-image.png", ru: "/og-image-ru.png" };

const CIS_LANGUAGES = new Set(["ru", "hy", "az", "be", "kk", "ky", "tg", "tk", "uz"]);
const RU_PREFIX = /^\/ru(?=\/|\?|#|$)/i;

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (LOCALES as readonly string[]).includes(value);

export const preferredLocale = (stored: unknown, browserLanguages: readonly string[]): Locale => {
  if (isLocale(stored)) return stored;
  const primary = (browserLanguages[0] ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
  return CIS_LANGUAGES.has(primary) ? "ru" : DEFAULT_LOCALE;
};

const normalizeLeadingSlashes = (path: string): string => path.replace(/^\/+/, "/");

export const localeFromPath = (pathname: string): Locale =>
  RU_PREFIX.test(normalizeLeadingSlashes(pathname)) ? "ru" : DEFAULT_LOCALE;

/** Idempotently strips one or more /ru prefixes and prevents protocol-relative output (//host). */
export const stripLocale = (path: string): string => {
  if (!path.startsWith("/")) return path;
  let out = normalizeLeadingSlashes(path);
  while (RU_PREFIX.test(out)) {
    out = out.replace(RU_PREFIX, "");
    out = out === "" ? "/" : out.startsWith("/") ? normalizeLeadingSlashes(out) : `/${out}`;
  }
  return out;
};

/** Adds the locale prefix to an app path while preserving query/hash and preventing //host injection. */
export const localizePath = (path: string, locale: Locale): string => {
  if (!path.startsWith("/")) return path;
  const neutral = stripLocale(path);
  if (locale === DEFAULT_LOCALE) return neutral;
  if (neutral === "/") return "/ru";
  if (neutral.startsWith("/?") || neutral.startsWith("/#")) return `/ru${neutral.slice(1)}`;
  return `/ru${neutral}`;
};
