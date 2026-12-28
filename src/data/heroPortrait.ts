// Match public/creative/index.html. Size for the larger of the two layouts
// so crossing the door keeps the same image candidate in the browser cache.
export const HERO_PORTRAIT_SIZES =
  "(max-width:1000px) max(clamp(280px, 25vw + 150px, 400px), min(41svh, 95vw)), max(400px, min(58svh, 34vw))";

export const heroPortraitSrcSet = (format: "avif" | "webp", assetUrl: (file: string) => string) => {
  const widths = format === "avif" ? [780, 1172, 1682] : [586, 752, 1172, 1682];
  return widths.map((width) => {
    const suffix = format === "webp" && width === 1172 ? "" : `-${width}`;
    return `${assetUrl(`creative/img/portrait${suffix}.${format}`)} ${width}w`;
  }).join(", ");
};
