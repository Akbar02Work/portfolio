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

/** A pending tab choice supersedes a readable but unwritable store. */
export const rememberedLocale = () => {
  const saved = storage.getString(LOCALE_STORAGE_KEY);
  const tab = /^locale=(ru|en)(;pending)?(?:;|$)/.exec(window.name);
  return tab?.[2] || (saved !== "ru" && saved !== "en") ? tab?.[1] : saved;
};

export const rememberLocale = (locale: Locale) => {
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    if (/^locale=(ru|en);pending(?:;|$)/.test(window.name)) window.name = "";
  } catch { window.name = `locale=${locale};pending`; }
};
