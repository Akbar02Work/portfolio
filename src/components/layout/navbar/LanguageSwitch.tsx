import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { slidingIndicatorTransition, useSlidingIndicator } from "@/hooks/useSlidingIndicator";
import { rememberLocale, useI18n } from "@/i18n/useI18n";
import { LOCALES, localizePath, type Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

const LABELS: Record<Locale, { short: string; full: string }> = {
  en: { short: "En", full: "English" },
  ru: { short: "Ru", full: "Русский" },
};

/** Segment width (w-9) plus the gap between segments (gap-0.5), in px. */
const SEGMENT = 36;
const GAP = 2;
const STEP = SEGMENT + GAP;
const MAX_X = STEP * (LOCALES.length - 1);
const DRAG_THRESHOLD = 4;

const clamp = (value: number) => Math.min(MAX_X, Math.max(0, value));

type LanguageSwitchProps = {
  onSwitch?: () => void;
};

/**
 * EN / RU segmented switch. The highlight can be grabbed and slid between the
 * segments like an iOS segmented control (hard-bounded to the track); on
 * release it snaps to the nearest language and applies it. Plain clicks and
 * keyboard use regular links.
 */
export const LanguageSwitch = ({ onSwitch }: LanguageSwitchProps) => {
  const { locale, t } = useI18n();
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const activeIndex = LOCALES.indexOf(locale);

  const [pressed, setPressed] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const { rootRef, indicatorRef } = useSlidingIndicator(locale, { position: dragX });
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    thumbX: number;
    x: number;
    dragging: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const targetPath = (target: Locale) => localizePath(`${pathname}${search}${hash}`, target);

  const commit = (target: Locale) => {
    if (target === locale) return;
    rememberLocale(target);
    navigate(targetPath(target));
    onSwitch?.();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || gestureRef.current) return;
    // A touch drag is often not followed by a click, so a stale flag would
    // swallow the next real click.
    suppressClickRef.current = false;
    const first = event.currentTarget.querySelector<HTMLElement>("[data-indicator-value]");
    const thumb = indicatorRef.current?.getBoundingClientRect();
    // Grab the visible position when a previous click is still animating.
    const thumbX = first && thumb?.width
      ? clamp(thumb.left - first.getBoundingClientRect().left)
      : activeIndex * STEP;
    gestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      thumbX,
      x: thumbX,
      dragging: false,
    };
    setPressed(true);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.startX;

    if (!gesture.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      gesture.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    gesture.x = clamp(gesture.thumbX + dx);
    setDragX(gesture.x);
  };

  const endGesture = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    gestureRef.current = null;
    setPressed(false);

    if (gesture.dragging) {
      suppressClickRef.current = true;
      const x = gesture.x;
      setDragX(null);
      if (!cancelled) {
        const index = Math.round(clamp(x) / STEP);
        const target = LOCALES[index];
        if (target) commit(target);
      }
    }
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={t.nav.language}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerLeave={(event) => {
        // A press that leaves before drag capture won't receive pointerup here.
        if (!gestureRef.current?.dragging) endGesture(event, true);
      }}
      onPointerUp={(event) => endGesture(event, false)}
      onPointerCancel={(event) => endGesture(event, true)}
      onLostPointerCapture={(event) => endGesture(event, true)}
      onClickCapture={(event) => {
        if (!suppressClickRef.current || event.detail === 0) return;
        suppressClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
      className={cn(
        "relative inline-flex items-center gap-0.5 rounded-lg border border-gray-200/90 dark:border-gray-800/90 bg-gray-50/80 dark:bg-slate-900/60 p-0.5",
        "font-mono text-[0.65rem] uppercase tracking-[0.12em] select-none touch-pan-y",
        pressed && "cursor-grabbing"
      )}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className={cn("pointer-events-none absolute left-0 top-0 rounded-md bg-white dark:bg-black shadow-sm shadow-black/5 opacity-0", slidingIndicatorTransition)}
      />
      {LOCALES.map((target) => {
        const isActive = target === locale;
        const label = LABELS[target];
        const labelClass = cn(
          "relative z-10 flex w-9 shrink-0 items-center justify-center rounded-md py-1.5 font-semibold text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white",
          !isActive && "cursor-pointer"
        );
        const content = (
          <>
            {label.short}
            <span
              aria-hidden="true"
              data-indicator-label=""
              className={cn(
                "pointer-events-none absolute inset-0 flex items-center justify-center text-gray-900 dark:text-white",
                isActive ? "[clip-path:inset(0)]" : "[clip-path:inset(0_100%_0_0)]",
              )}
            >
              {label.short}
            </span>
          </>
        );
        return (
          <Link
            key={target}
            data-indicator-value={target}
            to={targetPath(target)}
            hrefLang={target}
            lang={target}
            title={label.full}
            aria-label={label.full}
            aria-current={isActive ? "true" : undefined}
            draggable={false}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
              if (isActive) {
                event.preventDefault();
                return;
              }
              rememberLocale(target);
              onSwitch?.();
            }}
            className={cn(labelClass, isActive && "cursor-default", "focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt")}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
};
