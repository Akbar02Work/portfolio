import { BrowserRouter, Routes, Route, type To } from "react-router-dom";
import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from "react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { PageLoader } from "@/components/ui/PageLoader";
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
const projectRoute = <Suspense fallback={<PageLoader />}><ProjectDetail /></Suspense>;

const preloadRoute = (to: To) => {
  const pathname = typeof to === "string" ? to : to.pathname;
  if (pathname && stripLocale(pathname).startsWith(PROJECT_DETAIL_PREFIX)) {
    // Load in parallel with the curtain. The route boundary handles failures.
    void loadProjectDetail().catch(() => {});
  }
};

type RouterProps = { children: ReactNode };

const ClientRouter = ({ children }: RouterProps) => (
  <BrowserRouter basename={import.meta.env.BASE_URL}>{children}</BrowserRouter>
);

type AppTreeProps = {
  /** The build-time render passes a StaticRouter. */
  router?: ComponentType<RouterProps>;
};

export const AppTree = ({ router: Router = ClientRouter }: AppTreeProps) => {
  // Parents' effects run after their children's: every hydrated component has mounted.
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
              <Route
                path="*"
                element={
                  <Suspense fallback={<PageLoader />}>
                    <NotFound />
                  </Suspense>
                }
              />
            </Routes>
          </PageTransitionProvider>
          </I18nProvider>
        </Router>
        <SpeedInsights />
      </ErrorBoundary>
    </ThemeProvider>
  );
};

const App = () => <AppTree />;

export default App;
