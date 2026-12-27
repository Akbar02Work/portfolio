export const creativePages: Array<{
  file: string; lang: "ru" | "en"; path: string; slug: string; name: string;
  alternates: Array<{ hrefLang: string; path: string }>;
}>;
export const ENGLISH: Map<string, string>;
export const STRAY: RegExp;
export function englishPage(html: string, page: string): string;
export function neighbours(code: string): string[];
export function releaseCreative(dist: string, base?: string): Promise<string>;
