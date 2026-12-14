import { useRef, type MouseEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import ServerLoader from "@/components/ui/ServerLoader";
import { useI18n } from "@/i18n/useI18n";
import { localizePath } from "@/i18n/locales";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { prefersReducedMotion } from "@/lib/motion";

export const NotFoundView = ({ eyebrow, hint, actionLabel, scrollTo }: {
  eyebrow: string; hint: string; actionLabel: string; scrollTo: "home" | "projects";
}) => {
  const { pathname } = useLocation();
  const { locale, localize } = useI18n();
  const magnetRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = magnetRef.current;
    if (!el || prefersReducedMotion()) return;
    const r = (rectRef.current ??= el.getBoundingClientRect());
    const clamp = (v: number) => Math.max(-8, Math.min(8, v));
    el.style.transform = `translate(${clamp((e.clientX - (r.left + r.width / 2)) * 0.3)}px, ${clamp((e.clientY - (r.top + r.height / 2)) * 0.3)}px)`;
  };

  return (
    <section className="flex min-h-[calc(100svh-88px)] min-h-[calc(100dvh-88px)] max-w-full items-center justify-center overflow-hidden px-4 py-[clamp(0.75rem,2.2vh,2rem)]">
      <div className="flex w-full max-w-4xl flex-col items-center gap-[clamp(0.75rem,2vh,1.75rem)]">
        <p className="font-mono text-caption uppercase tracking-[0.2em] text-volt-ink dark:text-volt">
          <LocalizedText>{(copy, lang) => (lang === locale ? eyebrow : scrollTo === "projects" ? copy.project.notFoundEyebrow : copy.notFound.eyebrow)}</LocalizedText>
        </p>
        <h1 className="max-w-full select-none text-[clamp(7rem,38vw,15rem)] font-bold leading-[0.85] tracking-[-0.02em] text-gray-200 opacity-60 dark:text-slate-800">404</h1>
        <div className="my-1 scale-105 transform sm:scale-115 md:scale-125"><ServerLoader /></div>
        <div className="mt-3 space-y-1 text-center text-gray-500 dark:text-slate-400">
          <p className="mx-auto max-w-[46rem] text-body-lg">
            <LocalizedText>{(copy, lang) => (
              <>{copy.notFound.triedBefore} <span className="font-mono text-gray-600 dark:text-slate-300 sm:whitespace-nowrap">"{localizePath(pathname, lang)}"</span> {copy.notFound.triedAfter}</>
            )}</LocalizedText>
          </p>
          <p className="mx-auto max-w-[46rem] text-body-base">
            <LocalizedText>{(copy, lang) => (lang === locale ? hint : scrollTo === "projects" ? copy.project.notFoundHint : copy.notFound.hint)}</LocalizedText>
          </p>
        </div>
        <div
          ref={magnetRef}
          onMouseEnter={() => { rectRef.current = magnetRef.current?.getBoundingClientRect() ?? null; }}
          onMouseMove={onMove}
          onMouseLeave={() => { rectRef.current = null; if (magnetRef.current) magnetRef.current.style.transform = "translate(0, 0)"; }}
          className="mt-3 transition-transform duration-200 ease-out"
        >
          <Link to={localize(ROUTES.HOME)} state={{ scrollTo }} className="inline-flex items-center justify-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-button text-background transition-[transform,opacity] duration-300 hover:scale-105 hover:opacity-90 sm:px-8 sm:py-3">
            <LocalizedText>{(copy, lang) => (lang === locale ? actionLabel : scrollTo === "projects" ? copy.project.backToProjects : copy.notFound.returnHome)}</LocalizedText>
          </Link>
        </div>
      </div>
    </section>
  );
};
