/// <reference types="vite/client" />

const ABSOLUTE_SCHEME = /^(?:https?:|data:|mailto:|tel:|blob:)/i;

// HTTP URL parsing treats backslashes as separators and ignores tabs and line breaks.
export const withoutLeadingSlashes = (path: string) => path.replace(/^[/\\\t\r\n]+/, "");

export const withBase = (path: string): string =>
  ABSOLUTE_SCHEME.test(path) ? path : import.meta.env.BASE_URL + withoutLeadingSlashes(path);

export const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
