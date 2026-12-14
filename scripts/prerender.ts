import { glob, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin, PluginOption, ResolvedConfig } from "vite";

export interface PrerenderAlternate { hrefLang: string; path: string }
export interface PrerenderRoute {
  path: string; title: string; description: string; image: string;
  lang?: string; ogLocale?: string; siteName?: string; preloadFonts?: string[];
  alternates?: PrerenderAlternate[];
  preloadImage?: { src: string; type?: string; srcSet?: string; sizes?: string };
  preloadModules?: string[]; themeImage?: { light: string; dark: string }; renderApp?: boolean;
}
interface PrerenderOptions {
  siteUrl: string; routes: PrerenderRoute[]; draftSlugs?: string[];
  app?: { entry: string; plugins: PluginOption[] };
}

const ROOT_ELEMENT = '<div id="root"></div>';
const THEME_INIT_SCRIPT = /<script(\b[^>]*\bsrc="[^"]*\/scripts\/theme-init\.js"[^>]*)>/;
const SEO_META_RE = /\s*<meta\b[^>]*(?:name|property)\s*=\s*["'](?:title|description|og:(?:type|url|title|description|image|site_name|locale)|twitter:(?:card|url|title|description|image))["'][^>]*\/?>(?:\s*)/gi;

export const escapeHtml = (v: string): string =>
  v.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const normalizeSiteUrl = (u: string): string => `${u.replace(/\/+$/, "")}/`;
const resolveSiteUrl = (p: string, base: string): string => new URL(p.replace(/^\//, ""), base).toString();

export const stripRouteSeo = (template: string): string => template
  .replace(/\s*<title\b[^>]*>[\s\S]*?<\/title>\s*/gi, "\n")
  .replace(SEO_META_RE, "\n")
  .replace(/\s*<link\b[^>]*rel\s*=\s*["'](?:canonical|alternate)["'][^>]*\/?>\s*/gi, "\n")
  .replace(/\s*<!-- Route-specific prerendered SEO -->\s*/gi, "\n");

export const validateRoutes = (routes: PrerenderRoute[]): void => {
  const seen = new Set<string>();
  for (const { path: p } of routes) {
    if (!p.startsWith("/") || p.includes("..")) throw new Error(`Invalid prerender route: ${p}`);
    if (p !== "/" && p.endsWith("/")) throw new Error(`Prerender route must not have a trailing slash: ${p}`);
    if (seen.has(p)) throw new Error(`Duplicate prerender route: ${p}`);
    seen.add(p);
  }
};

export const renderRouteHtml = (
  strippedTemplate: string, route: PrerenderRoute, siteUrl: string, moduleHrefs: string[] = [], appHtml?: string,
): string => {
  if (!strippedTemplate.includes("</head>")) throw new Error("Cannot prerender routes: dist/index.html has no </head> tag");
  const base = normalizeSiteUrl(siteUrl);
  const canonical = resolveSiteUrl(route.path, base), image = resolveSiteUrl(route.image, base);
  const meta = (attr: string, key: string, val: string) => `  <meta data-seo="true" ${attr}="${key}" content="${escapeHtml(val)}" />`;
  const tags = [
    "  <!-- Route-specific prerendered SEO -->",
    `  <title>${escapeHtml(route.title)}</title>`,
    meta("name", "title", route.title), meta("name", "description", route.description),
    `  <link data-seo="true" rel="canonical" href="${escapeHtml(canonical)}" />`,
    meta("property", "og:type", "website"), meta("property", "og:url", canonical),
    meta("property", "og:title", route.title), meta("property", "og:description", route.description),
    meta("property", "og:image", image), meta("property", "og:site_name", route.siteName ?? "Akbar Azizov Portfolio"),
    ...(route.ogLocale ? [meta("property", "og:locale", route.ogLocale)] : []),
    ...(route.alternates ?? []).map((a) => `  <link data-seo="true" rel="alternate" hreflang="${escapeHtml(a.hrefLang)}" href="${escapeHtml(resolveSiteUrl(a.path, base))}" />`),
    meta("name", "twitter:card", "summary_large_image"), meta("name", "twitter:url", canonical),
    meta("name", "twitter:title", route.title), meta("name", "twitter:description", route.description), meta("name", "twitter:image", image),
  ].join("\n");

  const p = route.preloadImage;
  const imageHint = p
    ? `\n  <link rel="preload" as="image" fetchpriority="high"${p.srcSet ? "" : ` href="${escapeHtml(p.src)}"`}${p.type ? ` type="${escapeHtml(p.type)}"` : ""}${p.srcSet ? ` imagesrcset="${escapeHtml(p.srcSet)}"` : ""}${p.sizes ? ` imagesizes="${escapeHtml(p.sizes)}"` : ""} />`
    : "";
  const fontHints = (route.preloadFonts ?? []).map((h) => `\n  <link rel="preload" href="${escapeHtml(h)}" as="font" type="font/woff2" crossorigin />`).join("");
  const moduleHint = moduleHrefs.map((h) => `\n  <link rel="modulepreload" href="${escapeHtml(h)}" crossorigin />`).join("");

  let html = strippedTemplate;
  if (route.lang) {
    const safeLang = escapeHtml(route.lang);
    html = /<html\b[^>]*\slang\s*=/i.test(html)
      ? html.replace(/<html\b([^>]*?)\slang\s*=\s*["'][^"']*["']/i, (_, attrs: string) => `<html${attrs} lang="${safeLang}"`)
      : html.replace(/<html\b/i, () => `<html lang="${safeLang}"`);
  }
  if (route.themeImage) {
    const { light, dark } = route.themeImage;
    const next = html.replace(THEME_INIT_SCRIPT, (_, attrs: string) => `<script${attrs} data-preload-light="${escapeHtml(light)}" data-preload-dark="${escapeHtml(dark)}">`);
    if (next === html) throw new Error(`Cannot prerender ${route.path}: no theme-init.js script in dist/index.html`);
    html = next;
  }
  html = html.replace("</head>", () => `${tags}${imageHint}${fontHints}${moduleHint}\n</head>`);
  if (appHtml === undefined) return html;
  if (!html.includes(ROOT_ELEMENT)) throw new Error(`Cannot prerender ${route.path}: no empty ${ROOT_ELEMENT} in dist/index.html`);
  return html.replace(ROOT_ELEMENT, () => `<div id="root">${appHtml}</div>`);
};

const loadAppRenderer = async (config: ResolvedConfig, app: NonNullable<PrerenderOptions["app"]>) => {
  const { build } = await import("vite");
  const outDir = path.join(config.root, "node_modules", ".cache", "prerender-ssr");
  await build({
    configFile: false, root: config.root, base: config.base, mode: config.mode, logLevel: "warn",
    plugins: app.plugins, resolve: { alias: config.resolve.alias }, ssr: { noExternal: true },
    build: { ssr: app.entry, outDir, emptyOutDir: true, minify: false, sourcemap: false, rolldownOptions: { output: { entryFileNames: "entry-server.mjs" } } },
  });
  const mod = (await import(`${pathToFileURL(path.join(outDir, "entry-server.mjs")).href}?t=${Date.now()}`)) as { render: (url: string) => string };
  return { render: mod.render, cleanup: () => rm(outDir, { recursive: true, force: true }) };
};

export const prerenderRoutes = ({ siteUrl, routes, app, draftSlugs = [] }: PrerenderOptions): Plugin => {
  validateRoutes(routes);
  const base = normalizeSiteUrl(siteUrl);
  let resolvedConfig: ResolvedConfig;
  const moduleHrefs = new Map<string, string>();

  return {
    name: "prerender-public-routes", apply: "build",
    configResolved(config) { resolvedConfig = config; },
    writeBundle(_, bundle) {
      for (const e of Object.values(bundle)) if (e.type === "chunk" && e.facadeModuleId) moduleHrefs.set(e.facadeModuleId, `${resolvedConfig.base}${e.fileName}`);
    },
    async closeBundle() {
      const outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      const dsStores: string[] = [];
      for await (const name of glob("**/.DS_Store", { cwd: outDir })) dsStores.push(name);
      await Promise.all([
        ...dsStores.map((n) => rm(path.join(outDir, n), { force: true })),
        ...draftSlugs.map((slug) => rm(path.join(outDir, "projects", slug), { recursive: true, force: true })),
      ]);

      const stripped = stripRouteSeo(await readFile(path.join(outDir, "index.html"), "utf8"));
      const appRoutes = routes.filter((r) => r.renderApp);
      if (appRoutes.length && !app) throw new Error("Prerender routes with renderApp need the app option");
      const appHtml = new Map<string, string>();
      if (appRoutes.length && app) {
        const renderer = await loadAppRenderer(resolvedConfig, app);
        try { for (const r of appRoutes) appHtml.set(r.path, renderer.render(`${resolvedConfig.base}${r.path.slice(1)}`)); }
        finally { await renderer.cleanup(); }
      }

      await Promise.all(routes.map(async (route) => {
        const out = route.path === "/" ? path.join(outDir, "index.html") : path.join(outDir, route.path.slice(1), "index.html");
        const hrefs = (route.preloadModules ?? []).map((m) => {
          const href = moduleHrefs.get(path.resolve(resolvedConfig.root, m));
          if (!href) throw new Error(`Missing preload module for ${route.path}: ${m}`);
          return href;
        });
        await mkdir(path.dirname(out), { recursive: true });
        await writeFile(out, renderRouteHtml(stripped, route, base, hrefs, appHtml.get(route.path)), "utf8");
      }));

      const toUrl = (p: string) => escapeHtml(resolveSiteUrl(p, base));
      const urls = routes.map((r) => [
        "  <url>", `    <loc>${toUrl(r.path)}</loc>`,
        ...(r.alternates ?? []).map((a) => `    <xhtml:link rel="alternate" hreflang="${escapeHtml(a.hrefLang)}" href="${toUrl(a.path)}" />`),
        "  </url>",
      ].join("\n"));
      await writeFile(path.join(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`, "utf8");
      resolvedConfig.logger.info(`prerendered ${routes.length} public routes: ${routes.map((r) => r.path).join(", ")}`);
    },
  };
};
