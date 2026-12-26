import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkProjectCycles, extractRuntimeSpecifiers } from "../check-cycles.mjs";
import { extractInitialAssets } from "../check-bundle.js";
import { compileRoute, isSafePathname, parseRange } from "../serve-static.mjs";
import { enforceArchiveHtml } from "../archive-old.mjs";
import { escapeHtml, renderRouteHtml, stripRouteSeo, validateRoutes } from "../prerender.ts";
import { projectsCatalogByLocale } from "../../src/data/projectCatalog.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const publicDir = path.join(root, "public");

test("check-cycles extracts runtime specifiers and follows configured files and aliases", () => {
  const sample = `
    // import "./from-line-comment";
    /* export { x } from "./from-block-comment"; */
    import type { A } from "./type-only";
    import { type B, type C as D } from "./inline-type-only";
    export type { E } from "./export-type";
    export { type F } from "./export-inline-type";
    import { type G, realVal } from "./mixed-runtime";
    import "./side-effect";
    const dyn1 = () => import("./dynamic-single");
    const dyn2 = () => import(\`./dynamic-static\`);
    const dyn3 = (x) => import(\`./dynamic-\${x}\`);
    const example = "import y from './not-an-import'";
    export { value } from "./re-export";
  `;
  assert.deepEqual(
    extractRuntimeSpecifiers(sample).sort(),
    ["./dynamic-single", "./dynamic-static", "./mixed-runtime", "./re-export", "./side-effect"],
  );

  const dir = mkdtempSync(path.join(os.tmpdir(), "portfolio-cycles-"));
  try {
    mkdirSync(path.join(dir, "src"));
    writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({
      include: ["src/**/*.ts"],
      compilerOptions: { paths: { "@/*": ["./src/*"] } },
    }));
    writeFileSync(path.join(dir, "src/a.ts"), 'export type T = number; export { b } from "@/b";');
    writeFileSync(path.join(dir, "src/b.ts"), 'import{a}from"./a";');
    assert.deepEqual(checkProjectCycles("tsconfig.json", dir), ["src/a.ts -> src/b.ts -> src/a.ts"]);
    writeFileSync(path.join(dir, "src/b.ts"), 'import type { T } from "./a";');
    assert.deepEqual(checkProjectCycles("tsconfig.json", dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("serve-static enforces RFC 9110 Range boundaries and safe pathnames", () => {
  assert.deepEqual(parseRange("bytes=0-99", 1000), { start: 0, end: 99 });
  assert.deepEqual(parseRange("bytes=500-2000", 1000), { start: 500, end: 999 });
  assert.deepEqual(parseRange("bytes=-256", 1000), { start: 744, end: 999 });
  assert.deepEqual(parseRange("bytes=-5000", 1000), { start: 0, end: 999 });
  assert.equal(parseRange("bytes=1000-1001", 1000), null);
  assert.equal(parseRange("bytes=50-10", 1000), null);
  assert.equal(parseRange("bytes=-0", 1000), null);
  assert.equal(parseRange("bytes=-", 1000), null);

  for (const bad of ["../etc/passwd", "/a/../b", "/./index.html", "/a\0b", "relative"]) {
    assert.equal(isSafePathname(bad), false, `expected unsafe: ${bad}`);
  }
  assert.ok(compileRoute("/assets/:path*").test("/assets/a/b.js"));
});

test("archive-old, prerender ($& immunity), and check-bundle comments", () => {
  const existingRobots = '<html><head><meta name="robots" content="index, follow" /></head><body></body></html>';
  const archived = enforceArchiveHtml(existingRobots);
  assert.match(archived, /noindex, nofollow/);
  assert.doesNotMatch(archived, /content="index, follow"/);
  assert.equal(enforceArchiveHtml(archived), archived);

  const tpl = '<!doctype html><html lang="en"><head><title>Old</title></head><body><div id="root"></div></body></html>';
  const stripped = stripRouteSeo(tpl);
  const hostile = "Price $& $$ $' $` <script>&\"";
  const rendered = renderRouteHtml(
    stripped,
    { path: "/projects/demo", title: hostile, description: hostile, image: "/og.png", lang: "ru" },
    "https://example.com/subpath",
    ["/assets/chunk.js"],
    `<h1>${escapeHtml(hostile)}</h1>`,
  );
  assert.equal((rendered.match(/<\/head>/g) ?? []).length, 1, "Must never duplicate </head> on $&");
  assert.ok(rendered.includes('lang="ru"'));
  assert.ok(rendered.includes("https://example.com/subpath/projects/demo"));
  assert.throws(() => validateRoutes([{ path: "/a/", title: "", description: "", image: "" }]));
  assert.throws(() => validateRoutes([{ path: "/../x", title: "", description: "", image: "" }]));
  assert.throws(() => validateRoutes([
    { path: "/a", title: "", description: "", image: "" },
    { path: "/a", title: "", description: "", image: "" },
  ]));

  const fakeHtml = `
    <!-- <script src="/assets/commented.js"></script> -->
    <link rel="stylesheet" href='/assets/main.css#v1' />
    <script type="module" src="/assets/entry.js?t=1"></script>
    <link rel="modulepreload" href="/assets/chunk.js" />
  `;
  assert.deepEqual(extractInitialAssets(fakeHtml).sort(), ["chunk.js", "entry.js", "main.css"]);
});

test("every public catalog asset, font, OG image, avatar, and CV exists in public/", () => {
  const requiredAssets = new Set([
    "/og-image.png", "/og-image-ru.png", "/avatar.png", "/avatar.webp",
    "/CV_Akbar_Azizov_Kotlin&Compose_EN.pdf", "/CV_Akbar_Azizov_Kotlin&Compose_RU.pdf",
    "/fonts/Geist-latin.woff2", "/fonts/Geist-cyrillic.woff2",
    "/fonts/GeistMono-latin.woff2", "/fonts/GeistMono-cyrillic.woff2",
  ]);
  for (const project of [...projectsCatalogByLocale.en, ...projectsCatalogByLocale.ru]) {
    if (project.icon) requiredAssets.add(project.icon);
    if (project.cover) requiredAssets.add(project.cover);
    if (project.coverImage) requiredAssets.add(project.coverImage);
    if (project.socialImage) requiredAssets.add(project.socialImage);
    if (project.promo) {
      requiredAssets.add(project.promo.captions);
      requiredAssets.add(project.promo.light.video);
      requiredAssets.add(project.promo.light.poster);
      requiredAssets.add(project.promo.dark.video);
      requiredAssets.add(project.promo.dark.poster);
    }
    for (const item of project.gallery) {
      requiredAssets.add(item.imageUrl);
      if (item.darkImageUrl) requiredAssets.add(item.darkImageUrl);
    }
  }
  assert.ok(requiredAssets.size >= 25, `Expected >=25 public assets, got ${requiredAssets.size}`);
  for (const ref of requiredAssets) {
    const { pathname } = new URL(ref, "https://example.com");
    assert.ok(existsSync(path.join(publicDir, pathname)), `Missing public asset: ${ref}`);
  }
});
