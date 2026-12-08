import type { ProjectStyle } from "@/constants/projectStyles";
import type { ProjectSummary } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";

type ComingSoonMediaProps = {
  project: ProjectSummary;
  style: ProjectStyle;
};

/** A still phone-sized cover for an unreleased project: no screenshots, no link. */
const ComingSoonMedia = ({ project, style }: ComingSoonMediaProps) => {
  const { t } = useI18n();
  const Icon = style.icon;
  const platforms = project.platforms.map(({ label }) => label).join(" · ");

  return (
    <div
      role="img"
      aria-label={t.projects.comingSoonMedia(project.title)}
      className={`relative mx-auto flex aspect-[9/19] w-40 select-none flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl border border-neutral-300 p-4 text-center shadow-xl dark:border-neutral-700 md:w-52 ${style.gradient}`}
    >
      <Icon className="h-9 w-9 text-neutral-500 dark:text-neutral-400" strokeWidth={1.25} aria-hidden="true" />
      <span className="text-xl font-semibold tracking-[-0.01em] text-gray-900 dark:text-white md:text-2xl">
        {project.title}
      </span>
      {platforms && (
        <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400">
          {platforms}
        </span>
      )}
    </div>
  );
};

export default ComingSoonMedia;
