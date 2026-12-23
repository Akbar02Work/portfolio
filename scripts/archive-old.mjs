#!/usr/bin/env node
/** Rebuild the frozen pre-redesign site into public/old. Usage: npm run archive:old [-- <commitSha>] */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const frozenSnapshotRef = "c148376";
const archivePatch = path.join(root, "scripts", "archive-old-no-easter.patch");
const siteUrl = "https://www.akbar02work.com";

export const enforceArchiveHtml = (html, canonicalSiteUrl = siteUrl) => {
  const robotsTag = '<meta name="robots" content="noindex, nofollow" />';
  let out = /<meta\b[^>]*\bname\s*=\s*["']robots["'][^>]*>/i.test(html)
    ? html.replace(/<meta\b[^>]*\bname\s*=\s*["']robots["'][^>]*>/gi, () => robotsTag)
    : html.replace("<head>", () => `<head>\n  ${robotsTag}`);
  for (const src of ["https://www.akbar02work.xyz", canonicalSiteUrl]) {
    out = out
      .replaceAll(`content="${src}/"`, `content="${canonicalSiteUrl}/old/"`)
      .replaceAll(`content="${src}/og-image.png"`, `content="${canonicalSiteUrl}/old/og-image.png"`);
  }
  if (!out.includes("archive-return.css")) {
    out = out.replace("</head>", () => '  <link rel="stylesheet" href="/styles/archive-return.css" />\n</head>');
  }
  if (!out.includes('class="archive-return"')) {
    out = out.replace("</body>", () => '  <a class="archive-return" href="/">← Return to the current portfolio</a>\n</body>');
  }
  return out;
};

const runNpm = (args, cwd, env = {}) => {
  const opts = { cwd, stdio: "inherit", env: { ...process.env, ...env } };
  const npmCli = process.env.npm_execpath;
  if (npmCli && /\.[cm]?js$/i.test(npmCli)) return execFileSync(process.execPath, [npmCli, ...args], opts);
  return execFileSync("npm", args, { ...opts, shell: process.platform === "win32" });
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ref = process.argv[2] || frozenSnapshotRef;
  const commit = execFileSync("git", ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`], {
    cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
  }).trim();
  const isFrozenSnapshot = commit.startsWith(frozenSnapshotRef);
  const worktree = mkdtempSync(path.join(os.tmpdir(), "portfolio-old-"));
  const dest = path.join(root, "public", "old");
  let worktreeAdded = false;

  console.log(`Archiving ${commit} → public/old (base /old/)`);
  try {
    execFileSync("git", ["worktree", "add", "--detach", worktree, commit], { cwd: root, stdio: "inherit" });
    worktreeAdded = true;
    if (isFrozenSnapshot) {
      execFileSync("git", ["apply", archivePatch], { cwd: worktree, stdio: "inherit" });
    }
    runNpm(["ci"], worktree);
    runNpm(["run", "build"], worktree, { VITE_BASE_URL: "/old/" });

    rmSync(dest, { recursive: true, force: true });
    mkdirSync(path.dirname(dest), { recursive: true });
    const output = path.join(worktree, "dist");
    const excluded = new Set(
      (isFrozenSnapshot ? [
        "sitemap.xml", "android-chrome-192x192.png", "android-chrome-512x512.png",
        "projects/money-manager/placeholder.png", "projects/quiz-learnwords/placeholder.png", "projects/loyalist/placeholder.png",
      ] : []).map((f) => path.join(output, f)),
    );
    cpSync(output, dest, { recursive: true, filter: (src) => !excluded.has(src) });
    writeFileSync(path.join(dest, "robots.txt"), "User-agent: *\nDisallow: /\n");
    writeFileSync(path.join(dest, "ARCHIVE.txt"), `Frozen snapshot of portfolio @ ${commit}\nBuilt with VITE_BASE_URL=/old/\nRebuild: npm run archive:old\n`);
    const indexPath = path.join(dest, "index.html");
    if (existsSync(indexPath)) writeFileSync(indexPath, enforceArchiveHtml(readFileSync(indexPath, "utf8")));
    console.log(`Done: ${dest}`);
  } finally {
    try { if (worktreeAdded) execFileSync("git", ["worktree", "remove", "--force", worktree], { cwd: root, stdio: "inherit" }); }
    catch { /* Best-effort worktree unregister; always remove temp dir below. */ }
    rmSync(worktree, { recursive: true, force: true });
  }
}
