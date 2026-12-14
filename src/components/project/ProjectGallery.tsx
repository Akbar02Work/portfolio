import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getLocalizedProject, type Project, type ProjectScreen } from "@/data/projects";
import type { ProjectStyle } from "@/constants/projectStyles";
import ProjectMediaFrame from "@/components/project/ProjectMediaFrame";
import type { ProjectPlatformId, ProjectPromo } from "@/data/projectCatalog";
import { ProjectPromoMedia } from "@/components/project/ProjectPromoMedia";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/useI18n";
import { useLoopCarousel } from "@/hooks/useLoopCarousel";
import { useTheme } from "@/hooks/useTheme";

type GalleryProps = { project: Project; style: ProjectStyle; activePlatform?: ProjectPlatformId };

const splitCaption = (caption: string) => {
  const [title = caption, ...rest] = caption.split(" — ");
  const detail = rest.join(" — ").trim();
  return { title, detail: detail.charAt(0).toLocaleUpperCase() + detail.slice(1) };
};

const GalleryHeading = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-4 min-w-0">
    <span className="inline-block h-px w-8 shrink-0 bg-volt-ink dark:bg-volt" aria-hidden="true" />
    <h2 className="text-heading-2 text-gray-900 dark:text-white">{children}</h2>
  </div>
);

const ProjectScreenCarousel = ({ project, style }: GalleryProps) => {
  const { t } = useI18n();
  const { theme } = useTheme();
  const screens = useMemo<Array<ProjectScreen & { promo?: ProjectPromo }>>(() => (
    project.promo
      ? [{ id: `${project.slug}-promo`, title: `${t.project.film} — ${t.project.filmDescription}`, image: project.promo.dark.poster, platform: "android", mediaType: "phone", promo: project.promo }, ...project.screens]
      : project.screens
  ), [project.promo, project.screens, project.slug, t.project.film, t.project.filmDescription]);

  const total = screens.length;
  const { scrollerRef, activeIndex, activeLoopIndex, loopCopies, middleStart, step, focusLoopIndex } = useLoopCarousel(total);
  const galleryMediaType = screens[0]?.mediaType ?? project.media.type;
  const [nearby, setNearby] = useState<ReadonlySet<number>>(() => new Set());

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver((entries) => {
      const hits: number[] = [];
      for (const e of entries) if (e.isIntersecting) { hits.push(Number((e.target as HTMLElement).dataset.realIndex)); obs.unobserve(e.target); }
      if (hits.length) setNearby((prev) => (hits.every((i) => prev.has(i)) ? prev : new Set([...prev, ...hits])));
    }, { root: scroller, rootMargin: "0px 140px" });
    scroller.querySelectorAll("[data-real-index]").forEach((item) => obs.observe(item));
    return () => obs.disconnect();
  }, [scrollerRef, total]);

  const loopedScreens = useMemo(() => (
    total === 0 ? [] : Array.from({ length: total * loopCopies }, (_, index) => {
      const realIndex = index % total, screen = screens[realIndex]!;
      return { ...screen, loopKey: `${screen.id}-loop-${index}`, loopIndex: index, realIndex };
    })
  ), [loopCopies, screens, total]);

  if (total === 0) {
    return (
      <section className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pb-16 md:pb-24">
        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-12 md:pt-16">
          <div className="mb-6"><GalleryHeading><LocalizedText>{(c) => c.project.screens}</LocalizedText></GalleryHeading></div>
          <p className="font-mono text-caption text-neutral-500 dark:text-neutral-400"><LocalizedText>{(c) => c.project.screensSoon}</LocalizedText></p>
        </div>
      </section>
    );
  }

  const activeScreen = loopedScreens[activeLoopIndex] ?? loopedScreens[middleStart];
  const activeCaption = activeScreen?.title ? splitCaption(activeScreen.title) : null;
  const stepBtn = "inline-flex h-10 w-10 items-center justify-center border border-neutral-200 text-gray-900 transition-colors hover:border-volt-ink dark:border-neutral-800 dark:text-white dark:hover:border-volt";

  return (
    <section className="pb-16 md:pb-24">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-12 md:pt-16">
          <div className="flex items-end justify-between gap-6 mb-8 md:mb-10">
            <GalleryHeading><LocalizedText>{(c) => (project.promo ? c.project.filmAndScreens : c.project.screens)}</LocalizedText></GalleryHeading>
            <div className="flex items-center gap-4 shrink-0">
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
            </div>
          </div>
        </div>
      </div>

      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-20 bg-gradient-to-r from-background to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 bg-gradient-to-l from-background to-transparent" />
        <div
          ref={scrollerRef} tabIndex={0} role="region" aria-label={t.project.carousel}
          onKeyDown={(e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || (e.target instanceof Element && e.target.closest("video, [data-no-drag]"))) return;
            if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
            else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
          }}
          className="flex cursor-grab gap-7 md:gap-10 overflow-x-auto overscroll-x-contain py-4 outline-none data-[dragging=true]:cursor-grabbing [&[data-dragging=true]_*]:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ paddingInline: galleryMediaType === "browser" ? "max(1.5rem, calc(50% - 24rem))" : "max(1.5rem, calc(50% - 8rem))" }}
        >
          {loopedScreens.map((screen) => {
            const isActive = screen.loopIndex === activeLoopIndex;
            const isBuffer = total > 1 && (screen.loopIndex < middleStart || screen.loopIndex >= middleStart + total);
            const isPlayer = Boolean(screen.promo && isActive && !isBuffer);
            const deferImage = typeof IntersectionObserver !== "undefined" && !isActive && !nearby.has(screen.realIndex);
            return (
              <figure
                key={screen.loopKey} data-loop-index={screen.loopIndex} data-real-index={screen.realIndex}
                role={isPlayer ? "group" : "button"} tabIndex={isActive && !isBuffer && !isPlayer ? 0 : -1}
                aria-hidden={isBuffer} aria-label={t.project.showScreen(screen.realIndex + 1)} aria-pressed={isPlayer ? undefined : isActive}
                onClick={() => { if (!isPlayer) focusLoopIndex(screen.loopIndex); }}
                onKeyDown={(e) => { if (!isPlayer && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); focusLoopIndex(screen.loopIndex); } }}
                className={cn(
                  "relative flex shrink-0 cursor-pointer select-none flex-col gap-4 transition-[opacity,transform] duration-300 ease-out",
                  screen.mediaType === "browser" ? "w-[82vw] max-w-3xl" : "w-52 sm:w-56 md:w-64",
                  isActive ? "z-[1] opacity-100" : "opacity-75 scale-[0.94] hover:opacity-100 motion-reduce:scale-100",
                )}
              >
                <div className={cn("rounded-2xl transition-shadow duration-300", isActive && "ring-1 ring-volt-ink shadow-[0_0_0_1px_rgba(0,0,0,0.03)] dark:ring-volt")}>
                  {screen.promo ? (
                    <ProjectPromoMedia promo={screen.promo} playable={isPlayer} className="w-full" />
                  ) : (
                    <ProjectMediaFrame image={theme === "dark" ? screen.darkImage ?? screen.image : screen.image} alt={screen.title || project.media.alt} style={style} phoneClassName="w-full" mediaType={screen.mediaType} browserChrome={false} deferImage={deferImage} priority={isActive} />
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

const ProjectGallery = ({ project, style, activePlatform }: GalleryProps) => {
  const first = project.platforms[0];
  const active = first ? (project.platforms.find((p) => p.id === activePlatform) ?? first) : null;
  const scoped = useMemo(() => (active ? { ...project, screens: project.screens.filter((s) => s.platform === active.id) } : project), [active, project]);
  return <ProjectScreenCarousel key={`${project.slug}-${active?.id ?? "all"}`} project={scoped} style={style} />;
};

export default ProjectGallery;
