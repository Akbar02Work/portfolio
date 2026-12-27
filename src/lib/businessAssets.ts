declare const __BUSINESS_ASSETS__: {
  urls: Record<string, string>;
  srcSets: Record<string, [string, number][]>;
};

const assets = typeof __BUSINESS_ASSETS__ === "undefined" ? undefined : __BUSINESS_ASSETS__;
const key = (url: string) => url.replace(/^\//, "").replace(/\?.*$/, "");

export const businessAsset = (url: string) =>
  import.meta.env.BASE_URL + (assets?.urls[key(url)] ?? url.replace(/^\//, ""));

export const previewSrcSet = (url: string) => assets?.srcSets[key(url)]
  ?.map(([file, width]) => `${import.meta.env.BASE_URL}${file} ${width}w`).join(", ");
