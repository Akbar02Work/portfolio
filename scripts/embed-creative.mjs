#!/usr/bin/env node
/** Build or verify the Creative embed without depending on the Git index. */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const creative = path.join(root, "creative");
const output = path.join(creative, "dist");
const destination = path.join(root, "public", "creative");

export const isGeneratedAsset = (name) => path.basename(name) !== ".DS_Store";

export const listGeneratedFiles = (dir, prefix = "") => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(({ name }) => isGeneratedAsset(name))
    .flatMap((e) => {
      const rel = path.join(prefix, e.name);
      return e.isDirectory() ? listGeneratedFiles(path.join(dir, e.name), rel) : [rel];
    })
    .sort();
};

export const diffDirectories = (expectedDir, actualDir) => {
  const expSet = new Set(listGeneratedFiles(expectedDir));
  const actSet = new Set(listGeneratedFiles(actualDir));
  return [...new Set([...expSet, ...actSet])].filter((name) => {
    if (!expSet.has(name) || !actSet.has(name)) return true;
    const a = path.join(expectedDir, name), b = path.join(actualDir, name);
    return statSync(a).size !== statSync(b).size || !readFileSync(a).equals(readFileSync(b));
  });
};

const runNpm = (args, options) => {
  const npmCli = process.env.npm_execpath;
  if (npmCli && /\.[cm]?js$/i.test(npmCli)) return execFileSync(process.execPath, [npmCli, ...args], options);
  return execFileSync("npm", args, { ...options, shell: process.platform === "win32" });
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(path.join(creative, "node_modules", ".bin", "tsc"))) {
    console.log("Installing Creative dependencies from its lockfile …");
    runNpm(["ci"], { cwd: creative, stdio: "inherit" });
  }
  runNpm(["run", "build"], {
    cwd: creative,
    stdio: "inherit",
    env: { ...process.env, VITE_BASE_URL: "/creative/", VITE_BUSINESS_URL: "/" },
  });
  writeFileSync(path.join(output, "ARCHIVE.txt"), "Creative (portfolio-wow) embedded with VITE_BASE_URL=/creative/\nRebuild: npm run embed:creative\n");

  if (process.argv.includes("--check")) {
    const diffs = diffDirectories(output, destination);
    if (diffs.length) {
      console.error(`Creative embed is stale (${diffs.length} files). Run npm run build:creative.`);
      process.exitCode = 1;
    } else {
      console.log("Creative embed matches the source build byte for byte.");
    }
  } else {
    rmSync(destination, { recursive: true, force: true });
    cpSync(output, destination, { recursive: true, filter: isGeneratedAsset });
    console.log(`Embedded Creative at ${destination}`);
  }
}
