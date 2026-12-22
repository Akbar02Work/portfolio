#!/usr/bin/env node
/** Build or verify the Signal Lab embed (the previous Creative) without depending on the Git index. */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = path.join(root, "signal-lab");
const output = path.join(app, "dist");
const destination = path.join(root, "public", "signal-lab");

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
  if (!existsSync(path.join(app, "node_modules", ".bin", "tsc"))) {
    console.log("Installing Signal Lab dependencies from its lockfile …");
    runNpm(["ci"], { cwd: app, stdio: "inherit" });
  }
  runNpm(["run", "build"], {
    cwd: app,
    stdio: "inherit",
    env: { ...process.env, VITE_BASE_URL: "/signal-lab/", VITE_BUSINESS_URL: "/" },
  });
  writeFileSync(path.join(output, "ARCHIVE.txt"), "Signal Lab, the previous Creative (portfolio-wow), embedded with VITE_BASE_URL=/signal-lab/\nRebuild: npm run build:signal-lab\n");

  if (process.argv.includes("--check")) {
    const diffs = diffDirectories(output, destination);
    if (diffs.length) {
      console.error(`Signal Lab embed is stale (${diffs.length} files). Run npm run build:signal-lab.`);
      process.exitCode = 1;
    } else {
      console.log("Signal Lab embed matches the source build byte for byte.");
    }
  } else {
    rmSync(destination, { recursive: true, force: true });
    cpSync(output, destination, { recursive: true, filter: isGeneratedAsset });
    console.log(`Embedded Signal Lab at ${destination}`);
  }
}
