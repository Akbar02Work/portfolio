import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(mode));
  const lastStoredRef = useRef(storage.getString(THEME_KEY, ""));

  useEffect(() => { if (lastStoredRef.current !== mode) { storage.setString(THEME_KEY, mode); lastStoredRef.current = mode; } }, [mode]);

  useEffect(() => {
    // Creative may have changed the shared theme while Business was in the back/forward cache.
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const next = parseThemeMode(storage.getString(THEME_KEY, mode));
      lastStoredRef.current = next;
      setMode(next);
      setResolved(resolveTheme(next));
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [mode]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") { setResolved(resolveTheme(mode, false)); return; }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setResolved(resolveTheme(mode, mq.matches));
    apply();
    if (mode !== "system") return;
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, [mode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
    root.style.backgroundColor = ROOT_BG[resolved];
  }, [resolved]);

  const hydrated = useHydrated();
  const value = useMemo(() => (hydrated ? { theme: resolved, mode, setTheme: setMode } : { theme: "light" as const, mode: "system" as const, setTheme: setMode }), [hydrated, resolved, mode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
