import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

import { checkProjectCycles } from "../check-cycles.mjs";
import { escapeHtml, renderRouteHtml, stripRouteSeo } from "../prerender.ts";
import { projectsCatalogByLocale } from "../../src/data/projectCatalog.ts";

const root = path.resolve(import.meta.dirname, "../..");
const distDir = path.join(root, "dist");
const publicDir = path.join(root, "public");

test("cycle check follows the configured files and aliases from source text", () => {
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
    mkdirSync(path.join(dir, "public/creative/js"), { recursive: true });
    mkdirSync(path.join(dir, "public/door"));
    writeFileSync(path.join(dir, "public/creative/js/core.js"), 'import "../../door/place.js";');
    writeFileSync(path.join(dir, "public/door/place.js"), 'export * from "../creative/js/core.js";');
    assert.deepEqual(checkProjectCycles("tsconfig.json", dir), [
      "public/creative/js/core.js -> public/door/place.js -> public/creative/js/core.js",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the first script paints the saved theme before it leaves for the Russian address", () => {
  const source = readFileSync(path.join(publicDir, "scripts/theme-init.js"), "utf8");
  for (const [saved, systemDark, dark] of [["dark", false, true], ["light", true, false], ['"dark"', false, true], [null, true, true], ["garbage", false, false]]) {
    for (const [base, path, locale, tab, target] of [
      ["/", "/", "ru", "", "/ru"],
      ["/portfolio/", "/projects/demo", "ru", "", "/portfolio/ru/projects/demo"],
      ["/portfolio/", "/ru/projects/demo", "ru", "", null],
      ["/", "/projects/demo", null, "locale=ru;hello", "/ru/projects/demo"],
      ["/", "/projects/demo", "en", "locale=ru", null],
    ]) {
      const events = [];
      vm.runInNewContext(source, {
        window: {
          name: tab,
          location: { pathname: base + path.slice(1), search: "?x=/en", hash: "#top", replace: (url) => events.push(`redirect ${url}`) },
          matchMedia: () => ({ matches: systemDark }),
          localStorage: { getItem: (key) => ({ "theme-mode": saved, locale })[key] ?? null },
        },
        navigator: { languages: ["ru-RU"], language: "ru-RU" },
        document: {
          currentScript: { hasAttribute: (name) => name === "data-locale-redirect", getAttribute: (name) => name === "data-locale-redirect" ? base : null },
          documentElement: { style: {}, classList: { toggle: (name, on) => { if (name === "dark") events.push(`dark ${on}`); } } },
          head: { appendChild: () => {} },
          createElement: () => ({}),
        },
      });
      assert.deepEqual(events, [`dark ${dark}`, ...(target ? [`redirect ${target}?x=/en#top`] : [])], `saved ${saved}, system dark ${systemDark}, ${base} ${path}`);
    }
  }
});

test("prerendering puts any title into the page as text", () => {
  const template = '<!doctype html><html lang="en"><head><title>Old</title></head><body><div id="root"></div></body></html>';
  const hostile = "Price $& $$ $' $` <script>&\"";
  const html = renderRouteHtml(stripRouteSeo(template), { path: "/projects/demo", title: hostile, description: hostile, image: "/og.png", lang: "ru" }, "https://example.com", [], `<h1>${escapeHtml(hostile)}</h1>`);
  assert.equal((html.match(/<\/head>/g) ?? []).length, 1, "$& must not repeat the template");
  assert.ok(html.includes(`<title>${escapeHtml(hostile)}</title>`));
  assert.doesNotMatch(html, /Price[^<]*<script>/);
  assert.ok(html.includes('lang="ru"') && html.includes("https://example.com/projects/demo"));
  for (const prefix of ["/", "//", "///", "/\\", "/\t/"]) {
    const route = { path: prefix + "projects/demo", title: hostile, description: hostile, image: prefix + "og.png", lang: "ru" };
    const stale = template.replace("</head>", '<meta data-seo="true" name="robots" content="noindex"></head>');
    const page = renderRouteHtml(stripRouteSeo(stale), route, "https://example.com/folio/", [], "");
    assert.ok(page.includes('rel="canonical" href="https://example.com/folio/projects/demo"'), JSON.stringify(prefix));
    assert.ok(page.includes('property="og:image" content="https://example.com/folio/og.png"'));
    assert.equal((page.match(/name="robots"/g) ?? []).length, 1);
    assert.ok(page.includes('name="robots" content="index, follow"'));
  }
});

test("the phone number is not in the prerendered pages", () => {
  for (const page of ["", "ru/"].flatMap((lang) => ["index.html", "projects/voicenotes/index.html", "projects/lumingo/index.html"].map((name) => lang + name)).concat("404.html")) {
    assert.doesNotMatch(readFileSync(path.join(distDir, page), "utf8"), /\+998\s?90/, page);
  }
});

test("every picture, video, font and CV the site names is in public/", () => {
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
  for (const ref of requiredAssets) {
    const { pathname } = new URL(ref, "https://example.com");
    assert.ok(existsSync(path.join(publicDir, pathname)), `Missing public asset: ${ref}`);
  }
});
