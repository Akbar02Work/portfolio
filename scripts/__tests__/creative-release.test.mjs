import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { STRAY, neighbours, releaseCreative } from "../creative-pages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dist = path.join(root, "dist"), pub = path.join(root, "public");

const scratch = path.join(root, "test-results");
mkdirSync(scratch, { recursive: true });
const made = [];
after(() => { for (const dir of made) rmSync(dir, { recursive: true, force: true }); });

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

const PAGES = [
  "creative/index.html", "creative/en.html", "creative/lumingo.html",
  "creative/lumingo.en.html", "creative/voicenotes.html", "creative/voicenotes.en.html",
  "index.html", "ru/index.html", "projects/lumingo/index.html", "ru/projects/voicenotes/index.html", "404.html",
];

test("late modules and the worker of the town are in the same folder, and none needs eval, WebAssembly or blob: URLs", () => {
  const home = readdirSync(path.join(dist, "assets")).find((name) => /^creative-[0-9a-f]{10}$/.test(name));
  assert.ok(home, "dist/assets/creative-<hash>");
  const folder = path.join(dist, "assets", home, "js"), late = new Set();
  for (const name of readdirSync(folder)) {
    const code = readFileSync(path.join(folder, name), "utf8");
    for (const next of neighbours(code)) { assert.ok(existsSync(path.join(folder, next)), `${name} loads ${next}`); late.add(next); }
    assert.doesNotMatch(code, /\beval\(|\bnew Function\(|\bWebAssembly\b|createObjectURL|\bblob:/, name);
  }
  for (const name of ["town.js", "town-build.js", "town-work.js"]) assert.ok(late.has(name), `${name} is still named after minification`);
  for (const file of PAGES) assert.doesNotMatch(readFileSync(path.join(dist, file), "utf8"), STRAY, file);
});
