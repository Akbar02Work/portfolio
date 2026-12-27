import { createContext, useContext } from "react";
import { storage } from "@/lib/storage";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, type Locale } from "./locales";
import { messages, type Messages } from "./messages";

export type I18nValue = {
  locale: Locale;
  t: Messages;
  /** Prefixes an app path with the active locale. */
  localize: (path: string) => string;
};

export const I18nContext = createContext<I18nValue>({
  locale: DEFAULT_LOCALE,
  t: messages[DEFAULT_LOCALE],
  localize: (path) => path,
});

export const useI18n = () => useContext(I18nContext);

/** Creative's early.js uses the tab name when the browser blocks storage. */
export const rememberedLocale = () => {
  const saved = storage.getString(LOCALE_STORAGE_KEY);
  return saved === "ru" || saved === "en" ? saved : /^locale=(ru|en)(?:;|$)/.exec(window.name)?.[1];
};

export const rememberLocale = (locale: Locale) => {
  try { window.localStorage.setItem(LOCALE_STORAGE_KEY, locale); }
  catch { window.name = `locale=${locale}`; }
};
