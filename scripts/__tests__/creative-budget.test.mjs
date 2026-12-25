import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { JSDOM } from "jsdom";

// Only explicit entry points. The browser lab also counts imports, worker
// requests, CSS backgrounds, responsive images and media actually requested.
const dist = new URL("../../dist/", import.meta.url);
// Voice Notes names its text font (25 KiB in English), so that the first words do not move when it comes.
const limitsKiB = { index: 100, voicenotes: 108, lumingo: 128 };

for (const [page, limit] of Object.entries(limitsKiB)) {
  test(`Creative ${page} keeps its declared startup resources within ${limit} KiB`, () => {
    const slug = page === "index" ? "" : page;
    for (const english of [false, true]) {
      const file = english ? (slug ? slug + ".en" : "en") : page;
      const url = "https://local.test/creative/" + slug + (english ? (slug ? "/en" : "en") : "");
      const html = readFileSync(new URL(`creative/${file}.html`, dist), "utf8");
      const { document } = new JSDOM(html, { url }).window;
      const entries = document.querySelectorAll("script[src], link[rel=stylesheet], link[rel=modulepreload], link[rel=preload]");
      const paths = new Set([...entries].map((el) => {
        const resource = new URL(el.src || el.href);
        assert.equal(resource.origin, new URL(url).origin, resource.href);
        return resource.pathname;
      }));
      assert.ok(document.querySelector("script[type=module][src]") && document.querySelector("link[rel=stylesheet]"), url);
      let bytes = 0;
      for (const path of paths) {
        const body = readFileSync(new URL(path.slice(1), dist));
        bytes += /\.(js|css|svg|json|xml|txt)$/.test(path) ? gzipSync(body).length : body.length;
      }
      assert.ok(bytes <= limit * 1024, `${url}: ${(bytes / 1024).toFixed(1)} KiB exceeds ${limit} KiB`);
    }
  });
}
