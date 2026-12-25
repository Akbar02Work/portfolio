export const ENGLISH: Map<string, string>;
export const STRAY: RegExp;
export function englishPage(html: string, page: string): string;
export function moveStyle(css: string, from: string): string;
export function neighbours(code: string): string[];
export function releaseCreative(dist: string, base?: string): Promise<string>;
