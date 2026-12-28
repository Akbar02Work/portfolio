import { LocalizedText } from "@/components/ui/LocalizedText";
import { AnimatedSection } from "@/components/AnimatedSection";
import EditorialCard from "@/components/project/EditorialCard";
import type { ProjectSummary } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";

export const Projects = ({ projects }: { projects: ProjectSummary[] }) => {
  const { t } = useI18n();
  return (
  <AnimatedSection delay={200}>
    <section id="projects" data-chapter={t.nav.projects} className="pt-24 pb-12 bg-background">
      <div className="max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12">
        <header className="mb-6 md:mb-10">
          <p className="font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 mb-4">
            <LocalizedText scramble>{(copy) => copy.projects.eyebrow}</LocalizedText>
          </p>
          <h2 className="sr-only"><LocalizedText>{(copy) => copy.projects.title}</LocalizedText></h2>
          <p className="max-w-[38ch] text-display-role text-gray-900 dark:text-white">
            <LocalizedText>
              {({ projects }) => (
                <>
                  <span className="block text-balance">{projects.intro}</span>
                  <span className="block text-balance mt-2 sm:mt-0">
                    {projects.introLead}{" "}
                    <span className="text-volt-ink dark:text-volt">{projects.introAccent}</span>
                  </span>
                </>
              )}
            </LocalizedText>
          </p>
        </header>
        <div>
          {projects.map((project, index) => (
            <EditorialCard key={project.slug} project={project} index={index} />
          ))}
        </div>
      </div>
    </section>
  </AnimatedSection>
  );
};
