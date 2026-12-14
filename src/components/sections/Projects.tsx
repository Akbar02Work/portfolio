import { LocalizedText } from "@/components/ui/LocalizedText";
import { AnimatedSection } from "@/components/AnimatedSection";
import EditorialCard from "@/components/project/EditorialCard";
import { fallbackProjectStyle, projectStylesBySlug } from "@/constants/projectStyles";
import type { ComingSoonCard, ProjectSummary } from "@/data/projectsSummary";

export const Projects = ({ projects, comingSoon = [] }: { projects: ProjectSummary[]; comingSoon?: ComingSoonCard[] }) => (
  <AnimatedSection delay={200}>
    <section id="projects" className="pt-24 pb-12 bg-background">
      <div className="max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12">
        <header className="mb-6 md:mb-10">
          <p className="font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 mb-4">
            <LocalizedText scramble>{(copy) => copy.projects.eyebrow}</LocalizedText>
          </p>
          <h2 className="sr-only"><LocalizedText>{(copy) => copy.projects.title}</LocalizedText></h2>
          <p className="max-w-[35ch] text-display-role text-balance text-gray-900 dark:text-white">
            <LocalizedText>{(copy) => copy.projects.intro}</LocalizedText>
          </p>
        </header>
        <div>
          {[...projects, ...comingSoon].map((project, index) => (
            <EditorialCard key={project.id} project={project} index={index} reversed={index % 2 === 1} style={projectStylesBySlug[project.slug] ?? fallbackProjectStyle} />
          ))}
        </div>
      </div>
    </section>
  </AnimatedSection>
);
