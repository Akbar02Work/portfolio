import { defineConfig, loadEnv, normalizePath, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import postcss from "postcss";
import path from "path";
import { projectsSummaryByLocale } from "./src/data/projectsSummary.ts";
import { projectsCatalogByLocale } from "./src/data/projectCatalog.ts";
import { SITE_URL } from "./src/data/siteMetadata.ts";
import { HTML_LANG, LOCALES, OG_IMAGE, OG_LOCALE, localizePath, type Locale } from "./src/i18n/locales.ts";
import { messages } from "./src/i18n/messages.ts";
import { HERO_PORTRAIT_SIZES, heroPortraitSrcSet } from "./src/data/heroPortrait.ts";
import { prerenderRoutes, type PrerenderRoute } from "./scripts/prerender.ts";
import vercelConfig from "./vercel.json" with { type: "json" };

// These public styles bypass Vite's CSS pipeline. Drop explanatory comments
// in the release copy only, before the files are fingerprinted.
const creativeStyles = (): Plugin => {
  let dir: string;
  return {
    name: "creative-release-styles",
    apply: "build",
    configResolved(config) { dir = path.resolve(config.root, config.build.outDir, "creative/css"); },
    writeBundle() {
      for (const file of readdirSync(dir)) {
        if (!file.endsWith(".css")) continue;
        const source = path.join(dir, file);
        const root = postcss.parse(readFileSync(source, "utf8"), { from: source });
        root.walkComments((comment) => {
          if (!/^!|@license|@preserve|copyright/i.test(comment.text)) comment.remove();
        });
        writeFileSync(source, root.toString());
      }
    },
  };
};

const creativePages = new Map([
  ["en.html", "index.html"], ["lumingo.en.html", "lumingo.html"], ["voicenotes.en.html", "voicenotes.html"],
]);

function englishCreativePage(dir: string, page: string) {
  // Nested project URLs still load their assets relative to /creative/.
  const base = page === "index.html" ? "" : '<base href="../">';
  return readFileSync(path.join(dir, page), "utf8")
    .replace('<html lang="ru"><head>', '<html lang="en"><head>' + base)
    .replace(/<title data-en="([^"]*)">[^<]*/, "<title>$1")
    .replace(/(content|href)="[^"]*" data-en="([^"]*)"/g, '$1="$2"')
    .replace('href="#logo"', 'href="voicenotes/en#logo"')
    .replace(/href="(lumingo|voicenotes)"/g, 'href="$1/en"')
    .replace(/href="\.\/(?=#|")/g, 'href="en');
}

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
    const page = rewrite && creativePages.get(path.basename(rewrite.destination));
    if (page && "moduleGraph" in server) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(englishCreativePage(path.join(server.config.publicDir, "creative"), page));
      return;
    }
    if (rewrite) req.url = withBase(rewrite.destination) + url.search;
    next();
  });
}

const creativePreviews = (): Plugin => {
  let out = "";
  return {
    name: "creative-previews",
    apply: "build",
    configResolved(config) { out = path.resolve(config.root, config.build.outDir, "creative"); },
    closeBundle() {
      for (const [english, page] of creativePages) {
        writeFileSync(path.join(out, english), englishCreativePage(out, page));
      }
    },
  };
};

const alternatesFor = (neutralPath: string) => [
  ...LOCALES.map((locale) => ({ hrefLang: HTML_LANG[locale], path: localizePath(neutralPath, locale) })),
  { hrefLang: "x-default", path: localizePath(neutralPath, "en") },
];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL ? env.VITE_BASE_URL.replace(/\/?$/, "/") : "/";
  const withRouteBase = (url: string) => `${base}${url.replace(/^\//, "")}`;
  const dataDir = normalizePath(path.resolve(import.meta.dirname, "src/data"));

  const localeFields = (locale: Locale, neutralPath: string) => ({
    path: localizePath(neutralPath, locale),
    preloadFonts: locale === "ru" ? [withRouteBase("/fonts/Geist-cyrillic.woff2"), withRouteBase("/fonts/GeistMono-cyrillic.woff2")] : undefined,
    lang: HTML_LANG[locale],
    ogLocale: OG_LOCALE[locale],
    siteName: messages[locale].seo.siteName,
    alternates: alternatesFor(neutralPath),
  });

  const routes: PrerenderRoute[] = LOCALES.flatMap((locale): PrerenderRoute[] => [
    {
      ...localeFields(locale, "/"),
      title: messages[locale].seo.homeTitle,
      description: messages[locale].seo.homeDescription,
      image: OG_IMAGE[locale],
      renderApp: true,
      preloadImage: { src: `${base}avatar.webp`, type: "image/webp", srcSet: heroPortraitSrcSet("webp", base), sizes: HERO_PORTRAIT_SIZES },
    },
    ...projectsCatalogByLocale[locale].map((project): PrerenderRoute => ({
      ...localeFields(locale, `/projects/${project.slug}`),
      title: messages[locale].seo.projectTitle(project.title),
      description: project.description,
      image: project.socialImage || project.coverImage || OG_IMAGE[locale],
      preloadModules: ["src/pages/ProjectDetail.tsx", ...(project.promo ? ["src/components/project/PromoPlayer.tsx"] : [])],
      themeImage: project.promo ? { light: withRouteBase(project.promo.light.poster), dark: withRouteBase(project.promo.dark.poster) } : undefined,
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
    server: { host: env.VITE_DEV_HOST || "127.0.0.1", port: Number(env.VITE_DEV_PORT) || 1618, strictPort: true, hmr: { overlay: false } },
    plugins: [
      react(),
      projectSummaryPlugin,
      creativeStyles(),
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
      creativePreviews(),
      prerenderRoutes({
        siteUrl: SITE_URL,
        routes,
        app: { entry: "src/entry-server.tsx", plugins: [react(), projectSummaryPlugin] },
      }),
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
