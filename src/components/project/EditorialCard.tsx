import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowUpRight } from "lucide-react";
import { lazy, Suspense } from "react";
import { projectsSummaryByLocale, type ProjectSummary } from "@/data/projectsSummary";
import { businessAsset, previewSrcSet } from "@/lib/businessAssets";
import { buildProjectUrl } from "@/constants/routes";
import { ProjectPromoMedia } from "@/components/project/ProjectPromoMedia";
import { ViewTransitionLink } from "@/hooks/usePageTransition";
import { useI18n } from "@/i18n/useI18n";

const LazyMediaFrame = lazy(() => import("@/components/project/ProjectMediaFrame"));
const MEDIA_LINK = "relative block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";

const EditorialCard = ({ project, index }: { project: ProjectSummary; index: number }) => {
  const { localize, t } = useI18n();
  const reversed = index % 2 === 1;
  const href = localize(buildProjectUrl(project.slug));

  return (
    <article data-project={project.slug} className="group/card flex min-h-0 flex-col justify-center border-b border-neutral-200 dark:border-neutral-800 py-12 first:pt-6 last:pb-10 md:py-20 md:first:pt-10 md:last:pb-12 last:border-b-0">
      <div className={`grid md:grid-cols-12 gap-12 md:gap-16 ${project.cover ? "items-center" : "items-start"}`}>
        <div className={`flex flex-col gap-6 md:gap-7 md:col-span-6 ${reversed ? "md:order-2" : ""}`}>
          <div className="flex items-center gap-4">
            <span className="font-mono text-base text-volt-ink dark:text-volt">{String(index + 1).padStart(2, "0")}</span>
            <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" aria-hidden="true" />
            <span className="font-mono text-sm text-neutral-500 dark:text-neutral-400">{project.year}</span>
          </div>

          <h3 className="text-[clamp(1.75rem,2.4vw+0.75rem,2.75rem)] leading-[1.15] tracking-[-0.02em] font-bold text-gray-900 dark:text-white">
            <ViewTransitionLink to={href} className="inline-flex items-center gap-2 transition-colors hover:text-volt-ink group-hover/card:text-volt-ink dark:hover:text-volt dark:group-hover/card:text-volt">
              {project.title}
              <ArrowUpRight className="relative top-[0.08em] h-[0.7em] w-[0.7em] shrink-0 opacity-0 -translate-x-1 translate-y-1 transition-all duration-300 group-hover/card:opacity-100 group-hover/card:translate-x-0 group-hover/card:translate-y-0" strokeWidth={2} aria-hidden="true" />
            </ViewTransitionLink>
          </h3>

          {project.leads.en && (
            <p className="text-balance text-2xl lg:text-3xl font-medium tracking-tight text-gray-900 dark:text-white">
              <LocalizedText>{(_, loc) => project.leads[loc]}</LocalizedText>
            </p>
          )}
          <p className="text-body-lg text-gray-600 dark:text-slate-300 max-w-xl">
            <LocalizedText>{(_, loc) => projectsSummaryByLocale[loc].find(({ slug }) => slug === project.slug)?.summary ?? project.summary}</LocalizedText>
          </p>

          <ViewTransitionLink to={href} className="group/cta mt-1 inline-flex w-fit items-center gap-2 border-b border-volt-ink pb-1.5 text-base font-medium text-volt-ink transition-opacity hover:opacity-75 dark:border-volt dark:text-volt">
            <LocalizedText>{(c) => c.projects.openCase}</LocalizedText>
            <ArrowUpRight className="h-5 w-5 transition-transform duration-200 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" strokeWidth={2} aria-hidden="true" />
          </ViewTransitionLink>
        </div>

        <div className={`relative md:col-span-6 ${reversed ? "md:order-1" : ""} ${project.slug === "voicenotes" ? "-mt-6 md:-mt-16 lg:-mt-24" : ""}`}>
          <ViewTransitionLink to={href} className={MEDIA_LINK} aria-label={t.projects.openCaseAria(project.title)}>
            {project.promo ? <ProjectPromoMedia promo={project.promo} sizes="auto, (min-width: 1440px) min(18vw, 416px), (min-width: 768px) 256px, 208px" className="w-52 md:w-64 md:left-[8%]" /> : project.cover ? (
              <img src={businessAsset(project.cover)} srcSet={previewSrcSet(project.cover)}
                sizes="auto, (min-width: 1440px) min(45vw, 1220px), (min-width: 1376px) 608px, (min-width: 1024px) calc(50vw - 80px), (min-width: 768px) calc(50vw - 64px), (min-width: 640px) calc(100vw - 64px), calc(100vw - 48px)"
                alt={project.media.alt} loading="lazy" decoding="async" width={1280} height={800}
                className="w-full rounded-2xl border border-neutral-200 shadow-xl dark:border-neutral-700" />
            ) : (
              <Suspense fallback={null}><LazyMediaFrame image={project.image} alt={project.media.alt} phoneClassName="w-40 md:w-52" /></Suspense>
            )}
          </ViewTransitionLink>
        </div>
      </div>
    </article>
  );
};

export default EditorialCard;
