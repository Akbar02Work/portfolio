import { readdir, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const publicDir = path.resolve(process.cwd(), "public");
const force = process.argv.includes("--force");
const rasterExts = new Set([".png", ".jpg", ".jpeg"]);
const excluded = new Set([
  "android-chrome-192x192.png", "android-chrome-512x512.png", "apple-touch-icon.png",
  "favicon-16x16.png", "favicon-32x32.png", "og-image.png", "og-image-ru.png",
  "og-voicenotes.png", "og-voicenotes-ru.png", "og-lumingo.png", "og-lumingo-ru.png", "promo-v3-social.png",
]);
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

const collectRasterImages = async (dir: string): Promise<string[]> => {
  const images: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["old", "creative"].includes(entry.name) && path.resolve(dir) === publicDir) continue;
      images.push(...(await collectRasterImages(abs)));
    } else if (rasterExts.has(path.extname(entry.name).toLowerCase()) && !excluded.has(entry.name)) {
      images.push(abs);
    }
  }
  return images.sort();
};

const isFresh = async (sourceMtime: number, targetPath: string): Promise<boolean> => {
  try { return (await stat(targetPath)).mtimeMs >= sourceMtime; } catch { return false; }
};

const optimizeImage = async (sourcePath: string): Promise<boolean> => {
  const base = sourcePath.slice(0, -path.extname(sourcePath).length);
  const webpPath = `${base}.webp`;
  const avifPath = `${base}.avif`;
  const sourceStats = await stat(sourcePath);
  if (!force && await isFresh(sourceStats.mtimeMs, webpPath)) return false;

  const source = sharp(sourcePath).rotate();
  const wantAvif = !path.basename(sourcePath).startsWith("avatar");
  const [webpBuf, avifBuf] = await Promise.all([
    source.clone().webp({ quality: 82, effort: 6, smartSubsample: true }).toBuffer(),
    wantAvif ? source.clone().avif({ quality: 55, effort: 6, chromaSubsampling: "4:4:4" }).toBuffer() : Promise.resolve(null),
  ]);
  await writeFile(webpPath, webpBuf);

  const info = [`source ${kb(sourceStats.size)}`, `webp ${kb(webpBuf.length)}`];
  if (avifBuf && avifBuf.length < webpBuf.length) {
    await writeFile(avifPath, avifBuf);
    info.push(`avif ${kb(avifBuf.length)}`);
  } else {
    await rm(avifPath, { force: true });
    info.push(wantAvif ? "avif skipped (not smaller than webp)" : "avif skipped for portrait quality");
  }
  console.log(`${path.relative(process.cwd(), sourcePath)}: ${info.join(", ")}`);
  return true;
};

const images = await collectRasterImages(publicDir);
if (!images.length) {
  console.log("No raster images found to optimize.");
} else {
  const workers = Math.min(4, Math.max(1, os.availableParallelism()), images.length);
  let next = 0, encoded = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < images.length) {
      if (await optimizeImage(images[next++])) encoded++;
    }
  }));
  console.log(`Optimized ${encoded}/${images.length} raster images (${images.length - encoded} up-to-date); originals preserved.`);
}
