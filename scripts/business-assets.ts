import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Plugin } from "vite";

// Keep the stable public URLs for existing links. Only content-addressed copies
// under /assets get the immutable cache policy.
export async function businessAssets() {
  const files = new Map<string, Buffer>();
  const urls: Record<string, string> = {};
  const srcSets: Record<string, [string, number][]> = {};

  function add(name: string, bytes: Buffer) {
    const hash = createHash("sha256").update(bytes).digest("base64url").slice(0, 8);
    const { name: stem, ext } = path.parse(name);
    const file = `assets/${stem}-${hash}${ext}`;
    files.set(file, bytes);

    return file;
  }

  const names = globSync(["avatar*.{png,webp}", "fonts/Geist*.woff2", "scripts/theme-init.js",
    "projects/previews/lumingo.webp", "projects/voicenotes/*-poster.webp"], { cwd: "public" });
  for (const name of names.sort()) {
    const bytes = readFileSync(path.join("public", name));
    const original = add(name, bytes);
    urls[name] = original;
    if (!name.startsWith("projects/")) continue;
    const { width } = await sharp(bytes).metadata();
    const widths = name.endsWith("-poster.webp") ? [360, 512] : [640, 960];
    const candidates: [string, number][] = [];
    for (const size of widths.filter((size) => size < width)) {
      const resized = await sharp(bytes).resize(size).webp({ quality: 84, effort: 5 }).toBuffer();
      candidates.push([add(name.replace(".webp", `-${size}.webp`), resized), size]);
    }
    srcSets[name] = [...candidates, [original, width]];
  }

  const plugin: Plugin = {
    name: "business-assets",
    buildStart() {
      for (const [fileName, source] of files) this.emitFile({ type: "asset", fileName, source });
    },
  };
  return { urls, srcSets, plugin };
}
