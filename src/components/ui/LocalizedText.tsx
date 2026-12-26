import { useEffect, useRef, type ReactNode } from "react";
import { LOCALES, type Locale } from "@/i18n/locales";
import { messages, type Messages } from "@/i18n/messages";
import { useI18n } from "@/i18n/useI18n";
import { clsx as cn } from "clsx";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&+?/";
const KEEP_CHAR = /[\s\d/·]/u;
const SCRAMBLE_MS = 300;

/** Mutates textContent directly via ref so scramble runs with zero React re-renders. */
const Scramble = ({ text }: { text: string }) => {
  const spanRef = useRef<HTMLSpanElement>(null);
  const previous = useRef(text);

  useEffect(() => {
    const el = spanRef.current;
    if (!el || previous.current === text) return;
    previous.current = text;
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let frame = 0;
    const finish = () => { cancelAnimationFrame(frame); el.textContent = text; };
    if (media?.matches) { finish(); return; }

    const chars = Array.from(text);
    const started = performance.now();
    let lastUpdate = 0;
    const animate = (now: number) => {
      const progress = Math.min((now - started) / SCRAMBLE_MS, 1);
      if (progress === 1) { finish(); return; }
      if (now - lastUpdate >= 32) {
        lastUpdate = now;
        const settled = Math.floor(progress * chars.length);
        el.textContent = chars.map((ch, i) => (i < settled || KEEP_CHAR.test(ch) ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join("");
      }
      frame = requestAnimationFrame(animate);
    };
    const onMotion = () => { if (media?.matches) finish(); };
    media?.addEventListener?.("change", onMotion);
    frame = requestAnimationFrame(animate);
    return () => { cancelAnimationFrame(frame); media?.removeEventListener?.("change", onMotion); };
  }, [text]);

  return <span ref={spanRef} className="locale-text__scramble" aria-hidden="true" data-nosnippet="">{text}</span>;
};

export const LocalizedText = ({ children, className, scramble = false }: {
  children: (copy: Messages, locale: Locale) => ReactNode; className?: string; scramble?: boolean;
}) => {
  const { locale } = useI18n();
  const values = LOCALES.map((language) => ({ language, content: children(messages[language], language) }));
  const first = values[0]?.content;
  if (typeof first === "string" && values.every(({ content }) => content === first)) {
    return <span className={cn("locale-text", className)}>{first}</span>;
  }
  const activeText = values.find(({ language }) => language === locale)?.content;
  const useScramble = scramble && typeof activeText === "string";

  return (
    <span className={cn("locale-text", className)} data-scramble={useScramble || undefined}>
      {values.map(({ language, content }) => (
        <span key={language} lang={language} className="locale-text__value" data-active={language === locale} aria-hidden={language !== locale || undefined}>
          <span key={language === locale ? "content" : "sizing"} data-nosnippet={language !== locale ? "" : undefined}>{content}</span>
        </span>
      ))}
      {useScramble && <Scramble text={activeText} />}
    </span>
  );
};
