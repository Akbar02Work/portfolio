import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const fixturesRoot = path.join(root, "test-results");
mkdirSync(fixturesRoot, { recursive: true });

test("archive rejects shell syntax as a ref before writing anything", () => {
  const marker = path.join(fixturesRoot, "archive-shell-marker");
  const result = spawnSync(
    process.execPath,
    [path.join(root, "scripts/archive-old.mjs"), `HEAD; touch '${marker}'; #`],
    { encoding: "utf8" },
  );
  assert.notEqual(result.status, 0);
  assert.equal(existsSync(marker), false);
});
