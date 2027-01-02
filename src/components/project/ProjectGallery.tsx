import { SectionLabel } from "./SectionLabel";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getLocalizedProject, type Project, type ProjectScreen } from "@/data/projects";
import { deviceTabId } from "@/components/project/deviceTabId";
import { DeviceTabs } from "@/components/project/DeviceTabs";
import ProjectMediaFrame from "@/components/project/ProjectMediaFrame";
import type { ProjectPromo, ScreenDevice } from "@/data/projectCatalog";
import { ProjectPromoMedia } from "@/components/project/ProjectPromoMedia";
import { clsx as cn } from "clsx";
import { useI18n } from "@/i18n/useI18n";
import { useLoopCarousel } from "@/hooks/useLoopCarousel";
import { useTheme } from "@/hooks/useTheme";
import { useBrowserState, useHydrated, useIsomorphicLayoutEffect } from "@/lib/hydration";
import { withBase } from "@/lib/urls";

const PANEL_ID = "project-screens";

const splitCaption = (caption: string) => {
  const [title = caption, ...rest] = caption.split(" — ");
  const detail = rest.join(" — ").trim();
  return { title, detail: detail.charAt(0).toLocaleUpperCase() + detail.slice(1) };
};

const ProjectGallery = ({ project }: { project: Project }) => {
  const { t } = useI18n();
  const { theme } = useTheme();
  const devices = useMemo(() => [...new Set(project.screens.flatMap((s) => s.device ?? []))], [project.screens]);
  const soon = project.platforms.filter((p) => p.status === "soon").map((p) => p.platform);
  // Text on a computer screen is too small to read on a phone, so a phone starts with its own screens.
  const hydrated = useHydrated();
  const [device, setDevice] = useBrowserState<ScreenDevice>(() => window.matchMedia?.("(max-width: 767px)").matches ? "phone" : "desktop", "desktop");
  const screens = useMemo<Array<ProjectScreen & { promo?: ProjectPromo }>>(() => {
    const shown = devices.length > 1 ? project.screens.filter((s) => s.device === device) : project.screens;
    return project.promo
      ? [{ id: `${project.slug}-promo`, title: `${t.project.film} — ${t.project.filmDescription}`, image: project.promo.dark.poster, promo: project.promo }, ...shown]
      : shown;
  }, [device, devices.length, project.promo, project.screens, project.slug, t.project.film, t.project.filmDescription]);
  const wide = screens[0]?.device === "desktop";
  const hasTabs = devices.length > 1;

  const total = screens.length;
  const { scrollerRef, activeIndex, activeLoopIndex, loopCopies, middleStart, step, focusLoopIndex } = useLoopCarousel(total, hydrated);
  const [nearby, setNearby] = useState<ReadonlySet<number>>(() => new Set());

  useIsomorphicLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const focused = document.activeElement;
    if (!scroller || (focused !== scroller && focused?.parentElement !== scroller)) return;
    // Keep focus on the selected screen. The film and the temporary loop copies have no slide button.
    const button = scroller.querySelector<HTMLElement>('figure[tabindex="0"]');
    (button ?? scroller).focus({ preventScroll: true });
  }, [activeLoopIndex, scrollerRef]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!hydrated || !scroller || typeof IntersectionObserver === "undefined") return;
    // Track physical copies separately so one leaving cannot hide its twin at the loop boundary.
    const visible = new Set<number>();
    const obs = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const index = Number((target as HTMLElement).dataset.loopIndex);
        if (isIntersecting) visible.add(index);
        else visible.delete(index);
      }
      setNearby(new Set(visible));
    }, { root: scroller, rootMargin: "0px 140px" });
    // On constrained connections let the first screen finish before requesting its neighbours.
    const first = scroller.querySelector<HTMLImageElement>('figure[aria-pressed="true"] img');
    const pending = new AbortController();
    const observe = () => {
      pending.abort();
      scroller.querySelectorAll("[data-loop-index]").forEach((item) => obs.observe(item));
    };
    if (first && !first.complete) {
      // Moving to a different screen must also release the queue, even on a stalled request.
      for (const event of ["load", "error", "pointerdown", "keydown"]) {
        scroller.addEventListener(event, observe, { signal: pending.signal, capture: true });
      }
    } else observe();
    return () => { pending.abort(); obs.disconnect(); };
  }, [hydrated, scrollerRef, total]);

  if (total === 0) {
    return (
      <section data-chapter={t.project.screens} className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pb-16 md:pb-24">
        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-12 md:pt-16">
          <div className="mb-6"><SectionLabel className="min-w-0"><LocalizedText>{(c) => c.project.screens}</LocalizedText></SectionLabel></div>
          <p className="font-mono text-caption text-neutral-500 dark:text-neutral-400"><LocalizedText>{(c) => c.project.screensSoon}</LocalizedText></p>
        </div>
      </section>
    );
  }

  const activeScreen = screens[activeIndex];
  // The static page needs only one centred preview, in the visitor's screen format.
  const phone = !hydrated && wide && project.screens.find((s) => s.device === "phone");
  const activeCaption = activeScreen?.title ? splitCaption(activeScreen.title) : null;
  const stepBtn = "inline-flex h-10 w-10 items-center justify-center border border-neutral-200 text-gray-900 transition-colors hover:border-volt-ink dark:border-neutral-800 dark:text-white dark:hover:border-volt";

  return (
    <section data-chapter={project.promo ? t.project.filmAndScreens : t.project.screens} className="pb-16 md:pb-24">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-12 md:pt-16">
          <div className="flex flex-wrap items-center md:items-end justify-between gap-x-3 gap-y-6 md:gap-6 mb-8 md:mb-10">
            <SectionLabel className="min-w-0 flex-1"><LocalizedText>{(c) => (project.promo ? c.project.filmAndScreens : c.project.screens)}</LocalizedText></SectionLabel>
            {/* Reserve space without publishing controls until the carousel can respond. */}
            {hasTabs && (hydrated ? <DeviceTabs devices={devices} soon={soon} device={device} onSelect={setDevice} panelId={PANEL_ID} className="order-last w-full md:order-none md:ml-auto md:w-auto" />
              : <span aria-hidden="true" className="order-last h-10 w-full md:hidden" />)}
            {hydrated ? <div className="flex items-center gap-4 shrink-0">
              <p className="font-mono text-caption tabular-nums text-neutral-500 dark:text-neutral-400 hidden sm:block">
                <span className="text-gray-900 dark:text-white">{String(activeIndex + 1).padStart(2, "0")}</span>
                <span className="mx-1.5 text-neutral-300 dark:text-neutral-600">/</span>
                {String(total).padStart(2, "0")}
              </p>
              {total > 1 && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => step(-1)} aria-label={t.project.previousScreen} className={stepBtn}><ArrowLeft className="h-4 w-4" strokeWidth={1.75} /></button>
                  <button type="button" onClick={() => step(1)} aria-label={t.project.nextScreen} className={stepBtn}><ArrowRight className="h-4 w-4" strokeWidth={1.75} /></button>
                </div>
              )}
            </div> : <span aria-hidden="true" className="h-10 w-[5.5rem]" />}
          </div>
        </div>
      </div>

      {/* The panel of the device tabs; its scroller inside takes the focus, so the panel itself does not. */}
      <div id={PANEL_ID} className="relative" {...(hydrated && hasTabs ? { role: "tabpanel", "aria-labelledby": deviceTabId(PANEL_ID, device) } : {})}>
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-20 bg-gradient-to-r from-background to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 bg-gradient-to-l from-background to-transparent" />
        <div
          ref={scrollerRef} tabIndex={hydrated ? 0 : undefined} role="region" aria-label={t.project.carousel}
          onKeyDown={(e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || (e.target instanceof Element && e.target.closest("video, [data-no-drag]"))) return;
            if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
            else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
          }}
          className="flex [&[tabindex]]:cursor-grab gap-7 md:gap-10 overflow-x-auto overscroll-x-contain py-4 outline-none data-[dragging=true]:cursor-grabbing [&[data-dragging=true]_*]:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={hydrated ? { paddingInline: `max(1.5rem, calc(50% - ${wide ? "min(25.6rem, 50svh)" : "8rem"}))` } : { justifyContent: "center" }}
        >
          {Array.from({ length: hydrated ? total * loopCopies : 1 }, (_, index) => {
            const loopIndex = hydrated ? index : middleStart, realIndex = loopIndex % total;
            const screen = screens[realIndex]!;
            const isActive = loopIndex === activeLoopIndex;
            const isBuffer = total > 1 && (loopIndex < middleStart || loopIndex >= middleStart + total);
            const isPlayer = Boolean(screen.promo && isActive && !isBuffer);
            const selectable = hydrated && !isPlayer;
            const deferImage = typeof IntersectionObserver !== "undefined" && !isActive && !nearby.has(loopIndex);
            return (
              <figure
                key={loopIndex} data-loop-index={loopIndex}
                role={selectable ? "button" : "group"} tabIndex={selectable && isActive && !isBuffer ? 0 : -1}
                aria-hidden={isBuffer} aria-label={hydrated ? t.project.showScreen(realIndex + 1) : undefined} aria-pressed={selectable ? isActive : undefined}
                onClick={() => { if (selectable) focusLoopIndex(loopIndex); }}
                onKeyDown={(e) => { if (selectable && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); focusLoopIndex(loopIndex); } }}
                className={cn(
                  "relative flex shrink-0 select-none flex-col gap-4 transition-[opacity,transform] duration-300 ease-out",
                  hydrated && "cursor-pointer",
                  // As tall as the phone from md up, so the page below stays put when the device changes.
                  phone ? "w-52 sm:w-56 md:w-[82vw] md:max-w-[min(51.2rem,100svh)]" : wide ? "w-[82vw] max-w-[min(51.2rem,100svh)]" : "w-52 sm:w-56 md:w-64",
                  isActive ? "z-[1] opacity-100" : "opacity-75 scale-[0.94] hover:opacity-100 motion-reduce:scale-100",
                )}
              >
                <div className={cn("rounded-2xl transition-shadow duration-300", isActive && "ring-1 ring-volt-ink shadow-[0_0_0_1px_rgba(0,0,0,0.03)] dark:ring-volt")}>
                  {phone ? (
                    <div className="aspect-[1/2] md:aspect-[8/5] overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-xl dark:border-neutral-700">
                      {/* Keep a real preview without JS. With JS, fetch it once the controls have loaded. */}
                      <noscript>
                        <picture>
                          <source media="(max-width: 767px)" srcSet={withBase(phone.image)} />
                          <img src={withBase(screen.image)} alt={screen.title} className="w-full" />
                        </picture>
                      </noscript>
                    </div>
                  ) : screen.promo ? (
                    <ProjectPromoMedia promo={screen.promo} playable={isPlayer} deferImage={deferImage} className="w-full" />
                  ) : (
                    <ProjectMediaFrame image={theme === "dark" ? screen.darkImage ?? screen.image : screen.image} alt={screen.title || project.media.alt} device={screen.device} phoneClassName="w-full" deferImage={deferImage} priority={isActive} />
                  )}
                </div>
                <figcaption className="sr-only">{screen.title}</figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      {activeCaption && (
        <div aria-hidden="true" className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 mt-4 flex min-h-[6.5rem] justify-center">
          <p key={activeScreen?.id} className="max-w-lg text-center animate-in fade-in duration-500 motion-reduce:animate-none">
            <LocalizedText>{(c, loc) => {
              const found = getLocalizedProject(project, loc).screens.find(({ id }) => id === activeScreen?.id);
              const cap = activeScreen?.promo ? { title: c.project.film, detail: c.project.filmDescription } : found ? splitCaption(found.title) : activeCaption;
              return (<><span className="block text-body-lg font-semibold text-gray-900 dark:text-white">{cap.title}</span>{cap.detail && <span className="mt-1.5 block text-body-base text-gray-500 dark:text-slate-400">{cap.detail}</span>}</>);
            }}</LocalizedText>
          </p>
        </div>
      )}
    </section>
  );
};

export default ProjectGallery;
