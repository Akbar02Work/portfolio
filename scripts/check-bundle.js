import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

export function extractInitialAssets(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, "");
  const refs = Array.from(
    clean.matchAll(/<(?:script|link)\b(?![^>]*\brel\s*=\s*["']?prefetch\b)[^>]*(?:src|href)\s*=\s*["']?([^"'\s>]+)/gi),
    (m) => m[1],
  );
  return [...new Set(
    refs
      .filter((ref) => /\/assets\/[^?#]+\.(?:js|css)(?:[?#].*)?$/.test(ref))
      .map((ref) => ref.split("/assets/")[1]?.split(/[?#]/)[0])
      .filter(Boolean),
  )];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const maxKb = Number(process.env.MAX_BUNDLE_SIZE_KB ?? 150);
  const args = process.argv.slice(2);
  const checkAll = args.includes("--all");
  const distDir = path.resolve(process.cwd(), args.find((a) => !a.startsWith("-")) ?? "dist");
  const label = checkAll ? "Complete JS/CSS payload" : "Initial payload";
  const indexPath = path.join(distDir, "index.html");
  const assetsDir = path.join(distDir, "assets");

  const fail = (msg) => { console.error(msg); process.exit(1); };
  if (!Number.isFinite(maxKb) || maxKb <= 0) fail("MAX_BUNDLE_SIZE_KB must be a positive number.");
  if (!existsSync(indexPath)) fail(`Missing build output: ${indexPath}\nRun \`npm run build\` before \`npm run check:bundle\`.`);
  if (checkAll && !existsSync(assetsDir)) fail(`Missing assets directory: ${assetsDir}`);

  const files = checkAll
    ? readdirSync(assetsDir).filter((f) => /\.(?:js|css)$/.test(f)).sort()
    : extractInitialAssets(readFileSync(indexPath, "utf8"));
  if (!files.length) fail("No initial JavaScript or CSS assets found in dist/index.html.");

  const assets = files.map((file) => {
    const filePath = path.join(assetsDir, file);
    if (!existsSync(filePath)) fail(`Missing initial asset referenced by dist/index.html: ${file}`);
    const contents = readFileSync(filePath);
    return { file, raw: contents.byteLength / 1024, gzip: gzipSync(contents).byteLength / 1024 };
  });
  const total = assets.reduce((sum, a) => sum + a.gzip, 0);

  console.log(`${label} assets (raw / gzip):`);
  for (const a of assets) console.log(` - ${a.file}: ${a.raw.toFixed(2)} KB / ${a.gzip.toFixed(2)} KB`);
  console.log(`${label} total (gzip): ${total.toFixed(2)} KB`);
  if (total > maxKb) fail(`\n${label} budget exceeded: ${total.toFixed(2)} KB > ${maxKb.toFixed(2)} KB.`);
  console.log(`\n${label} budget OK: ${total.toFixed(2)} KB <= ${maxKb.toFixed(2)} KB.`);
}
