/** Release Creative in both languages with localized discovery metadata and versioned assets. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import postcss from "postcss";
import { minify } from "vite";
import { rolldown } from "rolldown";
import { projectsCatalogByLocale } from "../src/data/projectCatalog.ts";
import { SITE_URL } from "../src/data/siteMetadata.ts";
import { siteLink } from "../src/lib/seo.ts";
import { structuredData } from "../src/lib/structuredData.ts";
import { translate, untranslated } from "../public/creative/js/en.js";

export const ENGLISH = new Map([
  ["en.html", "index.html"], ["lumingo.en.html", "lumingo.html"], ["voicenotes.en.html", "voicenotes.html"],
]);

export const creativePages = [...ENGLISH].flatMap(([english, russian]) => {
  const slug = russian === "index.html" ? "" : path.basename(russian, ".html");
  const name = projectsCatalogByLocale.en.find((item) => item.slug === slug)?.title ?? "Creative";
  const ru = "/creative/" + slug, en = ru + (slug ? "/en" : "en");
  const alternates = [{ hrefLang: "ru", path: ru }, { hrefLang: "en", path: en }, { hrefLang: "x-default", path: en }];
  return [
    { file: russian, lang: "ru", path: ru, slug, name, alternates },
    { file: english, lang: "en", path: en, slug, name, alternates },
  ];
});

function discoveryTags(html, page, base) {
  const { document } = new JSDOM(html.split("</head>", 1)[0]).window;
  const canonical = document.querySelector('link[rel="canonical"]').href;
  if (canonical !== SITE_URL + page.path) throw new Error(`Unexpected canonical for ${page.file}: ${canonical}`);
  const project = projectsCatalogByLocale[page.lang].find((item) => item.slug === page.slug);
  if (page.slug && !project) throw new Error(`Missing project for ${page.file}`);
  const description = document.querySelector('meta[name="description"]').content;
  const data = structuredData({ ...page, title: document.title, description, project }, base);
  const links = page.alternates.map(({ hrefLang, path }) =>
    `<link rel="alternate" hreflang="${hrefLang}" href="${siteLink(path, base)}">`).join("");
  return html.replaceAll(SITE_URL + "/creative/", base + "creative/")
    .replace("</head>", () => `${links}<link rel="describedby" href="${new URL(base).pathname}llms.txt"><script type="application/ld+json">${data}</script></head>`);
}

/** The English page made of the Russian one. */
export function englishPage(html, page) {
  const dom = new JSDOM(html), { document } = dom.window;
  document.documentElement.lang = "en";
  for (const el of document.querySelectorAll("[data-en]")) {
    const text = el.getAttribute("data-en");
    el.removeAttribute("data-en");
    if (el.localName === "title") el.textContent = text;
    else el.setAttribute(el.localName === "link" ? "href" : "content", text);
  }
  untranslated.clear();
  translate(document);
  if (untranslated.size) throw new Error(`No English in public/creative/js/en.js for ${page}: ${[...untranslated].join(" | ")}`);
  for (const a of document.querySelectorAll("a[href]")) {
    const href = a.getAttribute("href");
    if (/^(lumingo|voicenotes)$/.test(href)) a.setAttribute("href", `${href}/en`);
    else if (/^\.\/(#|$)/.test(href)) a.setAttribute("href", `en${href.slice(2)}`);
    else if (/^\.\.\/ru(\/|$)/.test(href)) a.setAttribute("href", href.replace(/^\.\.\/ru\/?/, "../"));
  }
  if (page !== "index.html") { // the address is one step deeper, everything still loads relative to /creative/
    for (const a of document.querySelectorAll('a[href^="#"]')) a.setAttribute("href", `${path.basename(page, ".html")}/en${a.getAttribute("href")}`);
    const base = document.createElement("base"); base.setAttribute("href", "../"); document.head.prepend(base);
  }
  return dom.serialize();
}

const imports = (code) => [...code.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([\w-]+\.js)["']/g)].map((m) => m[1]);
/** Everything a page imports at once, so that no module waits for another one to name it. */
function graph(entries, sources) {
  const seen = new Set(), visit = (name) => { if (seen.has(name) || !sources.has(name)) return; seen.add(name); imports(sources.get(name)).forEach(visit); };
  entries.forEach(visit);
  return seen;
}

const RELATIVE_URL = /url\((["']?)(?!data:|#|\/|https?:)([^"')]+)\1\)/g;
/** Moves the styles from /creative/css or /door to a folder of the same depth under /assets: what they point at stays where it is. */
const moveStyle = (css, from) => css.replace(RELATIVE_URL, (_, quote, url) => `url(${quote}../../..${path.posix.join(from, url)}${quote})`);

/** What a style points at after the move, from the site root, and what a module names beside itself:
 *  imports, `import()` and `new URL("./…", import.meta.url)` of the worker. Those load late, so a wrong name would only show in the browser. */
const pointed = (css, from) => [...css.matchAll(RELATIVE_URL)].map((m) => path.posix.join(from, m[2].replace(/[?#].*/, "")));
export const neighbours = (code) => [...new Set([...code.matchAll(/["'`]\.\/([\w-]+\.js)["'`]/g)].map((m) => m[1]))];
/** An address of the folders that the release removes, left outside the versioned one. */
export const STRAY = /(?<!assets\/creative-[0-9a-f]{10}\/)\b(?:js|css|door)\/[\w-]+\.(?:js|css)\b/;
const checkReleasePaths = (page, html) => {
  const match = STRAY.exec(html);
  if (match) throw new Error(`${page}: ${match[0]} is not in the release`);
};

// The deterministic scene needs only the triangle counts, in draw order.
async function townLayout(dir) {
  const { build } = await import(pathToFileURL(path.join(dir, "town-build.js")).href);
  const { parts } = build();
  const names = parts.map((p) => p.name);
  if (new Set(names).size !== names.length) throw Error("Duplicate town chunk name");
  const counts = [];
  for (const kind of ["solid", "quiet", "edge", "line"]) for (let level = 0; level < 3; level++) {
    for (const part of parts) counts.push(part[kind][level][1] / 3);
  }
  return { names, counts };
}

// Bundle the helper graph once. Keep page entries, independently recoverable
// scenes, worker and public module exports addressable by their original names.
async function modules(dir) {
  const entries = ["core", "lang", "en", "menu", "home", "fan", "body", "voice", "app", "trace", "foot", "inside",
    "lumingo", "town", "town-plan", "town-lesson", "town-build", "town-work", "demo", "house", "flow"];
  const input = entries.filter((id) => existsSync(path.join(dir, id + ".js"))).map((id) => path.join(dir, id + ".js"));
  // Imports of other entries must keep the same URL as the corresponding script tag.
  // A generated facade would otherwise let a consumer bypass a failed entry.
  const bundle = await rolldown({
    transform: { define: { "import.meta.townLayout": JSON.stringify(await townLayout(dir)) } },
    input, external: entries.map((id) => `./${id}.js`),
    preserveEntrySignatures: "strict", makeAbsoluteExternalsRelative: false,
  });
  try {
    const { output } = await bundle.generate({
      format: "es", minify: true, entryFileNames: "[name].js", chunkFileNames: "shared-[name].js",
      codeSplitting: { groups: [
        { name: "ui", test: /\/(screens|theme|motion)\.js$/ },
        { name: "geometry", test: /\/town-(kit|print)\.js$/ },
      ] },
    });
    return new Map(output.map((chunk) => [chunk.fileName, chunk.code]));
  } finally {
    await bundle.close();
  }
}

// Only local, monochrome masks. Keep ordinary images independently cacheable.
function inlineIcons(css, creative) {
  return css.replace(/url\(\.\.\/img\/ic\/([\w-]+\.svg)\)/g, (_, name) => {
    const svg = readFileSync(path.join(creative, "img/ic", name), "utf8").trim();
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  });
}

/** Explanatory comments stay in the source, licences go along. */
function withoutComments(css) {
  const root = postcss.parse(css);
  root.walkComments((comment) => { if (!/^!|@license|@preserve|copyright/i.test(comment.text)) comment.remove(); });
  return root.toString();
}

function sharedDoor(html) {
  return html.replace(/<script src="[^"]*\/door\/(?:place|rail)\.js"><\/script>|<link rel="stylesheet" href="[^"]*\/door\/rail\.css"\s*\/?>/g, "");
}

export async function releaseCreative(dist, base = "/") {
  const creative = path.join(dist, "creative");
  for (const [english, page] of ENGLISH) await writeFile(path.join(creative, english), englishPage(await readFile(path.join(creative, page), "utf8"), page));

  const files = new Map(), sources = await modules(path.join(creative, "js"));
  for (const [name, code] of sources) files.set("js/" + name, code);
  for (const [folder, from] of [["js", "creative/js"], ["css", "creative/css"], ["door", "door"]]) {
    const names = (await readdir(path.join(dist, from))).filter((name) => /\.(js|css)$/.test(name)).sort();
    for (const name of names) {
      if (folder === "js" && name !== "early.js") continue;
      const source = await readFile(path.join(dist, from, name), "utf8");
      if (name.endsWith(".css")) {
        for (const target of pointed(source, `/${from}`)) {
          if (/^\/(creative\/(js|css)|door)\//.test(target) || !existsSync(path.join(dist, target))) throw new Error(`${from}/${name}: ${target} is not in the release`);
        }
        files.set(`${folder}/${name}`, moveStyle(inlineIcons(folder === "css" ? withoutComments(source) : source, creative), `/${from}`));
        continue;
      }
      const { code, errors } = await minify(name, source, { module: false });
      if (errors?.length) throw new Error(`${from}/${name}: ${errors[0].message}`);
      files.set(`${folder}/${name}`, code);
    }
  }
  // Both versions load these classic scripts in this order before first paint.
  files.set("door/door.js", ["place", "door", "rail"].map((id) => files.get(`door/${id}.js`)).join(";\n"));
  files.set("door/door.css", files.get("door/door.css") + "\n" + files.get("door/rail.css"));
  for (const name of ["place.js", "rail.js", "rail.css"]) files.delete("door/" + name);
  for (const [name, code] of files) {
    if (!name.endsWith(".js")) continue;
    const missing = neighbours(code).filter((next) => !files.has(path.posix.join(path.posix.dirname(name), next)));
    if (missing.length) throw new Error(`${name} loads ${missing.join(", ")}, which the release does not have`);
  }
  // Collect each page's Creative styles in cascade order. URLs are already
  // relative to css/. Shared door styles stay reusable across both sites.
  const styleLink = /<link rel="stylesheet" href="(css\/[\w-]+\.css)">/g;
  const pagesToWrite = new Map();
  for (const info of creativePages) {
    const page = info.file;
    const file = path.join(creative, page);
    const html = discoveryTags(await readFile(file, "utf8"), info, new URL(base, SITE_URL).href);
    const styles = [...html.matchAll(styleLink)].map(([, name]) => {
      if (!files.has(name)) throw new Error(`${page}: missing ${name}`);
      return files.get(name);
    });
    const bundle = `css/page-${(ENGLISH.get(page) ?? page).replace(".html", "")}.css`;
    const css = styles.join("\n");
    if (!css || (files.has(bundle) && files.get(bundle) !== css)) throw new Error(`${page}: inconsistent page styles`);
    files.set(bundle, css);
    // Put the bundle after the synchronous scripts so CSS cannot block early.js.
    const firstDoor = '<link rel="stylesheet" href="../door/door.css">';
    if (!html.includes(firstDoor)) throw new Error(`${page}: missing door stylesheet`);
    pagesToWrite.set(file, sharedDoor(html).replace(styleLink, "").replace(firstDoor, `<link rel="stylesheet" href="${bundle}">${firstDoor}`));
  }
  // Emit only the assembled Creative styles. Hash in the same deterministic
  // directory order as the release verifier, independent of page traversal.
  for (const name of files.keys()) {
    if (name.startsWith("css/") && !name.startsWith("css/page-")) files.delete(name);
  }
  const hash = createHash("sha256");
  for (const folder of ["js", "css", "door"]) {
    const names = [...files.keys()].filter((name) => name.startsWith(folder + "/")).sort();
    for (const name of names) hash.update(name).update("\0").update(files.get(name)).update("\0");
  }
  const home = `assets/creative-${hash.digest("hex").slice(0, 10)}`;
  for (const folder of ["js", "css", "door"]) await mkdir(path.join(dist, home, folder), { recursive: true });
  await Promise.all([...files].map(([name, text]) => writeFile(path.join(dist, home, name), text)));

  for (const [file, html] of pagesToWrite) {
    const page = path.basename(file);
    const entries = [...html.matchAll(/<script\b[^>]*\bsrc="js\/([\w-]+\.js)"/g)].map((m) => m[1]).filter((name) => name !== "early.js");
    const absent = entries.filter((name) => !files.has("js/" + name));
    if (absent.length) throw new Error(`${page} starts ${absent.join(", ")}, which the release does not have`);
    // Discover blocking styles and scripts before the full module graph.
    const MODULE = /<link rel="modulepreload" href="js\/([\w-]+\.js)">\s*/g, modules = graph([...entries, ...[...html.matchAll(MODULE)].map((m) => m[1])], sources);
    if (!/<script src="js\/early\.js"[^>]*><\/script>/.test(html)) throw new Error(`${page}: early.js is not in the head`);
    const hints = [...modules].map((name) => `<link rel="modulepreload" href="js/${name}">`).join("");
    const next = html
      .replace(MODULE, "")
      .replace("</head>", hints + "</head>")
      .replace(/\b(src|href)="(js|css)\/([\w-]+\.(?:js|css))"/g, `$1="../${home}/$2/$3"`)
      .replace(/\b(src|href)="\.\.\/door\//g, `$1="../${home}/door/`);
    checkReleasePaths(page, next);
    await writeFile(file, next);
  }
  // Business loads the shared door from the same folder: whoever crosses over has it already.
  const pages = (await readdir(dist, { recursive: true })).filter((name) => name.endsWith(".html") && !/^(old|creative)[\\/]/.test(name));
  for (const name of pages) {
    const file = path.join(dist, name), html = await readFile(file, "utf8"), next = sharedDoor(html).replaceAll(`"${base}door/`, `"${base}${home}/door/`);
    checkReleasePaths(name, next);
    if (next !== html) await writeFile(file, next);
  }
  for (const folder of [path.join(creative, "js"), path.join(creative, "css"), path.join(dist, "door")]) await rm(folder, { recursive: true });
  return home;
}
