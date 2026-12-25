import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { slidingIndicatorTransition, useSlidingIndicator } from "@/hooks/useSlidingIndicator";
import { rememberLocale, useI18n } from "@/i18n/useI18n";
import { localizePath, type Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { NAV_FOCUS } from "./navigation";

const LABELS: Record<Locale, { short: string; full: string }> = { en: { short: "En", full: "English" }, ru: { short: "Ru", full: "Русский" } };
/** The same order as in Creative. */
const ORDER: readonly Locale[] = ["ru", "en"];
const DRAG_THRESHOLD = 4;
/** English pages leave the Cyrillic faces out (index.css). They start as the switch is reached for, ahead of the text. */
const loadCyrillic = () => { for (const family of ["Geist", "Geist Mono"]) document.fonts?.load(`1em "${family}"`, "Я").catch(() => {}); };

export const LanguageSwitch = ({ onSwitch }: { onSwitch?: () => void }) => {
  const { locale, t } = useI18n();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const activeIndex = ORDER.indexOf(locale);
  const [pressed, setPressed] = useState(false);
  const { rootRef, indicatorRef, setDragPosition, getDragMetrics } = useSlidingIndicator(locale);
  const gestureRef = useRef<{ pointerId: number; startX: number; thumbX: number; x: number; step: number; maxX: number; dragging: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  const targetPath = (target: Locale) => localizePath(`${pathname}${search}${hash}`, target);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || gestureRef.current) return;
    suppressClickRef.current = false;
    const { step, maxX } = getDragMetrics();
    const thumbX = Math.min(maxX, Math.max(0, activeIndex * step));
    gestureRef.current = { pointerId: e.pointerId, startX: e.clientX, thumbX, x: thumbX, step, maxX, dragging: false };
    setPressed(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    if (!g.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      g.dragging = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Continue without capture. */ }
    }
    g.x = Math.min(g.maxX, Math.max(0, g.thumbX + dx));
    setDragPosition(g.x);
  };

  const endGesture = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gestureRef.current = null;
    setPressed(false);
    if (!g.dragging) return;
    suppressClickRef.current = true;
    setDragPosition(null);
    if (cancelled) return;
    const target = ORDER[Math.min(ORDER.length - 1, Math.max(0, Math.round(g.x / g.step)))];
    if (target && target !== locale) { rememberLocale(target); navigate(targetPath(target)); onSwitch?.(); }
  };

  return (
    <div
      ref={rootRef} role="group" aria-label={t.nav.language}
      onPointerEnter={loadCyrillic} onFocus={loadCyrillic}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerLeave={(e) => { if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) endGesture(e, true); }}
      onPointerUp={(e) => endGesture(e, false)} onPointerCancel={(e) => endGesture(e, true)}
      onLostPointerCapture={(e) => {
        // A touch starts with implicit capture on the link. Its loss bubbles when the group takes over.
        if (e.target === e.currentTarget || !gestureRef.current?.dragging) endGesture(e, true);
      }}
      onClickCapture={(e) => { if (suppressClickRef.current && e.detail !== 0) { suppressClickRef.current = false; e.preventDefault(); e.stopPropagation(); } }}
      className={cn("relative inline-flex items-center gap-0.5 rounded-lg border border-gray-200/90 dark:border-gray-800/90 bg-gray-50/80 dark:bg-slate-900/60 p-0.5 font-mono text-[0.65rem] uppercase tracking-[0.12em] select-none touch-pan-y", pressed && "cursor-grabbing")}
    >
      <span ref={indicatorRef} aria-hidden="true" className={cn("pointer-events-none absolute left-0 top-0 rounded-md bg-white dark:bg-black shadow-sm shadow-black/5 opacity-0", slidingIndicatorTransition)} />
      {ORDER.map((target) => {
        const isActive = target === locale, label = LABELS[target];
        return (
          <Link
            key={target} data-indicator-value={target} to={targetPath(target)} hrefLang={target} lang={target}
            title={label.full} aria-label={label.full} aria-current={isActive ? "true" : undefined} draggable={false}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
              if (isActive) { e.preventDefault(); return; }
              rememberLocale(target); onSwitch?.();
            }}
            className={cn("relative z-10 flex h-7 w-[38px] shrink-0 items-center justify-center rounded-md font-semibold text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white", NAV_FOCUS, isActive ? "cursor-default" : "cursor-pointer")}
          >
            {label.short}
            <span aria-hidden="true" data-indicator-label="" className={cn("pointer-events-none absolute inset-0 flex items-center justify-center text-gray-900 dark:text-white", isActive ? "[clip-path:inset(0)]" : "[clip-path:inset(0_100%_0_0)]")}>
              {label.short}
            </span>
          </Link>
        );
      })}
    </div>
  );
};
