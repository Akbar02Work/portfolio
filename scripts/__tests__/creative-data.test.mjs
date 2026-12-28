import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { screenURL } from "../../public/creative/js/screens.js";
import { build } from "../../public/creative/js/town-build.js";
import { SHEET } from "../../public/creative/js/town-print.js";

test("the HTML fallback and both languages resolve to existing screens", () => {
  const base = new URL("../../public/creative/", import.meta.url);
  for (const page of ["index", "voicenotes", "lumingo"]) {
    const { document } = new JSDOM(readFileSync(new URL(page + ".html", base), "utf8")).window;
    const screens = [...document.querySelectorAll("img[data-screen]")];
    assert.equal(screens.length, { index: 4, voicenotes: 1, lumingo: 4 }[page]);
    screens.forEach((img, i) => {
      const key = img.dataset.screen;
      assert.equal(screenURL(key, "ru", false), img.getAttribute("src"));
      assert.equal(screenURL(key, "en", false), key);
      if (page === "lumingo") assert.equal(key, `img/lumingo-${[1, 2, 4, 5][i]}-m-en.webp`);
      const devices = page === "lumingo" && i < 2 ? ["phone", "laptop"] : ["phone"];
      for (const device of devices) for (const locale of ["ru", "en"]) for (const dark of [true, false]) {
        const url = screenURL(key, locale, dark, device);
        assert.ok(statSync(new URL(url, base)).size > 0, url);
        if (page === "index") {
          const avif = screenURL(key.replace(".webp", ".avif"), locale, dark);
          assert.equal(avif, url.replace(".webp", ".avif"));
          assert.ok(statSync(new URL(avif, base)).size > 0, avif);
        }
      }
    });
  }
});

test("town worker emits finite positions, valid triangles and bounded draw ranges", () => {
  const { v, i, parts, prints, signs } = build();
  const vertices = new Float32Array(v), indices = new Uint32Array(i);
  const count = v.byteLength / 24;
  assert.ok(Number.isInteger(count) && count > 0 && indices.length > 0 && parts.length > 0);
  for (let j = 0; j < vertices.length; j += 6) {
    for (let axis = 0; axis < 3; axis++) {
      if (!Number.isFinite(vertices[j + axis])) assert.fail(`invalid vertex ${j / 6}`);
    }
  }
  let offset = 0;
  for (const kind of ["solid", "quiet", "edge", "line"]) for (let level = 0; level < 3; level++) {
    for (const part of parts) {
      const [start, length] = part[kind][level];
      assert.equal(start, offset);
      assert.ok(length >= 0 && length % 3 === 0);
      // Frustum culling must contain the coordinates the GPU actually receives.
      for (let j = start; j < start + length; j++) {
        const index = indices[j];
        if (index >= count) assert.fail(`index ${index} >= ${count}`);
        for (let axis = 0; axis < 3; axis++) {
          const value = vertices[index * 6 + axis];
          if (value < part.lo[axis] || value > part.hi[axis]) {
            assert.fail(`${part.name} vertex ${index}, axis ${axis}: ${value} outside [${part.lo[axis]}, ${part.hi[axis]}]`);
          }
        }
      }
      offset += length;
    }
  }
  assert.equal(offset, indices.length);
  for (const { lo, hi, name } of parts) {
    assert.ok([...lo, ...hi].every(Number.isFinite) && lo.every((x, axis) => x <= hi[axis]), name);
  }
  for (const item of [...prints, ...signs]) {
    assert.ok([...item.c, ...item.u, ...item.v, ...item.n].every(Number.isFinite));
  }
  for (const { name } of prints) assert.ok(Object.hasOwn(SHEET, name), name);
});
