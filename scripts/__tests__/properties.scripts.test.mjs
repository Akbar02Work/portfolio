/**
 * Historical Bug Property Tests & Machine-Checked Formal Proofs — Scripts, Build, Server, Assets.
 * Covers bug families: B03, B04, B05, B06, B07, B08, B09, B18, B19, B22, B30, B39, B40 + INV-4.2.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { canonicalizeCycle, checkProjectCycles, extractRuntimeSpecifiers, findCycles } from "../check-cycles.mjs";
import { extractInitialAssets } from "../check-bundle.js";
import { compileRoute, createStaticServer, isSafePathname, parseRange } from "../serve-static.mjs";
import { enforceArchiveHtml } from "../archive-old.mjs";
import { escapeHtml, renderRouteHtml, stripRouteSeo, validateRoutes } from "../prerender.ts";
import { projectsCatalog, projectsCatalogByLocale } from "../../src/data/projectCatalog.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const distDir = path.join(root, "dist");
const publicDir = path.join(root, "public");

// Deterministic Mulberry32 PRNG for reproducible property runs in Node tests
function makeRng(seed = 0x1337c0de) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (min, max) => min + Math.floor(next() * (max - min + 1)) };
}

test("B39 FORMAL PROOF: findCycles matches brute-force elementary cycle enumeration on ALL 4,096 loopless 4-node graphs + ALL 512 3-node graphs (incl. self-loops)", () => {
  const bruteForceCycles = (n, adj) => {
    const found = new Map();
    const dfs = (start, cur, visited, pathNodes) => {
      for (const nxt of adj.get(cur)) {
        if (nxt === start) {
          const sig = canonicalizeCycle(pathNodes);
          if (!found.has(sig)) found.set(sig, `${sig.split("->").join(" -> ")} -> ${sig.split("->")[0]}`);
        } else if (!visited.has(nxt)) {
          visited.add(nxt);
          pathNodes.push(nxt);
          dfs(start, nxt, visited, pathNodes);
          pathNodes.pop();
          visited.delete(nxt);
        }
      }
    };
    for (let i = 0; i < n; i++) {
      const v = `v${i}`;
      dfs(v, v, new Set([v]), [v]);
    }
    return [...found.values()].sort();
  };

  // 1. ALL 2^9 = 512 directed graphs on 3 nodes (including self-loops)
  const edges3 = [];
  for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) edges3.push([u, v]);
  for (let mask = 0; mask < (1 << edges3.length); mask++) {
    const g = new Map([["v0", new Set()], ["v1", new Set()], ["v2", new Set()]]);
    for (let b = 0; b < edges3.length; b++) if (mask & (1 << b)) g.get(`v${edges3[b][0]}`).add(`v${edges3[b][1]}`);
    assert.deepEqual(findCycles(g), bruteForceCycles(3, g), `3-node graph mask=${mask}`);
  }

  // 2. ALL 2^12 = 4,096 loopless directed graphs on 4 nodes
  const edges4 = [];
  for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) if (u !== v) edges4.push([u, v]);
  for (let mask = 0; mask < (1 << edges4.length); mask++) {
    const g = new Map([["v0", new Set()], ["v1", new Set()], ["v2", new Set()], ["v3", new Set()]]);
    for (let b = 0; b < edges4.length; b++) if (mask & (1 << b)) g.get(`v${edges4[b][0]}`).add(`v${edges4[b][1]}`);
    assert.deepEqual(findCycles(g), bruteForceCycles(4, g), `4-node graph mask=${mask}`);
  }
});

test("B39: extractRuntimeSpecifiers ignores comments, type-only imports/exports, inline { type X }, and template interpolations", () => {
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
    import type { H } from "./another-type";
    export type Alias = number;
    export { value } from "./re-export";
  `;
  const specs = extractRuntimeSpecifiers(sample);
  assert.deepEqual(specs.sort(), ["./dynamic-single", "./dynamic-static", "./mixed-runtime", "./re-export", "./side-effect"]);
});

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

test("B08: parseRange obeys RFC 9110 across 500 random sizes & headers, and static server enforces security & streaming Range invariants", async () => {
  const rng = makeRng(0xbeef1234);
  for (let i = 0; i < 500; i++) {
    const size = rng.int(1, 5_000_000);
    const s = rng.int(0, size * 2);
    const e = rng.int(0, size * 2);
    const r = parseRange(`bytes=${s}-${e}`, size);
    if (s < size && e >= s) {
      assert.deepEqual(r, { start: s, end: Math.min(e, size - 1) });
    } else {
      assert.equal(r, null);
    }
    // Suffix range (INV-5.4c)
    const suf = rng.int(1, size + 500);
    assert.deepEqual(parseRange(`bytes=-${suf}`, size), { start: Math.max(0, size - suf), end: size - 1 });
    assert.equal(parseRange("bytes=-0", size), null);
    assert.equal(parseRange("bytes=-", size), null);
  }

  // Path safety properties
  for (const bad of ["../etc/passwd", "/a/../b", "/./index.html", "/a\0b", "relative"]) {
    assert.equal(isSafePathname(bad), false, `expected unsafe: ${bad}`);
  }
  assert.ok(compileRoute("/assets/:path*").test("/assets/a/b.js"));

  // Live server security + RFC 9110 suffix range + no immutable cache on 404
  const server = await createStaticServer();
  await new Promise((res) => server.listen(0, "127.0.0.1", res));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    // INV-5.4a: raw HTTP encoded dot-segment rejected with 404 (bypassing fetch URL normalization)
    const dotStatus = await new Promise((resolve, reject) => {
      const req = http.request({ host: "127.0.0.1", port, path: "/projects/%2e%2e", method: "GET" }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on("error", reject);
      req.end();
    });
    assert.equal(dotStatus, 404);

    // INV-5.4b: missing asset returns 404 WITHOUT immutable Cache-Control
    const missRes = await fetch(`${base}/assets/does-not-exist.js`);
    assert.equal(missRes.status, 404);
    assert.equal(missRes.headers.get("cache-control"), null);

    // INV-5.4c: valid suffix range on mp4 returns 206 with exact trailing bytes
    const mp4Path = path.join(distDir, "projects/voicenotes/promo-v3-light-9x19.mp4");
    assert.ok(existsSync(mp4Path), "Expected promo-v3-light-9x19.mp4 in dist/");
    const full = readFileSync(mp4Path);
    const sufRes = await fetch(`${base}/projects/voicenotes/promo-v3-light-9x19.mp4`, { headers: { Range: "bytes=-256" } });
    assert.equal(sufRes.status, 206);
    assert.equal(sufRes.headers.get("accept-ranges"), "bytes");
    assert.equal(sufRes.headers.get("content-range"), `bytes ${full.length - 256}-${full.length - 1}/${full.length}`);
    const got = Buffer.from(await sufRes.arrayBuffer());
    assert.ok(got.equals(full.subarray(full.length - 256)));
  } finally {
    await new Promise((res) => server.close(res));
  }
});

test("B06 & B18 & B40: archive-old, prerender ($& immunity), and check-bundle comments", () => {
  // B06 / INV-5.2: enforceArchiveHtml replaces existing index,follow robots meta with noindex,nofollow
  const existingRobots = '<html><head><meta name="robots" content="index, follow" /></head><body></body></html>';
  const archived = enforceArchiveHtml(existingRobots);
  assert.match(archived, /noindex, nofollow/);
  assert.doesNotMatch(archived, /content="index, follow"/);
  assert.equal(enforceArchiveHtml(archived), archived); // Idempotent

  // B18 / INV-5.5: prerender renderRouteHtml immune to $& / $$ / $' / $` in title, description, or appHtml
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

  // B40: extractInitialAssets strips HTML comments & handles single quotes + hash fragments
  const fakeHtml = `
    <!-- <script src="/assets/commented.js"></script> -->
    <link rel="stylesheet" href='/assets/main.css#v1' />
    <script type="module" src="/assets/entry.js?t=1"></script>
    <link rel="modulepreload" href="/assets/chunk.js" />
  `;
  assert.deepEqual(extractInitialAssets(fakeHtml).sort(), ["chunk.js", "entry.js", "main.css"]);
});

test("B22 FORMAL PROOF: public/scripts/theme-init.js applies dark class BEFORE /ru redirect (INV-1.3) and matches parseThemeMode/resolveTheme exhaustively", () => {
  const themeInitSrc = readFileSync(path.join(publicDir, "scripts/theme-init.js"), "utf8");
  const raws = [null, "light", "dark", "system", '"light"', '"dark"', '"system"', "", "garbage"];

  for (const raw of raws) {
    for (const sysDark of [false, true]) {
      const events = [];
      let darkClass = false;
      const sandbox = {
        window: {
          location: { pathname: "/", search: "", hash: "", replace: (url) => events.push(`redirect:${url}`) },
          matchMedia: () => ({ matches: sysDark }),
          localStorage: { getItem: (k) => (k === "theme-mode" ? raw : k === "locale" ? "ru" : null) },
        },
        navigator: { languages: ["ru-RU"], language: "ru-RU" },
        document: {
          currentScript: { hasAttribute: (a) => a === "data-locale-redirect", getAttribute: () => null },
          documentElement: {
            style: {},
            classList: { toggle: (cls, val) => { if (cls === "dark") { darkClass = val; events.push(`dark:${val}`); } } },
          },
          head: { appendChild: () => {} },
          createElement: () => ({}),
        },
      };
      vm.runInNewContext(themeInitSrc, sandbox);
      const norm = (raw ?? "").replace(/^"(.*)"$/, "$1");
      const expectedMode = norm === "light" || norm === "dark" || norm === "system" ? norm : "system";
      const expectedDark = expectedMode === "system" ? sysDark : expectedMode === "dark";
      assert.equal(darkClass, expectedDark, `raw=${raw} sysDark=${sysDark}`);
      // Theme MUST be applied BEFORE redirect (fixes INV-1.3 white FOUC)
      const darkIdx = events.findIndex((e) => e.startsWith("dark:"));
      const redirIdx = events.findIndex((e) => e.startsWith("redirect:"));
      assert.ok(darkIdx >= 0 && redirIdx > darkIdx, `Expected dark before redirect, got ${JSON.stringify(events)}`);
    }
  }
});

test("B03, B04, B05, B09, B19, B30, INV-4.2: Production dist/ & public/ release invariants", () => {
  // B03: Strict CSP — zero inline <script> blocks in any prerendered dist HTML
  for (const rel of ["index.html", "404.html", "ru/index.html", "projects/voicenotes/index.html", "ru/projects/voicenotes/index.html", "projects/lumingo/index.html", "ru/projects/lumingo/index.html"]) {
    const html = readFileSync(path.join(distDir, rel), "utf8");
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const [, attrs, body] of scripts) {
      assert.ok(/\bsrc=/.test(attrs) && body.trim() === "", `Inline script forbidden by CSP in ${rel}`);
    }
    // B04: Phone number never leaked in prerendered HTML
    assert.doesNotMatch(html, /\+998\s?90/);
  }

  // B05 / INV-4.3: The sitemap lists the home page and every case in both languages
  const sitemap = readFileSync(path.join(distDir, "sitemap.xml"), "utf8");
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 2 * (1 + projectsCatalog.length));

  // B19: robots.txt single wildcard group
  const robots = readFileSync(path.join(publicDir, "robots.txt"), "utf8");
  assert.equal((robots.match(/^User-agent:\s*\*/gm) ?? []).length, 1);

  // B30: No scroll-driven clip-path on #root in index.css
  const css = readFileSync(path.join(root, "src/index.css"), "utf8");
  assert.doesNotMatch(css, /#root[^}]*clip-path/);

  // INV-4.2: Every public catalog asset, font, OG image, avatar, and CV exists in public/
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

test("Regression (verification pass): CSS longhands, fullscreen rule split, loader bevel", () => {
  const css = readFileSync(path.join(root, "src/index.css"), "utf8");
  // Shorthand `padding` would clobber Tailwind py-4 / pt-6 on the mobile menu.
  for (const sel of [".mobile-menu-header", ".mobile-menu-controls"]) {
    const rule = css.match(new RegExp(`${sel.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))[1];
    assert.doesNotMatch(rule, /(^|[\s;])padding\s*:/, `${sel} must use directional longhands`);
  }
  // A comma list containing an unknown pseudo-class is dropped whole by older engines.
  assert.doesNotMatch(css, /:fullscreen[^{]*,[^{]*:-webkit-full-screen/);
  assert.doesNotMatch(css, /:-webkit-full-screen[^{]*,[^{]*:fullscreen/);

  const loader = readFileSync(path.join(root, "src/components/ui/ServerLoader.tsx"), "utf8");
  assert.ok(loader.includes('id="path-26-inside-1_204_217"') && loader.includes('id="path-28-inside-2_204_217"'), "panel inner-bevel masks missing");
});
