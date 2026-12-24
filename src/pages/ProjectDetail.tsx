import { lazy, Suspense } from "react";
import { PageSeo } from "@/components/PageSeo";
import { useParams } from "react-router-dom";
import { useScrollMemory } from "@/hooks/useScrollMemory";
import { MainLayout } from "@/components/layout/MainLayout";
import ProjectGallery from "@/components/project/ProjectGallery";
import { ProjectEngineeringNote, ProjectFeaturesSection, ProjectOverviewSection, ProjectStackSection } from "@/components/project/ProjectDetailsSection";
import { VoiceNotesMeasurements } from "@/components/project/VoiceNotesMeasurements";
import { ProjectHeader } from "@/components/project/ProjectHeader";
import { projectsByLocale } from "@/data/projects";
import { useI18n } from "@/i18n/useI18n";

const NotFoundView = lazy(() => import("@/components/NotFoundView").then((m) => ({ default: m.NotFoundView })));

const ProjectDetail = () => {
  const { slug } = useParams<{ slug?: string }>();
  const { t, locale } = useI18n();
  const project = projectsByLocale[locale].find((item) => item.slug === slug);

  useScrollMemory(slug);

  return (
    <MainLayout variant="detail" className="bg-background text-gray-900 dark:text-white" showFooter={Boolean(project)} showBackToTop={Boolean(project)}>
      <PageSeo
        title={project ? t.seo.projectTitle(project.title) : t.seo.projectNotFound}
        description={project ? project.summary : t.seo.defaultDescription}
        image={project?.socialImage || project?.image || undefined}
        noIndex={!project}
      />
      <div data-project-detail data-project={project?.slug}>
        {project ? (
          <>
            <ProjectHeader project={project} />
            <ProjectGallery key={project.slug} project={project} />
            <ProjectOverviewSection project={project} />
            <ProjectEngineeringNote project={project} />
            {import.meta.env.DEV && project.slug === "voicenotes" && <VoiceNotesMeasurements />}
            <ProjectFeaturesSection project={project} />
            <ProjectStackSection project={project} />
          </>
        ) : (
          <Suspense fallback={null}>
            <NotFoundView eyebrow={t.project.notFoundEyebrow} hint={t.project.notFoundHint} actionLabel={t.project.backToProjects} scrollTo="projects" />
          </Suspense>
        )}
      </div>
    </MainLayout>
  );
};

export default ProjectDetail;
