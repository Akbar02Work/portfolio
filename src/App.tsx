import { BrowserRouter, Routes, Route, type To } from "react-router-dom";
import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { PageTransitionProvider } from "@/hooks/usePageTransition";
import { PROJECT_DETAIL_PREFIX, ROUTES } from "@/constants/routes";
import Index from "./pages/Index";
import { ThemeProvider } from "./hooks/useTheme";
import { I18nProvider } from "./i18n/I18nProvider";
import { localizePath, stripLocale } from "./i18n/locales";

const NotFound = lazy(() => import("./pages/NotFound"));
const loadProjectDetail = () => import("./pages/ProjectDetail");
const ProjectDetail = lazy(loadProjectDetail);
const loader = <div className="flex items-center justify-center min-h-screen bg-white dark:bg-slate-950"><Loader2 className="w-8 h-8 animate-spin text-gray-900 dark:text-white" /></div>;

const preloadRoute = (to: To) => {
  const pathname = typeof to === "string" ? to : to.pathname;
  if (pathname && stripLocale(pathname).startsWith(PROJECT_DETAIL_PREFIX)) void loadProjectDetail().catch(() => {});
};

const ClientRouter = ({ children }: { children: ReactNode }) => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
);

export default function App({ router: Router = ClientRouter, detail: Detail }: {
  router?: ComponentType<{ children: ReactNode }>; detail?: ComponentType;
}) {
  useEffect(() => { performance.mark?.("business-ready"); }, []);
  const projectRoute = Detail ? <Detail /> : <Suspense fallback={loader}><ProjectDetail /></Suspense>;
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <Router>
          <I18nProvider>
            <PageTransitionProvider preloadRoute={preloadRoute}>
              <Routes>
                <Route path={ROUTES.HOME} element={<Index />} />
                <Route path={ROUTES.PROJECT_DETAIL} element={projectRoute} />
                <Route path={localizePath(ROUTES.HOME, "ru")} element={<Index />} />
                <Route path={localizePath(ROUTES.PROJECT_DETAIL, "ru")} element={projectRoute} />
                <Route path="*" element={<Suspense fallback={loader}><NotFound /></Suspense>} />
              </Routes>
            </PageTransitionProvider>
          </I18nProvider>
        </Router>
        <SpeedInsights />
      </ErrorBoundary>
    </ThemeProvider>
  );
}
