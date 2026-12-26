import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PageSeo } from "@/components/PageSeo";
import { Hero } from "@/components/sections/Hero";
import { TechStack } from "@/components/sections/TechStack";
import { About } from "@/components/sections/About";
import { Projects } from "@/components/sections/Projects";
import { MainLayout } from "@/components/layout/MainLayout";
import { projectsSummaryByLocale } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";
import { useReloadScroll } from "@/hooks/useReloadScroll";
import { useScrollMemory } from "@/hooks/useScrollMemory";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

const Index = () => {
  useReloadScroll();
  useScrollMemory();
  const location = useLocation();
  const navigate = useNavigate();
  const { locale } = useI18n();

  useIsomorphicLayoutEffect(() => {
    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (!scrollTo) return;
    if (scrollTo === "home") window.scrollTo(0, 0);
    // From a project back to the projects: to the card it was opened from, if the visitor came that way.
    else if (scrollTo !== "projects" || !window.portfolioPlace?.back(scrollTo)) document.getElementById(scrollTo)?.scrollIntoView({ behavior: "instant" });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload") return;
    let frame = 0;
    const onFirstWheel = (e: WheelEvent) => {
      if (!e.deltaY || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.querySelector("dialog[open], [role=dialog]")) return;
      window.removeEventListener("wheel", onFirstWheel);
      const before = window.scrollY;
      const mult = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1;
      frame = requestAnimationFrame(() => {
        if (!e.defaultPrevented && Math.abs(window.scrollY - before) < 1) window.scrollBy({ top: e.deltaY * mult, behavior: "auto" });
      });
    };
    window.addEventListener("wheel", onFirstWheel, { passive: true });
    return () => { window.removeEventListener("wheel", onFirstWheel); cancelAnimationFrame(frame); };
  }, []);

  return (
    <MainLayout variant="home" className="bg-background text-gray-900 dark:text-slate-100 antialiased overflow-x-clip font-sans">
      <PageSeo />
      <Hero />
      <TechStack />
      <Projects projects={projectsSummaryByLocale[locale]} />
      <About />
    </MainLayout>
  );
};

export default Index;
