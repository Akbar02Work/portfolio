import { glob, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin, PluginOption, ResolvedConfig } from "vite";
import { LOCALES } from "../src/i18n/locales.ts";
import { creativePages } from "./creative-pages.mjs";
import { alternatesFor, pageTags, siteLink, type PageMetadata } from "../src/lib/seo.ts";

export interface PrerenderRoute extends PageMetadata {
  preloadFonts?: string[];
  preloadImage?: { src: string; type?: string; srcSet?: string; sizes?: string };
  preloadModules?: string[]; themeImage?: { light: string; dark: string };
}
interface PrerenderOptions {
  siteUrl: string; routes: PrerenderRoute[];
  app: { entry: string; plugins: PluginOption[] };
}

const ROOT_ELEMENT = '<div id="root"></div>';
const THEME_INIT_SCRIPT = /<script(\b[^>]*\bsrc="[^"]*\/theme-init(?:-[\w-]{8})?\.js"[^>]*)>/;
export const escapeHtml = (v: string): string =>
  v.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export const stripRouteSeo = (template: string): string => template
  .replace(/\s*<title\b[^>]*>[\s\S]*?<\/title>/gi, "")
  .replace(/\s*<(?:link|meta)\b[^>]*\bdata-seo\b[^>]*>/gi, "");

const validateRoutes = (routes: PrerenderRoute[]): void => {
  const seen = new Set<string>();
  for (const { path: p } of routes) {
    if (!p.startsWith("/") || p.includes("..")) throw new Error(`Invalid prerender route: ${p}`);
    if (p !== "/" && p.endsWith("/")) throw new Error(`Prerender route must not have a trailing slash: ${p}`);
    if (seen.has(p)) throw new Error(`Duplicate prerender route: ${p}`);
    seen.add(p);
  }
};

export const renderRouteHtml = (
  strippedTemplate: string, route: PrerenderRoute, siteUrl: string, moduleHrefs: string[], appHtml: string,
): string => {
  if (!strippedTemplate.includes("</head>")) throw new Error("Cannot prerender routes: dist/index.html has no </head> tag");
  const tags = [
    `  <title>${escapeHtml(route.title)}</title>`,
    ...pageTags(route, siteUrl).map(([tag, attrs]) => {
      const fields = Object.entries(attrs).map(([k, v]) => `${k}="${escapeHtml(v)}"`);
      return `  <${tag} data-seo="true" ${fields.join(" ")} />`;
    }),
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
  // The text and portrait can paint before hydration. Keep the application download
  // out of their way, and let the browser discover both fonts together.
  html = html.replace('<script type="module"', '<script type="module" fetchpriority="low"');
  const theme = html.match(THEME_INIT_SCRIPT), poster = route.themeImage;
  if (poster && !theme) throw new Error(`Cannot prerender ${route.path}: no theme-init.js script in dist/index.html`);
  const firstScript = theme?.[0] ?? "</head>";
  const init = poster && theme ? `<script${theme[1]} data-preload-light="${escapeHtml(poster.light)}" data-preload-dark="${escapeHtml(poster.dark)}">` : firstScript;
  html = html.replace(firstScript, () => `${fontHints}${imageHint}\n  ${init}`);
  html = html.replace("</head>", () => `${tags}${moduleHint}\n</head>`);
  if (!html.includes(ROOT_ELEMENT)) throw new Error(`Cannot prerender ${route.path}: no empty ${ROOT_ELEMENT} in dist/index.html`);
  return html.replace(ROOT_ELEMENT, () => `<div id="root">${appHtml}</div>`);
};

const loadAppRenderer = async (config: ResolvedConfig, app: PrerenderOptions["app"]) => {
  const { build } = await import("vite");
  const outDir = path.join(config.root, "node_modules", ".cache", "prerender-ssr");
  await build({
    configFile: false, root: config.root, base: config.base, mode: config.mode, logLevel: "warn",
    plugins: app.plugins, define: config.define, resolve: { alias: config.resolve.alias }, ssr: { noExternal: true },
    build: { ssr: app.entry, outDir, emptyOutDir: true, minify: false, sourcemap: false, rolldownOptions: { output: { entryFileNames: "entry-server.mjs" } } },
  });
  const mod = (await import(`${pathToFileURL(path.join(outDir, "entry-server.mjs")).href}?t=${Date.now()}`)) as { render: (url: string) => string };
  return { render: mod.render, cleanup: () => rm(outDir, { recursive: true, force: true }) };
};

export const prerenderRoutes = ({ siteUrl, routes, app }: PrerenderOptions): Plugin => {
  validateRoutes(routes);
  let resolvedConfig: ResolvedConfig;
  const moduleHrefs = new Map<string, string[]>();

  return {
    name: "prerender-public-routes", apply: "build",
    configResolved(config) { resolvedConfig = config; },
    writeBundle(_, bundle) {
      // Fetch shared imports alongside the route, without a second network round trip.
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.facadeModuleId) continue;
        const shared = chunk.imports.filter((name) => {
          const dependency = bundle[name];
          return dependency?.type === "chunk" && !dependency.isEntry;
        });
        moduleHrefs.set(chunk.facadeModuleId, [chunk.fileName, ...shared].map((name) => resolvedConfig.base + name));
      }
    },
    async closeBundle() {
      const outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      for await (const name of glob("**/.DS_Store", { cwd: outDir })) {
        await rm(path.join(outDir, name), { force: true });
      }

      const stripped = stripRouteSeo(await readFile(path.join(outDir, "index.html"), "utf8"));
      const renderer = await loadAppRenderer(resolvedConfig, app);
      try {
        await Promise.all(routes.map(async (route) => {
          const out = path.join(outDir, route.path.slice(1), "index.html");
          const hrefs = (route.preloadModules ?? []).flatMap((m) => {
            const href = moduleHrefs.get(path.resolve(resolvedConfig.root, m));
            if (!href) throw new Error(`Missing preload module for ${route.path}: ${m}`);
            return href;
          });
          await mkdir(path.dirname(out), { recursive: true });
          const body = renderer.render(resolvedConfig.base + route.path.slice(1));
          await writeFile(out, renderRouteHtml(stripped, route, siteUrl, [...new Set(hrefs)], body), "utf8");
        }));
      } finally { await renderer.cleanup(); }

      const toUrl = (p: string) => escapeHtml(siteLink(p, siteUrl));
      const business = routes.filter((r) => !r.noIndex);
      const pages = [...business.map((r) => ({ path: r.path, alternates: alternatesFor(r.path) })), ...creativePages];
      const urls = pages.map((r) => [
        "  <url>", `    <loc>${toUrl(r.path)}</loc>`,
        ...r.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${escapeHtml(a.hrefLang)}" href="${toUrl(a.path)}" />`),
        "  </url>",
      ].join("\n"));
      await writeFile(path.join(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`, "utf8");
      const guide = [
        "# Akbar Azizov",
        "",
        "> Android engineer and founder of Lumingo. The Business portfolio covers engineering decisions. Creative offers interactive demos of the same projects.",
        "",
        ...LOCALES.flatMap((lang) => [
          lang === "en" ? "## Portfolio and case studies" : "## Портфолио и проекты",
          "",
          ...business.filter((r) => r.lang === lang).map((r) => `- [${r.title}](${siteLink(r.path, siteUrl)}): ${r.description}`),
          "",
        ]),
        "## Interactive demos",
        "",
        ...creativePages.map((r) => `- [${r.name} (${r.lang.toUpperCase()})](${siteLink(r.path, siteUrl)})`),
        "",
      ];
      await writeFile(path.join(outDir, "llms.txt"), guide.join("\n"), "utf8");
      resolvedConfig.logger.info(`prerendered ${routes.length} public routes: ${routes.map((r) => r.path).join(", ")}`);
    },
  };
};
