// Match .hero-portrait in src/index.css for both the preload and <picture>.
export const HERO_PORTRAIT_SIZES = "clamp(280px, 25vw + 150px, 400px)";

export const heroPortraitSrcSet = (format: "png" | "webp", assetUrl: (file: string) => string) =>
  [320, 480, 586, ...(format === "webp" ? [880] : [])].map((width) =>
    `${assetUrl(`avatar${width === 586 ? "" : `-${width}`}.${format}`)} ${width}w`
  ).join(", ");
