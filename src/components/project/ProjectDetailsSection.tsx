import { Fragment, type ReactNode } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { architectureBySlug, type ArchitectureNode } from "@/data/architecture";
import { getLocalizedProject, type Project } from "@/data/projects";
import type { PlatformStack } from "@/data/projectCatalog";
import type { Locale } from "@/i18n/locales";
import type { Messages } from "@/i18n/messages";
import { useI18n } from "@/i18n/useI18n";

const SECTION = "max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pb-12 md:pb-16";
const RULE = "border-t border-neutral-200 dark:border-neutral-800 pt-12 md:pt-16";

/** The name is what the scrollbar tells here (public/door/rail.js). */
const Chapter = ({ name, children }: { name: (copy: Messages) => string; children: ReactNode }) => (
  <section data-chapter={name(useI18n().t)} className={SECTION}>{children}</section>
);

const SectionLabel = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center gap-4 mb-6">
    <span className="inline-block h-px w-8 shrink-0 bg-volt-ink dark:bg-volt" aria-hidden="true" />
    <h2 className="text-heading-2 text-gray-900 dark:text-white">{children}</h2>
  </div>
);

const ArchNode = ({ node, translate, accent = false }: { node: ArchitectureNode; translate: (l: Locale) => ArchitectureNode | undefined; accent?: boolean }) => (
  <div className={`rounded-xl border bg-background px-4 py-3.5 ${accent ? "border-volt-ink/40 dark:border-volt/40" : "border-neutral-200 dark:border-neutral-800"}`}>
    <p className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-volt-ink dark:text-volt"><LocalizedText>{(_, l) => (translate(l) ?? node).step}</LocalizedText></p>
    <p className="mt-1.5 text-[0.9375rem] font-semibold leading-snug text-gray-900 dark:text-white"><LocalizedText>{(_, l) => (translate(l) ?? node).title}</LocalizedText></p>
    <p className="mt-1 text-body-sm leading-snug text-gray-500 dark:text-slate-400"><LocalizedText>{(_, l) => (translate(l) ?? node).detail}</LocalizedText></p>
  </div>
);

export const ProjectEngineeringNote = ({ project }: { project: Project }) => {
  const { locale } = useI18n();
  if (!project.engineeringNote?.trim()) return null;
  const diagram = architectureBySlug[project.slug]?.[locale];
  const stages = diagram ? [
    ...diagram.before.map((node, index) => ({ kind: "node" as const, node, group: "before" as const, index })),
    { kind: "fork" as const },
    ...diagram.after.map((node, index) => ({ kind: "node" as const, node, group: "after" as const, index })),
  ] : [];

  return (
    <Chapter name={(c) => c.project.engineeringNote}>
      <div className={RULE}>
        <SectionLabel><LocalizedText>{(c) => c.project.engineeringNote}</LocalizedText></SectionLabel>
        {diagram && (
          <figure aria-label={diagram.label} className="mb-10 md:mb-12">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch lg:gap-3">
              {stages.map((st, i) => (
                <Fragment key={i}>
                  {i > 0 && (
                    <div aria-hidden="true" className="flex items-center justify-center text-neutral-400 dark:text-neutral-600">
                      <ArrowDown className="h-4 w-4 lg:hidden" strokeWidth={1.75} /><ArrowRight className="hidden h-4 w-4 lg:block" strokeWidth={1.75} />
                    </div>
                  )}
                  {st.kind === "node" ? (
                    <div className="lg:flex-1 lg:self-center">
                      <ArchNode node={st.node} translate={(l) => architectureBySlug[project.slug]?.[l][st.group][st.index]} />
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 lg:flex-[1.15]">
                      {diagram.branches.map((branch, bi) => (
                        <Fragment key={bi}>
                          {bi > 0 && <p className="text-center font-mono text-[0.625rem] uppercase tracking-[0.16em] text-neutral-400 dark:text-neutral-500"><LocalizedText>{(_, l) => architectureBySlug[project.slug]?.[l].branchJoiner}</LocalizedText></p>}
                          <ArchNode node={branch} translate={(l) => architectureBySlug[project.slug]?.[l].branches[bi]} accent />
                        </Fragment>
                      ))}
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
            <figcaption className="sr-only">{diagram.label}</figcaption>
          </figure>
        )}
        <p className="max-w-3xl text-body-lg leading-relaxed text-gray-600 dark:text-slate-300"><LocalizedText>{(_, l) => getLocalizedProject(project, l).engineeringNote}</LocalizedText></p>
      </div>
    </Chapter>
  );
};

export const ProjectOverviewSection = ({ project }: { project: Project }) => (
  <Chapter name={(c) => c.project.overview}>
    <div className={`${RULE} grid grid-cols-1 md:grid-cols-2 md:gap-0`}>
      <div className="md:pr-12 lg:pr-14 pb-12 md:pb-0">
        <SectionLabel><LocalizedText>{(c) => c.project.overview}</LocalizedText></SectionLabel>
        <p className="text-body-lg font-light text-gray-600 dark:text-gray-400 max-w-[65ch]"><LocalizedText>{(_, l) => getLocalizedProject(project, l).overview}</LocalizedText></p>
      </div>
      <div className="md:pl-12 lg:pl-14 pt-12 md:pt-0 border-t md:border-t-0 md:border-l border-neutral-200 dark:border-neutral-800">
        <SectionLabel><LocalizedText>{(c) => c.project.challenge}</LocalizedText></SectionLabel>
        <p className="text-body-lg font-light text-gray-600 dark:text-gray-400 max-w-[65ch]"><LocalizedText>{(_, l) => getLocalizedProject(project, l).challenge}</LocalizedText></p>
      </div>
    </div>
  </Chapter>
);

export const ProjectFeaturesSection = ({ project }: { project: Project }) => (
  !project.features.length ? null : (
    <Chapter name={(c) => c.project.keyFeatures}>
      <div className={RULE}>
        <SectionLabel><LocalizedText>{(c) => c.project.keyFeatures}</LocalizedText></SectionLabel>
        <ol className="list-none mt-8 grid grid-cols-1 overflow-hidden rounded-2xl border border-neutral-200 bg-background dark:border-neutral-800 sm:grid-cols-2">
          {project.features.map((f, i) => (
            <li key={i} className="flex flex-col border-dotted border-neutral-300 p-6 transition-colors duration-300 hover:bg-neutral-50 motion-reduce:transition-none dark:border-neutral-700 dark:hover:bg-white/[0.03] max-sm:[&:nth-child(n+2)]:border-t sm:[&:nth-child(n+3)]:border-t sm:[&:nth-child(even)]:border-l sm:[&:last-child:nth-child(odd)]:col-span-2 md:p-8 lg:p-10">
              <h3 className="text-[clamp(1.125rem,0.7vw+0.95rem,1.5rem)] font-semibold leading-snug tracking-[-0.02em] text-gray-900 dark:text-white"><LocalizedText>{(_, l) => getLocalizedProject(project, l).features[i]?.title}</LocalizedText></h3>
              {f.description?.trim() && <p className="mt-3 max-w-[52ch] text-body-base text-gray-500 dark:text-slate-400"><LocalizedText>{(_, l) => getLocalizedProject(project, l).features[i]?.description}</LocalizedText></p>}
            </li>
          ))}
        </ol>
      </div>
    </Chapter>
  )
);

const roleOf = (name: string, copy: Messages) =>
  (copy.project.stackRoles as Record<string, string>)[name] ?? copy.project.stackRoleFallback;

const PlatformStacks = ({ platforms }: { platforms: PlatformStack[] }) => (
  <div className="mt-8 grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-3 lg:gap-x-12">
    {platforms.map(({ platform, status, stack }) => (
      <div key={platform}>
        <div className="flex items-baseline justify-between gap-x-3 gap-y-1 pb-4 md:max-lg:flex-col">
          <h3 className="text-heading-3 text-gray-900 dark:text-white">{platform}</h3>
          <p className="text-right font-mono text-caption text-neutral-500 dark:text-neutral-400 md:max-lg:text-left"><LocalizedText>{(c) => c.project.platformStatus[status]}</LocalizedText></p>
        </div>
        <dl>
          {stack.map((tech) => (
            <div key={tech} className="flex items-baseline justify-between gap-4 border-t border-neutral-200 py-3 dark:border-neutral-800">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-volt-ink dark:text-volt"><LocalizedText>{(c) => roleOf(tech, c)}</LocalizedText></dt>
              <dd className="text-right text-[clamp(1rem,0.5vw+0.875rem,1.125rem)] font-semibold leading-tight tracking-[-0.015em] text-gray-900 dark:text-white">{tech}</dd>
            </div>
          ))}
        </dl>
      </div>
    ))}
  </div>
);

export const ProjectStackSection = ({ project }: { project: Project }) => {
  const { t } = useI18n();
  const groups: Array<{ key: string; items: string[] }> = [];
  for (const tech of project.technologies) {
    const name = tech.split(" · ")[0] ?? tech, role = roleOf(name, t);
    const existing = groups.find((g) => roleOf(g.key, t) === role);
    if (existing) existing.items.push(tech); else groups.push({ key: name, items: [tech] });
  }
  if (!groups.length && !project.platforms.length) return null;
  return (
    <Chapter name={(c) => c.project.stack}>
      <div className={RULE}>
        <SectionLabel><LocalizedText>{(c) => c.project.stack}</LocalizedText></SectionLabel>
        {project.platforms.length > 0 ? <PlatformStacks platforms={project.platforms} /> : <dl className="mt-8 grid grid-cols-2 gap-x-6 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-4">
          {groups.map((g) => (
            <div key={g.key} className="border-t border-neutral-200 pb-8 pt-4 dark:border-neutral-800">
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-volt-ink dark:text-volt"><LocalizedText>{(c) => roleOf(g.key, c)}</LocalizedText></dt>
              {g.items.map((tech) => <dd key={tech} className="mt-2.5 text-[clamp(1rem,0.5vw+0.875rem,1.125rem)] font-semibold leading-tight tracking-[-0.015em] text-gray-900 dark:text-white">{tech}</dd>)}
            </div>
          ))}
        </dl>}
      </div>
    </Chapter>
  );
};
