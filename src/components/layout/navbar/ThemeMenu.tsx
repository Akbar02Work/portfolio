import { LocalizedText } from "@/components/ui/LocalizedText";
import { useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useI18n } from "@/i18n/useI18n";
import { PageTransitionContext } from "@/hooks/usePageTransition";
import { nextMenuIndex } from "@/hooks/useProjectsMenu";
import { GLASS_MENU, NAV_FOCUS } from "./navigation";

const OPTIONS = [{ value: "light", Icon: Sun }, { value: "dark", Icon: Moon }, { value: "system", Icon: SunMoon }] as const;

export const ThemeMenu = ({ direction = "down" }: { direction?: "up" | "down" }) => {
  const { theme, mode, setTheme } = useTheme();
  const { t } = useI18n();
  const transition = useContext(PageTransitionContext);
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const flagsRef = useRef({ openAtLast: false, focusOnOpen: true, hoverOpened: false, closeTimer: 0 });

  const clearTimer = useCallback(() => { window.clearTimeout(flagsRef.current.closeTimer); flagsRef.current.closeTimer = 0; }, []);
  const closeMenu = useCallback(() => { clearTimer(); flagsRef.current.hoverOpened = false; setIsOpen(false); }, [clearTimer]);
  useEffect(() => clearTimer, [clearTimer]);

  const focusItem = (last: boolean) => {
    const items = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    items?.[last ? items.length - 1 : 0]?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (flagsRef.current.focusOnOpen) focusItem(flagsRef.current.openAtLast);
    const onOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) closeMenu();
    };
    const onEscape = (e: KeyboardEvent) => { if (e.key === "Escape") { closeMenu(); triggerRef.current?.focus({ preventScroll: true }); } };
    document.addEventListener("pointerdown", onOutside); document.addEventListener("keydown", onEscape);
    return () => { document.removeEventListener("pointerdown", onOutside); document.removeEventListener("keydown", onEscape); };
  }, [closeMenu, isOpen]);

  const applyTheme = (nextMode: ThemeMode) => {
    if (transition?.isTransitioning) return;
    closeMenu();
    triggerRef.current?.focus({ preventScroll: true });
    const nextTheme = nextMode === "system" ? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light") : nextMode;
    if (transition && nextTheme !== theme) transition.runWithTransition(() => setTheme(nextMode), { waitForMedia: true, instantStyles: true });
    else setTheme(nextMode);
  };

  const TriggerIcon = mode === "system" ? SunMoon : theme === "light" ? Sun : Moon;

  return (
    <div
      className="relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeMenu(); }}
      onPointerEnter={(e) => {
        if (transition?.isTransitioning || e.pointerType !== "mouse") return;
        clearTimer();
        if (isOpen) return;
        flagsRef.current = { ...flagsRef.current, focusOnOpen: false, openAtLast: false, hoverOpened: true };
        setIsOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse" || !flagsRef.current.hoverOpened) return;
        clearTimer();
        flagsRef.current.closeTimer = window.setTimeout(closeMenu, 220);
      }}
    >
      <button
        ref={triggerRef} type="button" aria-disabled={transition?.isTransitioning || undefined}
        aria-label={t.theme.select} aria-haspopup="menu" aria-expanded={isOpen} aria-controls={menuId}
        onClick={() => {
          if (transition?.isTransitioning) return;
          flagsRef.current.openAtLast = false; flagsRef.current.focusOnOpen = true;
          if (flagsRef.current.hoverOpened) { flagsRef.current.hoverOpened = false; clearTimer(); setIsOpen(true); return; }
          setIsOpen((p) => !p);
        }}
        onKeyDown={(e) => {
          if (transition?.isTransitioning) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) e.preventDefault(); return; }
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          flagsRef.current = { ...flagsRef.current, openAtLast: e.key === "ArrowUp", focusOnOpen: true, hoverOpened: false };
          setIsOpen(true);
          if (isOpen) focusItem(e.key === "ArrowUp");
        }}
        className={`touch-no-ring p-2.5 rounded-full text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white transition-[background-color,color,transform] duration-300 hover:scale-105 active:scale-95 ${NAV_FOCUS} focus-visible:outline-offset-2`}
      >
        <TriggerIcon className="w-5 h-5" />
      </button>

      <div
        id={menuId} ref={menuRef} role="menu" aria-hidden={!isOpen}
        onKeyDown={(e) => {
          const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
          const next = nextMenuIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length);
          if (next === null) return;
          e.preventDefault();
          items[next]?.focus({ preventScroll: true });
        }}
        className={`absolute right-0 z-50 w-36 ${GLASS_MENU} ${
          direction === "down" ? "top-full mt-5 before:-top-6" : "bottom-full mb-5 before:-bottom-6"
        } ${
          isOpen
            ? "opacity-100 pointer-events-auto translate-y-0 scale-100 backdrop-blur-3xl before:backdrop-blur-2xl"
            : `opacity-0 pointer-events-none scale-[0.98] ${direction === "down" ? "translate-y-2" : "-translate-y-2"}`
        }`}
      >
        {OPTIONS.map(({ value, Icon }) => (
          <button
            key={value} type="button" role="menuitem" tabIndex={isOpen ? 0 : -1} onClick={() => applyTheme(value)}
            className={`block w-full text-left px-4 py-2.5 text-body-sm transition-colors first:pt-3 last:pb-3 ${
              mode === value ? "text-black dark:text-white font-semibold" : "text-gray-600 dark:text-slate-400 hover:text-black dark:hover:text-white hover:bg-gray-100/70 dark:hover:bg-slate-800/70"
            }`}
          >
            <span className="inline-flex items-center gap-2"><Icon className="w-4 h-4" /><LocalizedText>{(copy) => copy.theme[value]}</LocalizedText></span>
          </button>
        ))}
      </div>
    </div>
  );
};
