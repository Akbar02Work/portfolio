/** The versioned folder of Creative and the door: what it is named by, what it points at, and what the CSP lets it load. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { STRAY, neighbours, releaseCreative } from "../creative-pages.mjs";
import { compileRoute } from "../serve-static.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.join(root, "dist"), pub = path.join(root, "public");
const config = JSON.parse(readFileSync(path.join(root, "vercel.json"), "utf8"));

// ---- The release step on a copy of public/: no build, no network.
const scratch = path.join(root, "test-results");
mkdirSync(scratch, { recursive: true });
const made = [];
after(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });

/** A dist/ with the sources of Creative and the door and one Business page, as Vite leaves them before the release step. */
function fixture(base = "/") {
  const out = mkdtempSync(path.join(scratch, "creative-release-")); made.push(out);
  mkdirSync(path.join(out, "creative"));
  for (const name of ["index.html", "lumingo.html", "voicenotes.html", "js", "css"]) cpSync(path.join(pub, "creative", name), path.join(out, "creative", name), { recursive: true });
  for (const name of ["img", "fonts", "audio"]) symlinkSync(path.join(pub, "creative", name), path.join(out, "creative", name));
  symlinkSync(path.join(pub, "fonts"), path.join(out, "fonts"));
  cpSync(path.join(pub, "door"), path.join(out, "door"), { recursive: true });
  writeFileSync(path.join(out, "index.html"), `<!doctype html><html><head><script src="${base}door/place.js"></script><script src="${base}door/door.js"></script><link rel="stylesheet" href="${base}door/door.css" /></head><body></body></html>`);
  return out;
}

test("the folder is named by what it holds: the same sources give the same name, a changed style a new one", async () => {
  const [a, b, c] = [fixture(), fixture(), fixture()];
  writeFileSync(path.join(b, "index.html"), readFileSync(path.join(b, "index.html"), "utf8").replace("<body>", "<body><p>Business only</p>"));
  writeFileSync(path.join(c, "door", "rail.css"), readFileSync(path.join(c, "door", "rail.css"), "utf8") + "\n.changed{color:red}");
  const [one, two, three] = [await releaseCreative(a), await releaseCreative(b), await releaseCreative(c)];
  assert.match(one, /^assets\/creative-[0-9a-f]{10}$/);
  assert.equal(two, one, "a release that changes only Business keeps the folder, so open Creative tabs still find their late modules");
  assert.notEqual(three, one);
  for (const gone of ["creative/js", "creative/css", "door"]) assert.equal(existsSync(path.join(a, gone)), false, gone);
});

test("pages under a base path and one level deeper reach the same folder", async () => {
  const out = fixture("/sub/"), home = await releaseCreative(out, "/sub/");
  const business = readFileSync(path.join(out, "index.html"), "utf8");
  assert.ok(business.includes(`"/sub/${home}/door/door.js"`) && !STRAY.test(business));
  for (const [page, address] of [["index.html", "/sub/creative/"], ["en.html", "/sub/creative/en"], ["lumingo.html", "/sub/creative/lumingo"], ["lumingo.en.html", "/sub/creative/lumingo/en"], ["voicenotes.en.html", "/sub/creative/voicenotes/en"]]) {
    const { document } = new JSDOM(readFileSync(path.join(out, "creative", page), "utf8"), { url: "https://x.test" + address }).window;
    const files = [...document.querySelectorAll("script[src],link[rel=stylesheet],link[rel=modulepreload]")].map((el) => new URL(el.src || el.href).pathname);
    assert.ok(files.length > 5, page);
    for (const file of files) {
      assert.ok(file.startsWith(`/sub/${home}/`), `${page}: ${file}`);
      assert.ok(existsSync(path.join(out, file.slice("/sub/".length))), `${page}: ${file}`);
    }
  }
});

test("the build stops when a late module, the worker or a style points past the release", async () => {
  const worker = fixture();
  rmSync(path.join(worker, "creative", "js", "town-work.js"));
  await assert.rejects(releaseCreative(worker), /town\.js loads town-work\.js/);
  const style = fixture();
  writeFileSync(path.join(style, "creative", "css", "core.css"), readFileSync(path.join(style, "creative", "css", "core.css"), "utf8") + "\n.x{background:url(../img/missing.webp)}");
  await assert.rejects(releaseCreative(style), /creative\/img\/missing\.webp/);
  const page = fixture();
  writeFileSync(path.join(page, "index.html"), `<script src='/door/door.js'></script>`);
  await assert.rejects(releaseCreative(page), /door\/door\.js is not in the release/);
});

// ---- The built dist/ (npm run build runs first in test:scripts).
const home = readdirSync(path.join(dist, "assets")).find((name) => /^creative-[0-9a-f]{10}$/.test(name));
const walk = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(dist, path.join(e.parentPath, e.name)).split(path.sep).join("/"));

test("everything kept for a year is named by its content, and nothing else is", () => {
  assert.ok(home, "dist/assets/creative-<hash>");
  const hash = createHash("sha256");
  for (const folder of ["js", "css", "door"]) {
    for (const name of readdirSync(path.join(dist, "assets", home, folder)).sort()) {
      hash.update(`${folder}/${name}`).update("\0").update(readFileSync(path.join(dist, "assets", home, folder, name), "utf8")).update("\0");
    }
  }
  assert.equal(`creative-${hash.digest("hex").slice(0, 10)}`, home, "the folder name is the hash of its files");

  const immutable = config.headers.filter((rule) => rule.headers.some((h) => /immutable/.test(h.value))).map((rule) => compileRoute(rule.source));
  for (const file of walk(dist)) {
    const kept = immutable.some((re) => re.test("/" + file));
    // CI enables Vite source maps. They inherit the chunk name and must be linked from it.
    if (kept && file.endsWith(".map")) {
      assert.match(file, /^assets\/[\w.-]+-[\w-]{8}\.js\.map$/);
      const chunk = readFileSync(path.join(dist, file.slice(0, -4)), "utf8");
      assert.ok(chunk.trimEnd().endsWith("//# sourceMappingURL=" + path.basename(file)), file);
      continue;
    }
    const named = new RegExp(`^assets/(${home}/(js|css|door)/[\\w-]+\\.(js|css)|[\\w.-]+-[\\w-]{8}\\.\\w+)$`).test(file);
    if (kept) assert.ok(named, `${file} is kept for a year but its address does not change with it`);
  }
  for (const file of ["creative/img/lumi-main.webp", "creative/fonts/sofia-latin.woff2", "creative/index.html", "fonts/Geist-latin.woff2", "index.html"]) {
    assert.ok(existsSync(path.join(dist, file)), file);
    assert.ok(!immutable.some((re) => re.test("/" + file)), `${file} keeps its address between releases`);
  }
});

const PAGES = {
  "/creative/": "creative/index.html", "/creative/en": "creative/en.html", "/creative/lumingo": "creative/lumingo.html",
  "/creative/lumingo/en": "creative/lumingo.en.html", "/creative/voicenotes": "creative/voicenotes.html", "/creative/voicenotes/en": "creative/voicenotes.en.html",
  "/": "index.html", "/ru": "ru/index.html", "/projects/lumingo": "projects/lumingo/index.html", "/ru/projects/voicenotes": "ru/projects/voicenotes/index.html", "/nowhere": "404.html",
};
const there = (pathname) => existsSync(path.join(dist, decodeURIComponent(pathname)));

test("both versions load only files that exist, from their own origin, as the CSP allows", () => {
  const csp = config.headers.flatMap((rule) => rule.headers).find((h) => h.key === "Content-Security-Policy").value;
  const directive = (name) => csp.split(";").map((part) => part.trim().split(/\s+/)).find(([key]) => key === name)?.slice(1) ?? [];
  assert.deepEqual(directive("script-src"), ["'self'"], "the checks below assume scripts and workers come from the site only");
  assert.deepEqual(directive("font-src"), ["'self'"]);

  const styles = new Set();
  for (const [route, file] of Object.entries(PAGES)) {
    const { document } = new JSDOM(readFileSync(path.join(dist, file), "utf8"), { url: "https://x.test" + route }).window;
    for (const s of document.querySelectorAll("script")) {
      assert.ok(s.type === "application/ld+json" || (s.src && !s.textContent.trim()), `${route}: inline script`);
    }
    for (const el of document.querySelectorAll("*")) for (const { name, value } of el.attributes) {
      assert.ok(!/^on/i.test(name) && !/^\s*javascript:/i.test(value), `${route}: ${el.localName}[${name}]`);
    }
    const refs = [];
    for (const el of document.querySelectorAll("script[src],link[href]:not([rel=canonical],[rel=alternate]),img[src],source[srcset],img[srcset],video[poster]")) {
      const attr = el.getAttribute("src") ?? el.getAttribute("poster") ?? el.getAttribute("href");
      if (attr) refs.push(attr);
      if (el.getAttribute("srcset")) refs.push(...el.getAttribute("srcset").split(",").map((part) => part.trim().split(/\s+/)[0]));
    }
    for (const ref of refs) {
      const url = new URL(ref, document.baseURI);
      assert.equal(url.origin, "https://x.test", `${route}: ${url.href}`);
      assert.ok(there(url.pathname), `${route}: ${url.pathname} is missing`);
      if (url.pathname.endsWith(".css")) styles.add(url.pathname);
    }
  }
  assert.ok([...styles].some((file) => file.startsWith(`/assets/${home}/door/`)) && [...styles].some((file) => file.startsWith(`/assets/${home}/css/`)));
  for (const file of styles) {
    for (const m of readFileSync(path.join(dist, file), "utf8").matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/g)) {
      const ref = m[1] ?? m[2] ?? m[3];
      if (/^(data:|#|%23)/.test(ref)) continue;
      const url = new URL(ref, "https://x.test" + file);
      assert.ok(url.origin === "https://x.test" && there(url.pathname), `${file}: ${ref}`);
    }
  }
});

test("late modules and the worker of the town are in the same folder, and none needs eval, WebAssembly or blob: URLs", () => {
  const folder = path.join(dist, "assets", home, "js"), late = new Set();
  for (const name of readdirSync(folder)) {
    const code = readFileSync(path.join(folder, name), "utf8");
    for (const next of neighbours(code)) { assert.ok(existsSync(path.join(folder, next)), `${name} loads ${next}`); late.add(next); }
    assert.doesNotMatch(code, /\beval\(|\bnew Function\(|\bWebAssembly\b|createObjectURL|\bblob:/, name);
  }
  for (const name of ["town.js", "town-build.js", "town-work.js"]) assert.ok(late.has(name), `${name} is still named after minification`);
  for (const file of Object.values(PAGES)) assert.doesNotMatch(readFileSync(path.join(dist, file), "utf8"), STRAY, file);
});
