import { defineConfig, loadEnv, normalizePath, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";
import { comingSoon, projectsSummaryByLocale } from "./src/data/projectsSummary.ts";
import { projectsCatalog, publicProjectsCatalogByLocale } from "./src/data/projectCatalog.ts";
import { SITE_URL } from "./src/data/siteMetadata.ts";
import { HTML_LANG, LOCALES, OG_IMAGE, OG_LOCALE, localizePath, type Locale } from "./src/i18n/locales.ts";
import { messages } from "./src/i18n/messages.ts";
import { HERO_PORTRAIT_SIZES, heroPortraitSrcSet } from "./src/data/heroPortrait.ts";
import { prerenderRoutes, type PrerenderRoute } from "./scripts/prerender.ts";

const alternatesFor = (neutralPath: string) => [
  ...LOCALES.map((locale) => ({ hrefLang: HTML_LANG[locale], path: localizePath(neutralPath, locale) })),
  { hrefLang: "x-default", path: localizePath(neutralPath, "en") },
];

const localeRouteFields = (locale: Locale, neutralPath: string) => ({
  path: localizePath(neutralPath, locale),
  preloadFonts: locale === "ru" ? ["/fonts/Geist-cyrillic.woff2", "/fonts/GeistMono-cyrillic.woff2"] : undefined,
  lang: HTML_LANG[locale],
  ogLocale: OG_LOCALE[locale],
  siteName: messages[locale].seo.siteName,
  alternates: alternatesFor(neutralPath),
});

const publicRoutes: PrerenderRoute[] = LOCALES.flatMap((locale): PrerenderRoute[] => [
  {
    ...localeRouteFields(locale, "/"),
    title: messages[locale].seo.homeTitle,
    description: messages[locale].seo.homeDescription,
    image: OG_IMAGE[locale],
  },
  ...publicProjectsCatalogByLocale[locale].map(
    (project): PrerenderRoute => ({
      ...localeRouteFields(locale, `/projects/${project.slug}`),
      title: messages[locale].seo.projectTitle(project.title),
      description: project.description,
      image: project.socialImage || project.coverImage || OG_IMAGE[locale],
      // The promo opens the gallery: its player module and poster are the first paint.
      preloadModules: [
        "src/pages/ProjectDetail.tsx",
        ...(project.promo ? ["src/components/project/PromoPlayer.tsx"] : []),
      ],
      themeImage: project.promo
        ? { light: project.promo.light.poster, dark: project.promo.dark.poster }
        : undefined,
    })
  ),
]);

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL ? env.VITE_BASE_URL.replace(/\/?$/, "/") : "/";
  const dataDir = normalizePath(path.resolve(import.meta.dirname, "src/data"));
  const devHost = env.VITE_DEV_HOST || "127.0.0.1";
  const isProd = mode === "production";
  const sourcemap = !isProd || env.VITE_SOURCEMAP === "true";
  const shouldAnalyze = process.env.ANALYZE === "true";
  const devPort = Number(env.VITE_DEV_PORT) || 5173;
  const routes = publicRoutes.map((route): PrerenderRoute => {
    if (route.path === "/" || route.path === localizePath("/", "ru")) {
      return {
        ...route,
        renderApp: true,
        preloadImage: {
          src: `${base}avatar.webp`,
          type: "image/webp",
          srcSet: heroPortraitSrcSet("webp", base),
          sizes: HERO_PORTRAIT_SIZES,
        },
      };
    }
    if (route.themeImage) {
      const withRouteBase = (url: string) => `${base}${url.replace(/^\//, "")}`;
      return {
        ...route,
        themeImage: { light: withRouteBase(route.themeImage.light), dark: withRouteBase(route.themeImage.dark) },
      };
    }
    return route;
  });

  return {
    base,
    server: {
      host: devHost,
      port: devPort,
      strictPort: true,
      hmr: {
        overlay: false,
      },
    },
    plugins: [
      react(),
      {
        // Emit just card data on home. The lazy detail route gets published cases only.
        // Dev and the build-time renderer use the same source modules directly.
        name: "public-project-data",
        apply: "build",
        load(id) {
          if (id === `${dataDir}/projectsSummary.ts`) {
            return [
              `export const projectsSummaryByLocale = ${JSON.stringify(projectsSummaryByLocale)};`,
              `export const comingSoon = ${JSON.stringify(comingSoon)};`,
            ].join("\n");
          }
          if (id === `${dataDir}/projectCatalog.ts`) {
            return `export const projectsCatalogByLocale = ${JSON.stringify(publicProjectsCatalogByLocale)};`;
          }
        },
      },
      {
        name: "old-archive-dev-routes",
        apply: "serve",
        configureServer(server: ViteDevServer) {
          server.middlewares.use((req, res, next) => {
            const url = new URL(req.url ?? "/", "http://localhost");
            const archivePath = `${server.config.base}old`;
            if (url.pathname === archivePath) {
              res.writeHead(307, { Location: `${archivePath}/${url.search}` });
              res.end();
              return;
            }
            if (
              url.pathname === `${archivePath}/` ||
              url.pathname === `${archivePath}/projects` ||
              url.pathname.startsWith(`${archivePath}/projects/`) ||
              url.pathname === `${archivePath}/easter`
            ) {
              req.url = `${archivePath}/index.html${url.search}`;
            }
            next();
          });
        },
      },
      prerenderRoutes({
        siteUrl: SITE_URL,
        draftSlugs: projectsCatalog.filter(({ published }) => !published).map(({ slug }) => slug),
        routes,
        app: { entry: "src/entry-server.tsx", plugins: [react()] },
      }),
      ...(shouldAnalyze
        ? [
            visualizer({
              filename: "dist/stats.html",
              gzipSize: true,
              brotliSize: true,
              open: false,
              template: "treemap",
            }),
          ]
        : []),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      sourcemap,
      reportCompressedSize: true,
      rolldownOptions: {
        output: {
          minify: {
            compress: {
              dropConsole: true,
              dropDebugger: true,
            },
          },
        },
      },
    },
  };
});
