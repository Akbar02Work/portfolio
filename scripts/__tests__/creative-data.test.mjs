import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "../../public/creative/js/town-build.js";
import { SHEET } from "../../public/creative/js/town-print.js";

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
  for (const index of indices) if (index >= count) assert.fail(`index ${index} >= ${count}`);
  let offset = 0;
  for (const kind of ["solid", "quiet", "edge", "line"]) for (let level = 0; level < 3; level++) {
    for (const part of parts) {
      const [start, length] = part[kind][level];
      assert.equal(start, offset);
      assert.ok(length >= 0 && length % 3 === 0);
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
