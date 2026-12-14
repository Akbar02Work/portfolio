import { lazy, Suspense, useEffect } from "react";
import { PageSeo } from "@/components/PageSeo";
import { useParams, useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import ProjectGallery from "@/components/project/ProjectGallery";
import { ProjectEngineeringNote, ProjectFeaturesSection, ProjectOverviewSection, ProjectStackSection } from "@/components/project/ProjectDetailsSection";
import { VoiceNotesMeasurements } from "@/components/project/VoiceNotesMeasurements";
import { ProjectHeader } from "@/components/project/ProjectHeader";
import { fallbackProjectStyle, projectStylesBySlug } from "@/constants/projectStyles";
import { allProjectsByLocale, projectsByLocale, resolveProjectPlatform } from "@/data/projects";
import { useI18n } from "@/i18n/useI18n";
import type { ProjectPlatformId } from "@/data/projectCatalog";

const NotFoundView = lazy(() => import("@/components/NotFoundView").then((m) => ({ default: m.NotFoundView })));

const ProjectDetail = () => {
  const { slug } = useParams<{ slug?: string }>();
  const { t, locale } = useI18n();
  const projects = projectsByLocale[locale];
  const [searchParams, setSearchParams] = useSearchParams();
  const projectIndex = projects.findIndex((p) => p.slug === slug);
  const projectData = projectIndex >= 0
    ? projects[projectIndex]
    : import.meta.env.DEV && searchParams.get("preview") === "1"
      ? allProjectsByLocale[locale].find((p) => p.slug === slug)
      : undefined;
  const requested = searchParams.get("platform");
  const activePlatform = projectData?.platforms.find((p) => p.id === requested)?.id ?? projectData?.platforms[0]?.id;
  const projectView = projectData ? resolveProjectPlatform(projectData, activePlatform) : undefined;
  const style = (projectData && projectStylesBySlug[projectData.slug]) || fallbackProjectStyle;

  useEffect(() => { window.scrollTo(0, 0); }, [slug]);

  const selectPlatform = (platform: ProjectPlatformId) => {
    const next = new URLSearchParams(searchParams);
    next.set("platform", platform);
    setSearchParams(next);
  };

  return (
    <MainLayout variant="detail" className="bg-background text-gray-900 dark:text-white" showFooter={Boolean(projectView)} showBackToTop={Boolean(projectView)}>
      <PageSeo
        title={projectView ? t.seo.projectTitle(projectView.title) : t.seo.projectNotFound}
        description={projectView ? projectView.summary : t.seo.defaultDescription}
        image={projectView?.socialImage || projectView?.image || undefined}
        noIndex={projectIndex < 0}
      />
      <div data-project-detail data-project={projectData?.slug}>
        {projectData && projectView ? (
          <>
            <ProjectHeader project={projectView} activePlatform={activePlatform} onPlatformChange={selectPlatform} />
            <ProjectGallery project={projectData} style={style} activePlatform={activePlatform} />
            <ProjectOverviewSection project={projectView} />
            <ProjectEngineeringNote project={projectView} />
            {import.meta.env.DEV && projectView.slug === "voicenotes" && <VoiceNotesMeasurements />}
            <ProjectFeaturesSection project={projectView} />
            <ProjectStackSection project={projectView} />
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
