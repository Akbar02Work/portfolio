import { businessAssets } from "./scripts/business-assets.ts";
import { defineConfig, loadEnv, normalizePath, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { readFileSync } from "node:fs";
import path from "path";
import { projectsSummaryByLocale } from "./src/data/projectsSummary.ts";
import { projectsCatalogByLocale } from "./src/data/projectCatalog.ts";
import { SITE_URL } from "./src/data/siteMetadata.ts";
import { LOCALES, OG_IMAGE, localizePath, type Locale } from "./src/i18n/locales.ts";
import { messages } from "./src/i18n/messages.ts";
import { HERO_PORTRAIT_SIZES, heroPortraitSrcSet } from "./src/data/heroPortrait.ts";
import { prerenderRoutes, type PrerenderRoute } from "./scripts/prerender.ts";
import { ENGLISH, englishPage, releaseCreative } from "./scripts/creative-pages.mjs";
import vercelConfig from "./vercel.json" with { type: "json" };

function configureCreativeRoutes(server: ViteDevServer | PreviewServer) {
  const isCreativePath = (rule: { source: string }) => rule.source === "/creative" || rule.source.startsWith("/creative/");
  const withBase = (route: string) => `${server.config.base}${route.slice(1)}`;
  const redirects = vercelConfig.redirects.filter(isCreativePath);
  const rewrites = new Map(vercelConfig.rewrites.filter(isCreativePath).map((rule) => [withBase(rule.source), rule]));

  server.middlewares.use((req, res, next) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const redirect = redirects.find((rule) => withBase(rule.source) === url.pathname &&
      (!rule.has || rule.has.every(({ key, value }) => url.searchParams.get(key) === value)));
    if (redirect) {
      res.writeHead(redirect.permanent ? 308 : 307, { Location: withBase(redirect.destination) + url.search });
      res.end();
      return;
    }

    const rewrite = rewrites.get(url.pathname);
    const page = rewrite && ENGLISH.get(path.basename(rewrite.destination));
    if (page && "moduleGraph" in server) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(englishPage(readFileSync(path.join(server.config.publicDir, "creative", page), "utf8"), page));
      return;
    }
    if (rewrite) req.url = withBase(rewrite.destination) + url.search;
    next();
  });
}

const creativeRelease = (): Plugin => {
  let dist = "", base = "/";
  return {
    name: "creative-release",
    apply: "build",
    configResolved(config) { dist = path.resolve(config.root, config.build.outDir); base = config.base; },
    // After the pages of Business are written: they share the door.
    closeBundle: { order: "post", sequential: true, async handler() { await releaseCreative(dist, base); } },
  };
};

export default defineConfig(async ({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL ? env.VITE_BASE_URL.replace(/\/?$/, "/") : "/";
  const withRouteBase = (url: string) => `${base}${url.replace(/^\//, "")}`;
  const assets = command === "build" ? await businessAssets() : undefined;
  const assetUrl = (url: string) => withRouteBase(assets?.urls[url.replace(/^\//, "").split("?")[0]] ?? url);
  const dataDir = normalizePath(path.resolve(import.meta.dirname, "src/data"));

  const localeFields = (locale: Locale, neutralPath: string) => ({
    path: localizePath(neutralPath, locale),
    // Both translations size the project header. A late Cyrillic font moves even the English carousel.
    preloadFonts: locale === "ru" || neutralPath !== "/" ? [assetUrl("/fonts/Geist-cyrillic.woff2")] : undefined,
    lang: locale,
    siteName: messages[locale].seo.siteName,
  });

  const routes: PrerenderRoute[] = LOCALES.flatMap((locale): PrerenderRoute[] => [
    {
      ...localeFields(locale, "/"),
      title: messages[locale].seo.homeTitle,
      description: messages[locale].seo.homeDescription,
      image: OG_IMAGE[locale],
      preloadImage: { src: assetUrl("creative/img/portrait-780.avif"), type: "image/avif", srcSet: heroPortraitSrcSet("avif", assetUrl), sizes: HERO_PORTRAIT_SIZES },
    },
    ...projectsCatalogByLocale[locale].map((project): PrerenderRoute => ({
      ...localeFields(locale, `/projects/${project.slug}`),
      title: messages[locale].seo.projectTitle(project.title),
      description: project.description,
      image: project.socialImage || project.coverImage || OG_IMAGE[locale],
      preloadModules: ["src/pages/ProjectDetail.tsx", ...(project.promo ? ["src/components/project/PromoPlayer.tsx"] : [])],
      themeImage: project.promo ? { light: assetUrl(project.promo.light.poster), dark: assetUrl(project.promo.dark.poster) } : undefined,
    })),
  ]);

  // Keep full case details out of the home page bundle.
  const projectSummaryPlugin: Plugin = {
    name: "project-summaries",
    apply: "build",
    load(id) {
      const cleanId = id.split("?")[0];
      if (cleanId === `${dataDir}/projectsSummary.ts`) {
        return `export const projectsSummaryByLocale = ${JSON.stringify(projectsSummaryByLocale)};`;
      }
    },
  };

  return {
    base,
    define: assets ? { __BUSINESS_ASSETS__: JSON.stringify({ urls: assets.urls, srcSets: assets.srcSets }) } : {},
    experimental: {
      renderBuiltUrl(file: string, { type }: { type: string }) {
        if (type === "public" && assets?.urls[file]) return assetUrl(file);
      },
    },
    server: { host: env.VITE_DEV_HOST || "127.0.0.1", port: Number(env.VITE_DEV_PORT) || 1618, strictPort: true, hmr: { overlay: false } },
    plugins: [
      assets?.plugin,
      react(),
      projectSummaryPlugin,
      {
        name: "static-version-dev-routes",
        apply: "serve",
        configurePreviewServer: configureCreativeRoutes,
        configureServer(server: ViteDevServer) {
          configureCreativeRoutes(server);
          server.middlewares.use((req, res, next) => {
            const url = new URL(req.url ?? "/", "http://localhost");
            const archivePath = `${server.config.base}old`;
            if (url.pathname === archivePath) { res.writeHead(307, { Location: `${archivePath}/${url.search}` }); res.end(); return; }
            if (url.pathname.startsWith(`${archivePath}/`)) {
              const archiveRoute = url.pathname.slice(archivePath.length);
              if (/^\/(easter|projects)\/?$/.test(archiveRoute)) {
                const notFound = readFileSync(path.join(server.config.publicDir, "404.html"));
                res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
                res.end(notFound);
                return;
              }
              if (archiveRoute === "/" || /^\/projects\/[^/]+\/?$/.test(archiveRoute)) {
                req.url = `${archivePath}/index.html${url.search}`;
              }
            }
            next();
          });
        },
      },
      prerenderRoutes({
        siteUrl: new URL(base, SITE_URL).href,
        routes,
        app: { entry: "src/entry-server.tsx", plugins: [react(), projectSummaryPlugin] },
      }),
      creativeRelease(),
      ...(process.env.ANALYZE === "true" ? [visualizer({ filename: "dist/stats.html", gzipSize: true, brotliSize: true, open: false, template: "treemap" })] : []),
    ],
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
    build: {
      sourcemap: mode !== "production" || env.VITE_SOURCEMAP === "true",
      reportCompressedSize: true,
      rolldownOptions: { output: { minify: { compress: { dropConsole: true, dropDebugger: true } } } },
    },
  };
});
