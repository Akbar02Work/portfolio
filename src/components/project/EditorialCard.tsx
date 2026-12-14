import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowUpRight } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import type { ProjectStyle } from "@/constants/projectStyles";
import { projectsSummaryByLocale, type ComingSoonCard, type ProjectSummary } from "@/data/projectsSummary";
import type { ProjectPlatformId } from "@/data/projectCatalog";
import { withBase } from "@/lib/urls";
import { buildProjectUrl } from "@/constants/routes";
import { ProjectPromoMedia } from "@/components/project/ProjectPromoMedia";
import { ViewTransitionLink } from "@/hooks/usePageTransition";
import { useI18n } from "@/i18n/useI18n";

const LazyMediaFrame = lazy(() => import("@/components/project/ProjectMediaFrame"));
const LazyPlatformTabs = lazy(() => import("@/components/project/ProjectPlatformTabs").then((m) => ({ default: m.ProjectPlatformTabs })));
const MEDIA_LINK = "relative block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";

const EditorialCard = ({ project, index, reversed = false, style }: { project: ProjectSummary | ComingSoonCard; index: number; reversed?: boolean; style: ProjectStyle }) => {
  const { localize, t } = useI18n();
  const comingSoon = "descriptions" in project;
  const firstPlatform = comingSoon ? undefined : project.platformPreviews[0];
  const [activePlatform, setActivePlatform] = useState<ProjectPlatformId>(firstPlatform?.id ?? "android");
  const isSinglePhone = comingSoon ? !project.webPreview : !firstPlatform && project.media.type === "phone";
  const href = localize(buildProjectUrl(project.slug, firstPlatform ? activePlatform : undefined));
  const Icon = style.icon;
  const activePreview = !comingSoon && firstPlatform ? (project.platformPreviews.find((p) => p.id === activePlatform) ?? firstPlatform) : null;

  return (
    <article data-project={project.slug} className={`group/card flex min-h-0 flex-col justify-center border-b border-neutral-200 dark:border-neutral-800 py-12 first:pt-6 last:pb-10 md:py-20 md:first:pt-10 md:last:pb-12 last:border-b-0 ${isSinglePhone || comingSoon ? "" : "md:min-h-[72svh]"}`}>
      <div className={`grid md:grid-cols-12 gap-12 md:gap-16 ${isSinglePhone ? "items-start" : "items-center"}`}>
        <div className={`flex flex-col gap-6 md:gap-7 md:col-span-6 ${reversed ? "md:order-2" : ""}`}>
          <div className="flex items-center gap-4">
            <span className="font-mono text-base text-volt-ink dark:text-volt">{String(index + 1).padStart(2, "0")}</span>
            <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" aria-hidden="true" />
            <span className="font-mono text-sm text-neutral-500 dark:text-neutral-400">{project.year}</span>
          </div>

          <h3 className="text-[clamp(1.75rem,2.4vw+0.75rem,2.75rem)] leading-[1.15] tracking-[-0.02em] font-bold text-gray-900 dark:text-white">
            {comingSoon ? project.title : (
              <ViewTransitionLink to={href} className="inline-flex items-center gap-2 transition-colors hover:text-volt-ink group-hover/card:text-volt-ink dark:hover:text-volt dark:group-hover/card:text-volt">
                {project.title}
                <ArrowUpRight className="relative top-[0.08em] h-[0.7em] w-[0.7em] shrink-0 opacity-0 -translate-x-1 translate-y-1 transition-all duration-300 group-hover/card:opacity-100 group-hover/card:translate-x-0 group-hover/card:translate-y-0" strokeWidth={2} aria-hidden="true" />
              </ViewTransitionLink>
            )}
          </h3>

          {project.leads.en && (
            <p className="text-balance text-2xl lg:text-3xl font-medium tracking-tight text-gray-900 dark:text-white">
              <LocalizedText>{(_, loc) => project.leads[loc]}</LocalizedText>
            </p>
          )}
          <p className="text-body-lg text-gray-600 dark:text-slate-300 max-w-xl">
            <LocalizedText>{(_, loc) => {
              if (comingSoon) return project.descriptions[loc];
              const card = projectsSummaryByLocale[loc].find(({ slug }) => slug === project.slug);
              return card?.platformPreviews.find(({ id }) => id === activePlatform)?.summary ?? card?.summary ?? project.summary;
            }}</LocalizedText>
          </p>

          {comingSoon ? (
            <p className="mt-1 inline-flex w-fit items-center gap-2.5 rounded-full border border-neutral-300 px-4 py-2 font-mono text-caption uppercase tracking-[0.14em] text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
              <span className="h-1.5 w-1.5 rounded-full bg-volt-ink animate-pulse motion-reduce:animate-none dark:bg-volt" aria-hidden="true" />
              {t.projects.comingSoon}
            </p>
          ) : (
            <ViewTransitionLink to={href} className="group/cta mt-1 inline-flex w-fit items-center gap-2 border-b border-volt-ink pb-1.5 text-base font-medium text-volt-ink transition-opacity hover:opacity-75 dark:border-volt dark:text-volt">
              <LocalizedText>{(c) => c.projects.openCase}</LocalizedText>
              <ArrowUpRight className="h-5 w-5 transition-transform duration-200 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" strokeWidth={2} aria-hidden="true" />
            </ViewTransitionLink>
          )}
        </div>

        <div className={`relative md:col-span-6 ${reversed ? "md:order-1" : ""} ${project.slug === "voicenotes" ? "-mt-6 md:-mt-16 lg:-mt-24" : ""}`}>
          {comingSoon && project.webPreview ? (
            <img src={withBase(project.webPreview)} alt={t.projects.webPreview(project.title)} loading="lazy" decoding="async" width={1280} height={800}
              className="w-full rounded-2xl border border-neutral-200 shadow-xl dark:border-neutral-700" />
          ) : comingSoon ? (
            <div role="img" aria-label={t.projects.comingSoonMedia(project.title)} className={`relative mx-auto flex aspect-[9/19] w-40 select-none flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border border-neutral-300 p-4 text-center shadow-xl dark:border-neutral-700 md:w-52 ${style.gradient}`}>
              <Icon className="h-9 w-9 text-neutral-500 dark:text-neutral-400" strokeWidth={1.25} aria-hidden="true" />
              <span className="text-xl font-semibold tracking-[-0.01em] text-gray-900 dark:text-white md:text-2xl">{project.title}</span>
            </div>
          ) : activePreview ? (
            <Suspense fallback={null}>
              <div className="flex min-h-[30rem] flex-col justify-center gap-6">
                <LazyPlatformTabs platforms={project.platforms} activePlatform={activePreview.id} onSelect={setActivePlatform} label={t.projects.choosePlatform(project.title)} localizeStatus={(p, loc) => projectsSummaryByLocale[loc].find(({ slug }) => slug === project.slug)?.platforms.find(({ id }) => id === p)?.status} className="justify-center md:justify-start" />
                <ViewTransitionLink to={href} className={`${MEDIA_LINK} flex min-h-[24rem] items-center justify-center md:min-h-[30rem]`} aria-label={t.projects.openPlatformCaseAria(project.title, activePreview.label)}>
                  <LazyMediaFrame image={activePreview.image} alt={activePreview.alt} style={style} mediaType={activePreview.mediaType} phoneClassName={activePreview.mediaType === "browser" ? "w-full max-w-xl" : "w-44 md:w-64"} />
                </ViewTransitionLink>
              </div>
            </Suspense>
          ) : (
            <ViewTransitionLink to={href} className={MEDIA_LINK} aria-label={t.projects.openCaseAria(project.title)}>
              {project.promo ? <ProjectPromoMedia promo={project.promo} className="w-52 md:w-64 md:left-[8%]" /> : (
                <Suspense fallback={null}><LazyMediaFrame image={project.image} alt={project.media.alt} style={style} phoneClassName={project.media.type === "phone" ? "w-40 md:w-52" : undefined} mediaType={project.media.type} /></Suspense>
              )}
            </ViewTransitionLink>
          )}
        </div>
      </div>
    </article>
  );
};

export default EditorialCard;
