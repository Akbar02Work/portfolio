import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { PageSeo } from "@/components/PageSeo";
import { Hero } from "@/components/sections/Hero";
import { TechStack } from "@/components/sections/TechStack";
import { About } from "@/components/sections/About";
import { Projects } from "@/components/sections/Projects";
import { MainLayout } from "@/components/layout/MainLayout";
import { comingSoon, projectsSummaryByLocale } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";
import { useReloadScroll } from "@/hooks/useReloadScroll";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

const Index = () => {
  useReloadScroll();
  const location = useLocation();
  const navigate = useNavigate();
  const { locale } = useI18n();

  useIsomorphicLayoutEffect(() => {
    const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo;
    if (!scrollTo) return;
    if (scrollTo === "home") window.scrollTo(0, 0);
    else document.getElementById(scrollTo)?.scrollIntoView({ behavior: "instant" });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload") return;
    const onFirstWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      window.removeEventListener("wheel", onFirstWheel);
      const before = window.scrollY;
      const mult = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1;
      requestAnimationFrame(() => { if (Math.abs(window.scrollY - before) < 1) window.scrollBy({ top: e.deltaY * mult, behavior: "auto" }); });
    };
    window.addEventListener("wheel", onFirstWheel, { passive: true });
    return () => window.removeEventListener("wheel", onFirstWheel);
  }, []);

  return (
    <MainLayout variant="home" className="bg-background text-gray-900 dark:text-slate-100 antialiased overflow-x-clip font-sans">
      <PageSeo />
      <Hero />
      <TechStack />
      <Projects projects={projectsSummaryByLocale[locale]} comingSoon={comingSoon} />
      <About />
    </MainLayout>
  );
};

export default Index;
