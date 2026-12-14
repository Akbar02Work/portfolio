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
import { finishHydration } from "./lib/hydration";

const NotFound = lazy(() => import("./pages/NotFound"));
const loadProjectDetail = () => import("./pages/ProjectDetail");
const ProjectDetail = lazy(loadProjectDetail);
const loader = <div className="flex items-center justify-center min-h-screen bg-white dark:bg-slate-950"><Loader2 className="w-8 h-8 animate-spin text-gray-900 dark:text-white" /></div>;
const projectRoute = <Suspense fallback={loader}><ProjectDetail /></Suspense>;

const preloadRoute = (to: To) => {
  const pathname = typeof to === "string" ? to : to.pathname;
  if (pathname && stripLocale(pathname).startsWith(PROJECT_DETAIL_PREFIX)) void loadProjectDetail().catch(() => {});
};

const ClientRouter = ({ children }: { children: ReactNode }) => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
);

export const AppTree = ({ router: Router = ClientRouter }: { router?: ComponentType<{ children: ReactNode }> }) => {
  useEffect(finishHydration, []);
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
};

export default function App() { return <AppTree />; }
