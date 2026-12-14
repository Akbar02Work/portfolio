const ABSOLUTE_SCHEME = /^(?:https?:|data:|mailto:|tel:|blob:)/i;

export const withBase = (path: string): string =>
  ABSOLUTE_SCHEME.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;
