import { withBase } from "@/lib/urls";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import type { ProjectStyle } from "@/constants/projectStyles";
import {
    projectsSummaryByLocale,
    type ComingSoonCard,
    type ProjectSummary,
} from "@/data/projectsSummary";
import type { ProjectPlatformId } from "@/data/projectCatalog";
import { buildProjectUrl } from "@/constants/routes";
import ProjectCardMedia from "@/components/project/ProjectCardMedia";
import ComingSoonMedia from "@/components/project/ComingSoonMedia";
import { ViewTransitionLink } from "@/hooks/usePageTransition";
import { useI18n } from "@/i18n/useI18n";

interface EditorialCardProps {
    project: ProjectSummary | ComingSoonCard;
    index: number;
    reversed?: boolean;
    style: ProjectStyle;
}

const EditorialCard = ({ project, index, reversed = false, style }: EditorialCardProps) => {
    const { localize, t } = useI18n();
    const number = String(index + 1).padStart(2, "0");
    const comingSoon = "descriptions" in project;
    const firstPlatform = comingSoon ? undefined : project.platformPreviews[0];
    const [activePlatform, setActivePlatform] = useState<ProjectPlatformId>(
        firstPlatform?.id ?? "android"
    );
    const isSinglePhone = comingSoon || (!firstPlatform && project.media.type === "phone");
    const href = localize(buildProjectUrl(
        project.slug,
        firstPlatform ? activePlatform : undefined
    ));

    return (
        <article data-project={project.slug} className={`group/card flex min-h-0 flex-col justify-center border-b border-neutral-200 dark:border-neutral-800 py-12 first:pt-6 last:pb-10 md:py-20 md:first:pt-10 md:last:pb-12 last:border-b-0 ${isSinglePhone ? "" : "md:min-h-[72svh]"}`}>
            <div className={`grid md:grid-cols-12 gap-12 md:gap-16 ${isSinglePhone ? "items-start" : "items-center"}`}>
                {/* Text block */}
                <div className={`flex flex-col gap-6 md:gap-7 md:col-span-6 ${reversed ? "md:order-2" : ""}`}>
                    <div className="flex items-center gap-4">
                        <span className="font-mono text-base text-volt-ink dark:text-volt">{number}</span>
                        <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" aria-hidden="true" />
                        <span className="font-mono text-sm text-neutral-500 dark:text-neutral-400">{project.year}</span>
                    </div>

                    <h3 className="text-[clamp(1.75rem,2.4vw+0.75rem,2.75rem)] leading-[1.15] tracking-[-0.02em] font-bold text-gray-900 dark:text-white">
                        {comingSoon ? project.title : (
                        <ViewTransitionLink
                            to={href}
                            className="inline-flex items-center gap-2 transition-colors hover:text-volt-ink group-hover/card:text-volt-ink dark:hover:text-volt dark:group-hover/card:text-volt"
                        >
                            {project.slug === "voicenotes" && (
                              <span aria-hidden="true" className="size-[1.05em] shrink-0 rounded-full bg-cover" style={{ backgroundImage: `url(${withBase("/projects/voicenotes/icon.svg")})` }} />
                            )}
                            {project.title}
                            <ArrowUpRight
                                className="relative top-[0.08em] h-[0.7em] w-[0.7em] shrink-0 opacity-0 -translate-x-1 translate-y-1 transition-all duration-300 group-hover/card:opacity-100 group-hover/card:translate-x-0 group-hover/card:translate-y-0"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        </ViewTransitionLink>
                        )}
                    </h3>

                    <p className="text-body-lg md:text-[1.375rem] leading-[1.75] text-gray-600 dark:text-slate-300 max-w-xl">
                        <LocalizedText>{(_, locale) => {
                            if (comingSoon) return project.descriptions[locale];
                            const card = projectsSummaryByLocale[locale].find(({ slug }) => slug === project.slug);
                            return card?.platformPreviews.find(({ id }) => id === activePlatform)?.summary
                                ?? card?.summary ?? project.summary;
                        }}</LocalizedText>
                    </p>

                    {comingSoon ? (
                        <p className="mt-1 inline-flex w-fit items-center gap-2.5 rounded-full border border-neutral-300 px-4 py-2 font-mono text-caption uppercase tracking-[0.14em] text-neutral-600 dark:border-neutral-700 dark:text-neutral-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-volt-ink animate-pulse motion-reduce:animate-none dark:bg-volt" aria-hidden="true" />
                            {t.projects.comingSoon}
                        </p>
                    ) : (
                    <ViewTransitionLink
                        to={href}
                        className="group/cta mt-1 inline-flex w-fit items-center gap-2 border-b border-volt-ink pb-1.5 text-base font-medium text-volt-ink transition-opacity hover:opacity-75 dark:border-volt dark:text-volt"
                    >
                        <LocalizedText>{copy => copy.projects.openCase}</LocalizedText>
                        <ArrowUpRight
                            className="h-5 w-5 transition-transform duration-200 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                    </ViewTransitionLink>
                    )}
                </div>

                {/* Media block */}
                <div className={`relative md:col-span-6 ${reversed ? "md:order-1" : ""}`}>
                    {comingSoon ? (
                        <ComingSoonMedia project={project} style={style} />
                    ) : (
                        <ProjectCardMedia
                            project={project}
                            style={style}
                            href={href}
                            activePlatform={activePlatform}
                            onPlatformChange={setActivePlatform}
                        />
                    )}
                </div>
            </div>
        </article>
    );
};

export default EditorialCard;
