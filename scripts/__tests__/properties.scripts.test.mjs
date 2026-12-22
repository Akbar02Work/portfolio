/**
 * Historical Bug Property Tests & Machine-Checked Formal Proofs — Scripts, Build, Server, Assets, WebGL.
 * Covers bug families: B03, B04, B05, B06, B07, B08, B09, B18, B19, B22, B30, B38, B39, B40, B41 + INV-4.2.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { canonicalizeCycle, checkProjectCycles, extractRuntimeSpecifiers, findCycles } from "../check-cycles.mjs";
import { extractInitialAssets } from "../check-bundle.js";
import { compileRoute, createStaticServer, isSafePathname, parseRange } from "../serve-static.mjs";
import { enforceArchiveHtml } from "../archive-old.mjs";
import { diffDirectories, isGeneratedAsset } from "../embed-signal-lab.mjs";
import { escapeHtml, renderRouteHtml, stripRouteSeo, validateRoutes } from "../prerender.ts";
import { createFbo, createProgram } from "../../signal-lab/src/components/shaderPrograms.ts";
import { publicProjectsCatalog } from "../../src/data/projectCatalog.ts";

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
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("B38 FORMAL PROOF: WebGL createProgram (all 2^6=64 failure masks) & createFbo (all 2^3=8 masks) leak ZERO GPU handles", () => {
  const makeMockGl = (failBits) => {
    let nextId = 1;
    const live = { shaders: new Set(), programs: new Set(), textures: new Set(), fbos: new Set() };
    let shaderCall = 0;
    const gl = {
      VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
      TEXTURE_2D: 5, TEXTURE_MIN_FILTER: 6, TEXTURE_MAG_FILTER: 7, LINEAR: 8,
      TEXTURE_WRAP_S: 9, TEXTURE_WRAP_T: 10, CLAMP_TO_EDGE: 11, RGBA: 12, UNSIGNED_BYTE: 13,
      FRAMEBUFFER: 14, COLOR_ATTACHMENT0: 15, FRAMEBUFFER_COMPLETE: 16,
      createShader() {
        const idx = shaderCall++;
        if (failBits & (1 << (idx * 2))) return null;
        const id = { kind: "shader", idx, id: nextId++ };
        live.shaders.add(id);
        return id;
      },
      shaderSource() {},
      compileShader() {},
      getShaderParameter(s) { return !(failBits & (1 << (s.idx * 2 + 1))); },
      getShaderInfoLog() { return "mock-err"; },
      deleteShader(s) { if (s) live.shaders.delete(s); },
      createProgram() {
        if (failBits & (1 << 4)) return null;
        const id = { kind: "program", id: nextId++ };
        live.programs.add(id);
        return id;
      },
      attachShader() {},
      linkProgram() {},
      getProgramParameter() { return !(failBits & (1 << 5)); },
      getProgramInfoLog() { return "mock-link-err"; },
      deleteProgram(p) { if (p) live.programs.delete(p); },
      createTexture() {
        if (failBits & 1) return null;
        const id = { kind: "tex", id: nextId++ };
        live.textures.add(id);
        return id;
      },
      deleteTexture(t) { if (t) live.textures.delete(t); },
      createFramebuffer() {
        if (failBits & 2) return null;
        const id = { kind: "fbo", id: nextId++ };
        live.fbos.add(id);
        return id;
      },
      deleteFramebuffer(f) { if (f) live.fbos.delete(f); },
      bindTexture() {}, texParameteri() {}, texImage2D() {}, bindFramebuffer() {}, framebufferTexture2D() {},
      checkFramebufferStatus() { return (failBits & 4) ? 0 : 16; },
    };
    return { gl, live };
  };

  const origErr = console.error;
  console.error = () => {};
  try {
    // Exhaustive 64 failure combinations for createProgram
    for (let mask = 0; mask < 64; mask++) {
      const { gl, live } = makeMockGl(mask);
      const res = createProgram(gl, "vs", "fs");
      if (mask === 0) {
        assert.ok(res && live.programs.size === 1 && live.shaders.size === 2);
      } else {
        assert.equal(res, null, `createProgram mask=${mask} should fail`);
        assert.equal(live.shaders.size, 0, `leaked shader on mask=${mask}`);
        assert.equal(live.programs.size, 0, `leaked program on mask=${mask}`);
      }
    }

    // Exhaustive 8 failure combinations for createFbo
    for (let mask = 0; mask < 8; mask++) {
      const { gl, live } = makeMockGl(mask);
      const res = createFbo(gl, 64, 64);
      if (mask === 0) {
        assert.ok(res && live.textures.size === 1 && live.fbos.size === 1);
      } else {
        assert.equal(res, null, `createFbo mask=${mask} should fail`);
        assert.equal(live.textures.size, 0, `leaked texture on mask=${mask}`);
        assert.equal(live.fbos.size, 0, `leaked fbo on mask=${mask}`);
      }
    }
  } finally {
    console.error = origErr;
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

test("B06 & B18 & B40 & B41: archive-old, prerender ($& immunity), check-bundle (--all/comments), and embed-signal-lab drift invariants", () => {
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

  // B41: embed-signal-lab ignores .DS_Store, includes ARCHIVE.txt & assets, and detects byte drift
  assert.equal(isGeneratedAsset(".DS_Store"), false);
  assert.equal(isGeneratedAsset("ARCHIVE.txt"), true);
  assert.equal(isGeneratedAsset("assets/index.js"), true);
  assert.deepEqual(diffDirectories(path.join(root, "signal-lab/dist"), path.join(publicDir, "signal-lab")), []);

  const tmp = mkdtempSync(path.join(os.tmpdir(), "drift-"));
  try {
    const a = path.join(tmp, "a"), b = path.join(tmp, "b");
    mkdirSync(a); mkdirSync(b);
    writeFileSync(path.join(a, "app.js"), "same");
    writeFileSync(path.join(b, "app.js"), "diff");
    writeFileSync(path.join(a, ".DS_Store"), "noise");
    assert.deepEqual(diffDirectories(a, b), ["app.js"]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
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
  for (const rel of ["index.html", "404.html", "ru/index.html", "projects/voicenotes/index.html", "ru/projects/voicenotes/index.html"]) {
    const html = readFileSync(path.join(distDir, rel), "utf8");
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const [, attrs, body] of scripts) {
      assert.ok(/\bsrc=/.test(attrs) && body.trim() === "", `Inline script forbidden by CSP in ${rel}`);
    }
    // B04: Phone number never leaked in prerendered HTML
    assert.doesNotMatch(html, /\+998\s?90/);
  }

  // B05 / INV-4.3: Built JS bundles & sitemap must not leak lumingo.me or unpublished draft routes
  const assetsDir = path.join(distDir, "assets");
  for (const file of readdirSync(assetsDir)) {
    if (!file.endsWith(".js")) continue;
    const js = readFileSync(path.join(assetsDir, file), "utf8");
    assert.doesNotMatch(js, /lumingo\.me/i, `lumingo.me leaked into ${file}`);
  }
  const sitemap = readFileSync(path.join(distDir, "sitemap.xml"), "utf8");
  assert.doesNotMatch(sitemap, /lumingo/i);
  const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 4);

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
  for (const project of publicProjectsCatalog) {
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

test("Regression (verification pass): CSS longhands, fullscreen rule split, shader curl sign, grain blend, loader bevel", () => {
  const css = readFileSync(path.join(root, "src/index.css"), "utf8");
  // Shorthand `padding` would clobber Tailwind py-4 / pt-6 on the mobile menu.
  for (const sel of [".mobile-menu-header", ".mobile-menu-controls"]) {
    const rule = css.match(new RegExp(`${sel.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))[1];
    assert.doesNotMatch(rule, /(^|[\s;])padding\s*:/, `${sel} must use directional longhands`);
  }
  // A comma list containing an unknown pseudo-class is dropped whole by older engines.
  assert.doesNotMatch(css, /:fullscreen[^{]*,[^{]*:-webkit-full-screen/);
  assert.doesNotMatch(css, /:-webkit-full-screen[^{]*,[^{]*:fullscreen/);

  // curl() must stay divergence-free: (dn/dy, -dn/dx).
  const shader = readFileSync(path.join(root, "signal-lab/src/components/shaderPrograms.ts"), "utf8");
  assert.ok(shader.includes("noise(p-vec2(e,0.0))-noise(p+vec2(e,0.0))"), "curl y-component sign flipped");

  const cc = readFileSync(path.join(root, "signal-lab/src/index.css"), "utf8");
  assert.match(cc.match(/\.grain\s*\{[^}]*\}/)[0], /mix-blend-mode:\s*overlay/);

  const loader = readFileSync(path.join(root, "src/components/ui/ServerLoader.tsx"), "utf8");
  assert.ok(loader.includes('id="path-26-inside-1_204_217"') && loader.includes('id="path-28-inside-2_204_217"'), "panel inner-bevel masks missing");
});
