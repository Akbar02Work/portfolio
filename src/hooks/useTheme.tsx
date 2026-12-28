import { createContext, useContext, useEffect, useMemo, useCallback, useState, type ReactNode } from "react";
import { storage } from "@/lib/storage";
import { useHydrated } from "@/lib/hydration";

export type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";
const THEME_KEY = "theme-mode";
const ROOT_BG: Record<ResolvedTheme, string> = { light: "#FAFAF8", dark: "#0A0A0A" };

// eslint-disable-next-line react-refresh/only-export-components
export const parseThemeMode = (raw: string): ThemeMode => {
  const n = raw.replace(/^"(.*)"$/, "$1");
  return n === "light" || n === "dark" || n === "system" ? n : "system";
};

const isSystemDark = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
// eslint-disable-next-line react-refresh/only-export-components
export const resolveTheme = (mode: ThemeMode, systemDark?: boolean): ResolvedTheme => {
  if (mode !== "system") return mode;
  return (systemDark ?? isSystemDark()) ? "dark" : "light";
};

const ThemeContext = createContext<{ theme: ResolvedTheme; mode: ThemeMode; setTheme: (m: ThemeMode) => void } | null>(null);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>(() => parseThemeMode(storage.getString(THEME_KEY, "system")));
  const [systemDark, setSystemDark] = useState(isSystemDark);
  const resolved = resolveTheme(mode, systemDark);
  const setTheme = useCallback((choice: ThemeMode) => {
    storage.setString(THEME_KEY, choice);
    setMode(choice);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(Boolean(media?.matches));
    // Creative and the system may have changed while Business was in the back/forward cache.
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const saved = storage.getString(THEME_KEY);
      if (saved) setMode(parseThemeMode(saved));
      sync();
    };
    sync();
    media?.addEventListener?.("change", sync);
    window.addEventListener("pageshow", restore);
    return () => {
      media?.removeEventListener?.("change", sync);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved === "dark" ? "dark" : "only light"; // "only": Safari must not darken the light theme by itself
    root.style.backgroundColor = ROOT_BG[resolved];
  }, [resolved]);

  const hydrated = useHydrated();
  const value = useMemo(() => (hydrated ? { theme: resolved, mode, setTheme } : { theme: "light" as const, mode: "system" as const, setTheme }), [hydrated, resolved, mode, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
