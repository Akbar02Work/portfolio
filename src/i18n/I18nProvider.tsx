import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { storage } from "@/lib/storage";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, localeFromPath, localizePath, preferredLocale } from "./locales";
import { messages } from "./messages";
import { I18nContext, type I18nValue } from "./useI18n";

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const locale = localeFromPath(pathname);
  const checkedRef = useRef(false);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    if (locale !== DEFAULT_LOCALE) return;
    const target = preferredLocale(
      storage.getString(LOCALE_STORAGE_KEY),
      navigator.languages?.length ? navigator.languages : [navigator.language],
    );
    if (target !== DEFAULT_LOCALE) {
      navigate(localizePath(`${pathname}${search}${hash}`, target), { replace: true });
    }
  }, [hash, locale, navigate, pathname, search]);

  const value = useMemo<I18nValue>(
    () => ({ locale, t: messages[locale], localize: (path) => localizePath(path, locale) }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
