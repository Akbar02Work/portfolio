import { withBase } from "@/lib/urls";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { ArrowLeft, ArrowUpRight, Globe } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { getLocalizedProject, type Project } from "@/data/projects";
import { isAllowedExternalUrl } from "@/lib/externalLinks";
import { sanitizeUrl } from "@/lib/urlSanitizer";
import { ViewTransitionLink } from "@/hooks/usePageTransition";
import { useI18n } from "@/i18n/useI18n";
import { ProjectPlatformTabs } from "@/components/project/ProjectPlatformTabs";
import type { ProjectPlatformId } from "@/data/projectCatalog";

/** Google Play mark (2022, public domain via Wikimedia Commons), drawn in the current
    text colour; the four segments keep their shape through different opacities. */
const GooglePlayIcon = () => (
    <svg viewBox="0 0 29 32" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
        <path opacity="0.55" d="M13.54 15.28.12 29.34a3.66 3.66 0 0 0 5.33 2.16l15.1-8.6Z" />
        <path opacity="0.8" d="m27.11 12.89-6.53-3.74-7.35 6.45 7.38 7.28 6.48-3.7a3.54 3.54 0 0 0 1.5-4.79 3.62 3.62 0 0 0-1.5-1.5z" />
        <path d="M.12 2.66a3.57 3.57 0 0 0-.12.92v24.84a3.57 3.57 0 0 0 .12.92L14 15.64Z" />
        <path opacity="0.7" d="m13.64 16 6.94-6.85L5.5.51A3.73 3.73 0 0 0 3.63 0 3.64 3.64 0 0 0 .12 2.65Z" />
    </svg>
);

/** GitHub mark from Simple Icons (CC0). */
const GitHubIcon = () => (
    <svg viewBox="0 0 24 24" className="h-[1.125rem] w-[1.125rem] shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
);

const safeExternalHref = (url: string | null | undefined) => {
    const sanitized = url ? sanitizeUrl(url) : null;
    return sanitized && isAllowedExternalUrl(sanitized) ? sanitized : null;
};

const linkButton =
    "group inline-flex h-11 items-center gap-2.5 rounded-full px-5 text-[0.9375rem] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";

const ExternalArrow = () => (
    <ArrowUpRight
        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        strokeWidth={2}
        aria-hidden="true"
    />
);

/** Until the listing exists (`null`), a grey, non-interactive badge. */
const GooglePlayButton = ({ url }: { url: string | null }) => {
    const { t } = useI18n();
    const href = safeExternalHref(url);

    if (!href) {
        return (
            <span
                role="note"
                aria-label={t.project.googlePlaySoonAria}
                className={`${linkButton} cursor-default select-none border border-neutral-200 text-neutral-400 dark:border-neutral-800 dark:text-neutral-500`}
            >
                <GooglePlayIcon />
                <span aria-hidden="true">{t.project.googlePlay}</span>
            </span>
        );
    }

    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${linkButton} border border-gray-300 text-gray-900 hover:border-volt-ink hover:text-volt-ink dark:border-slate-600 dark:text-slate-200 dark:hover:border-volt dark:hover:text-volt`}
        >
            <GooglePlayIcon />
            {t.project.googlePlay}
            <ExternalArrow />
        </a>
    );
};

type ProjectHeaderProps = {
    project: Project;
    activePlatform?: ProjectPlatformId;
    onPlatformChange?: (platform: ProjectPlatformId) => void;
};

export const ProjectHeader = ({ project, activePlatform, onPlatformChange }: ProjectHeaderProps) => {
    const { t, localize } = useI18n();
    const projectHref = safeExternalHref(project.links.website ?? project.links.github);
    const hasStore = project.links.googlePlay !== undefined;

    return (
        <header className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pt-10 md:pt-14 pb-12 md:pb-16">
            <div className="grid grid-cols-2 items-start gap-x-4 gap-y-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] sm:gap-6">
                <ViewTransitionLink
                    to={localize(ROUTES.HOME)}
                    state={{ scrollTo: "projects" }}
                    className="group inline-flex items-center gap-2 justify-self-start pt-2 font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 transition-colors hover:text-volt-ink dark:text-neutral-400 dark:hover:text-volt"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-1" strokeWidth={2} />
                    <span className="hidden sm:inline"><LocalizedText>{copy => copy.project.back}</LocalizedText></span>
                    <span className="sm:hidden"><LocalizedText>{copy => copy.project.backShort}</LocalizedText></span>
                </ViewTransitionLink>

                <div className="order-3 col-span-2 min-w-0 text-center sm:order-none sm:col-span-1">
                    {project.slug === "voicenotes" && (
                      <img src={withBase("/projects/voicenotes/icon.svg")} alt="" width={72} height={72} className="mx-auto mb-4 size-14 rounded-full md:size-[4.5rem]" />
                    )}
                    <h1 className="text-heading-1 text-gray-900 dark:text-white">
                        <LocalizedText>{(_, locale) => getLocalizedProject(project, locale).title}</LocalizedText>
                    </h1>
                    {project.platforms.length > 0 && activePlatform && onPlatformChange ? (
                        <ProjectPlatformTabs
                            platforms={project.platforms}
                            activePlatform={activePlatform}
                            onSelect={onPlatformChange}
                            label={t.projects.choosePlatform(project.title)}
                            className="mt-5 justify-center"
                            showStatus={false}
                        />
                    ) : null}
                    <p className="text-body-lg text-gray-600 dark:text-slate-300 mt-4 max-w-xl mx-auto">
                        <LocalizedText>{(_, locale) => getLocalizedProject(project, locale).summary}</LocalizedText>
                    </p>
                    {(projectHref || hasStore) && (
                        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                            {projectHref && (
                                <a
                                    href={projectHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`${linkButton} bg-gray-900 text-white hover:bg-volt-ink dark:bg-white dark:text-gray-900 dark:hover:bg-volt`}
                                >
                                    {project.links.website ? <Globe className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" /> : <GitHubIcon />}
                                    <LocalizedText>{copy => project.links.website ? copy.project.website : "GitHub"}</LocalizedText>
                                    <ExternalArrow />
                                </a>
                            )}
                            {hasStore && <GooglePlayButton url={project.links.googlePlay ?? null} />}
                        </div>
                    )}
                </div>

                {/* Keeps the title centred against the back link. */}
                <span className="justify-self-end" aria-hidden="true" />
            </div>
        </header>
    );
};
