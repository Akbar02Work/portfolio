import { glob, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin, PluginOption, ResolvedConfig } from "vite";

export interface PrerenderAlternate {
  hrefLang: string;
  path: string;
}

export interface PrerenderRoute {
  path: string;
  title: string;
  description: string;
  image: string;
  /** Value for <html lang>; defaults to the template's. */
  lang?: string;
  ogLocale?: string;
  siteName?: string;
  /** Extra font files to preload (e.g. a script-specific subset). */
  preloadFonts?: string[];
  /** hreflang alternates (including this route itself). */
  alternates?: PrerenderAlternate[];
  preloadImage?: { src: string; type?: string; srcSet?: string; sizes?: string };
  /** Source modules to start fetching on direct requests to this route. */
  preloadModules?: string[];
  /**
   * Theme-dependent image to fetch early. The theme is only known to
   * public/scripts/theme-init.js, which receives both URLs and preloads one.
   */
  themeImage?: { light: string; dark: string };
  /** Render the page markup at build time; the client hydrates it. */
  renderApp?: boolean;
}

interface PrerenderOptions {
  siteUrl: string;
  routes: PrerenderRoute[];
  draftSlugs?: string[];
  /** Server entry exporting `render(url): string`, built with these plugins. */
  app?: { entry: string; plugins: PluginOption[] };
}

type RenderApp = (url: string) => string;
const ROOT_ELEMENT = '<div id="root"></div>';
const THEME_INIT_SCRIPT = /<script(\b[^>]*\bsrc="[^"]*\/scripts\/theme-init\.js"[^>]*)>/;

/** Build the server entry into a temporary cache folder and load it. */
const loadAppRenderer = async (
  config: ResolvedConfig,
  app: NonNullable<PrerenderOptions["app"]>
): Promise<{ render: RenderApp; cleanup: () => Promise<void> }> => {
  const { build } = await import("vite");
  const outDir = path.join(config.root, "node_modules", ".cache", "prerender-ssr");
  await build({
    configFile: false,
    root: config.root,
    base: config.base,
    mode: config.mode,
    logLevel: "warn",
    plugins: app.plugins,
    resolve: { alias: config.resolve.alias },
    // Bundle dependencies too: several are CommonJS without named ESM exports.
    ssr: { noExternal: true },
    build: {
      ssr: app.entry,
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      rolldownOptions: { output: { entryFileNames: "entry-server.mjs" } },
    },
  });
  const module = (await import(pathToFileURL(path.join(outDir, "entry-server.mjs")).href)) as {
    render: RenderApp;
  };
  return { render: module.render, cleanup: () => rm(outDir, { recursive: true, force: true }) };
};

const SEO_META_KEYS = [
  "title",
  "description",
  "og:type",
  "og:url",
  "og:title",
  "og:description",
  "og:image",
  "og:site_name",
  "og:locale",
  "twitter:card",
  "twitter:url",
  "twitter:title",
  "twitter:description",
  "twitter:image",
];

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeSiteUrl = (siteUrl: string): string =>
  `${siteUrl.replace(/\/+$/, "")}/`;

const validateRoutes = (routes: PrerenderRoute[]): void => {
  const paths = new Set<string>();

  for (const route of routes) {
    if (!route.path.startsWith("/") || route.path.includes("..")) {
      throw new Error(`Invalid prerender route: ${route.path}`);
    }
    if (route.path !== "/" && route.path.endsWith("/")) {
      throw new Error(`Prerender route must not have a trailing slash: ${route.path}`);
    }
    if (paths.has(route.path)) {
      throw new Error(`Duplicate prerender route: ${route.path}`);
    }
    paths.add(route.path);
  }
};

const renderRouteHtml = (
  template: string,
  route: PrerenderRoute,
  siteUrl: string,
  moduleHrefs: string[] = [],
  appHtml?: string
): string => {
  const canonicalUrl = new URL(route.path, siteUrl).toString();
  const imageUrl = new URL(route.image, siteUrl).toString();
  const metaKeyPattern = SEO_META_KEYS.map(escapeRegExp).join("|");

  const withoutRouteSeo = template
    .replace(/\s*<title\b[^>]*>[\s\S]*?<\/title>\s*/gi, "\n")
    .replace(
      new RegExp(
        `\\s*<meta\\b[^>]*(?:name|property)\\s*=\\s*["'](?:${metaKeyPattern})["'][^>]*\\/?>(?:\\s*)`,
        "gi"
      ),
      "\n"
    )
    .replace(/\s*<link\b[^>]*rel\s*=\s*["'](?:canonical|alternate)["'][^>]*\/?>\s*/gi, "\n")
    .replace(/\s*<!-- Route-specific prerendered SEO -->\s*/gi, "\n");

  const tags = [
    "  <!-- Route-specific prerendered SEO -->",
    `  <title>${escapeHtml(route.title)}</title>`,
    `  <meta name="title" content="${escapeHtml(route.title)}" />`,
    `  <meta name="description" content="${escapeHtml(route.description)}" />`,
    `  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    '  <meta property="og:type" content="website" />',
    `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `  <meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `  <meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `  <meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
    `  <meta property="og:site_name" content="${escapeHtml(route.siteName ?? "Akbar Azizov Portfolio")}" />`,
    ...(route.ogLocale ? [`  <meta property="og:locale" content="${escapeHtml(route.ogLocale)}" />`] : []),
    ...(route.alternates ?? []).map(
      (alternate) =>
        `  <link rel="alternate" hreflang="${escapeHtml(alternate.hrefLang)}" href="${escapeHtml(new URL(alternate.path, siteUrl).toString())}" />`
    ),
    '  <meta name="twitter:card" content="summary_large_image" />',
    `  <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />`,
    `  <meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `  <meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `  <meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
  ].map((tag) => tag.replace(/^ {2}<(meta|link)\b/, '  <$1 data-seo="true"')).join("\n");
  const preload = route.preloadImage;
  // Omit href for responsive hints: older WebKit scanners fetch it in addition to imagesrcset.
  const imageHint = preload ? [
    '\n  <link rel="preload" as="image"',
    preload.srcSet ? "" : ` href="${escapeHtml(preload.src)}"`,
    preload.type ? ` type="${escapeHtml(preload.type)}"` : "",
    preload.srcSet ? ` imagesrcset="${escapeHtml(preload.srcSet)}"` : "",
    preload.sizes ? ` imagesizes="${escapeHtml(preload.sizes)}"` : "",
    " />",
  ].join("") : "";

  if (!withoutRouteSeo.includes("</head>")) {
    throw new Error("Cannot prerender routes: dist/index.html has no </head> tag");
  }

  const fontHints = (route.preloadFonts ?? [])
    .map((href) => `\n  <link rel="preload" href="${escapeHtml(href)}" as="font" type="font/woff2" crossorigin />`)
    .join("");
  const moduleHint = moduleHrefs
    .map((href) => `\n  <link rel="modulepreload" href="${escapeHtml(href)}" crossorigin />`)
    .join("");

  const withLang = route.lang
    ? withoutRouteSeo.replace(/<html\b([^>]*?)\slang\s*=\s*["'][^"']*["']/i, `<html$1 lang="${escapeHtml(route.lang)}"`)
    : withoutRouteSeo;

  const withThemeImage = route.themeImage
    ? withLang.replace(THEME_INIT_SCRIPT, (tag: string, attributes: string) => {
        const image = route.themeImage!;
        return `<script${attributes} data-preload-light="${escapeHtml(image.light)}" data-preload-dark="${escapeHtml(image.dark)}">`;
      })
    : withLang;
  if (route.themeImage && withThemeImage === withLang) {
    throw new Error(`Cannot prerender ${route.path}: no theme-init.js script in dist/index.html`);
  }

  const withHead = withThemeImage.replace("</head>", `${tags}${imageHint}${fontHints}${moduleHint}\n</head>`);
  if (appHtml === undefined) return withHead;
  if (!withHead.includes(ROOT_ELEMENT)) {
    throw new Error(`Cannot prerender ${route.path}: no empty ${ROOT_ELEMENT} in dist/index.html`);
  }
  return withHead.replace(ROOT_ELEMENT, () => `<div id="root">${appHtml}</div>`);
};

const routeOutputPath = (outDir: string, routePath: string): string =>
  routePath === "/"
    ? path.join(outDir, "index.html")
    : path.join(outDir, routePath.slice(1), "index.html");

export const prerenderRoutes = ({ siteUrl, routes, app, draftSlugs = [] }: PrerenderOptions): Plugin => {
  validateRoutes(routes);
  const normalizedSiteUrl = normalizeSiteUrl(siteUrl);
  let resolvedConfig: ResolvedConfig;
  const moduleHrefs = new Map<string, string>();

  return {
    name: "prerender-public-routes",
    apply: "build",
    configResolved(config) {
      resolvedConfig = config;
    },
    writeBundle(_, bundle) {
      for (const entry of Object.values(bundle)) {
        if (entry.type === "chunk" && entry.facadeModuleId) {
          moduleHrefs.set(entry.facadeModuleId, `${resolvedConfig.base}${entry.fileName}`);
        }
      }
    },
    async closeBundle() {
      const outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      for await (const name of glob("**/.DS_Store", { cwd: outDir })) {
        await rm(path.join(outDir, name), { force: true });
      }
      // Vite copies public/ wholesale. Drop only the draft folders in the output.
      for await (const name of glob("projects/*", { cwd: outDir })) {
        if (draftSlugs.includes(path.basename(name))) {
          await rm(path.join(outDir, name), { recursive: true, force: true });
        }
      }
      const template = await readFile(path.join(outDir, "index.html"), "utf8");

      const appRoutes = routes.filter((route) => route.renderApp);
      if (appRoutes.length && !app) {
        throw new Error("Prerender routes with renderApp need the app option");
      }
      const appHtml = new Map<string, string>();
      if (appRoutes.length && app) {
        const renderer = await loadAppRenderer(resolvedConfig, app);
        try {
          for (const route of appRoutes) {
            appHtml.set(route.path, renderer.render(`${resolvedConfig.base}${route.path.slice(1)}`));
          }
        } finally {
          await renderer.cleanup();
        }
      }

      await Promise.all(
        routes.map(async (route) => {
          const outputPath = routeOutputPath(outDir, route.path);
          const routeModuleHrefs = (route.preloadModules ?? []).map((module) => {
            const href = moduleHrefs.get(path.resolve(resolvedConfig.root, module));
            if (!href) throw new Error(`Missing preload module for ${route.path}: ${module}`);
            return href;
          });
          await mkdir(path.dirname(outputPath), { recursive: true });
          await writeFile(
            outputPath,
            renderRouteHtml(template, route, normalizedSiteUrl, routeModuleHrefs, appHtml.get(route.path)),
            "utf8"
          );
        })
      );

      const toUrl = (routePath: string) => escapeHtml(new URL(routePath, normalizedSiteUrl).href);
      const sitemapEntries = [
        ...routes.map((route) =>
          [
            `  <url>`,
            `    <loc>${toUrl(route.path)}</loc>`,
            ...(route.alternates ?? []).map(
              (alternate) =>
                `    <xhtml:link rel="alternate" hreflang="${escapeHtml(alternate.hrefLang)}" href="${toUrl(alternate.path)}" />`
            ),
            `  </url>`,
          ].join("\n")
        ),
      ];
      await writeFile(
        path.join(outDir, "sitemap.xml"),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapEntries.join("\n")}\n</urlset>\n`,
        "utf8"
      );

      resolvedConfig.logger.info(
        `prerendered ${routes.length} public routes: ${routes
          .map((route) => route.path)
          .join(", ")}`
      );
    },
  };
};
