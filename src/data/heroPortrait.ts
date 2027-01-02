// Keep both preloads and pictures in sync with --portrait-height in door.css.
export const HERO_PORTRAIT_SIZES =
  "(min-width:540px) and (max-height:550px) min(48svh, 28vw), (max-width:1000px) min(41svh, 100vw - 48px, 400px), min(58svh, 34vw, clamp(400px, min(47.5svh, 40vw - 176px, 20vw + 167px), 840px))";

export const heroPortraitSrcSet = (format: "avif" | "webp", assetUrl: (file: string) => string) => {
  const widths = format === "avif" ? [780, 1172, 1682] : [586, 752, 1172, 1682];
  return widths.map((width) => {
    const suffix = format === "webp" && width === 1172 ? "" : `-${width}`;
    return `${assetUrl(`creative/img/portrait${suffix}.${format}`)} ${width}w`;
  }).join(", ");
};
