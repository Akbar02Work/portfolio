export const ROUTES = { HOME: "/", PROJECT_DETAIL: "/projects/:slug" } as const;
export const PROJECT_DETAIL_PREFIX = "/projects/";
export const buildProjectUrl = (slug: string) => `${PROJECT_DETAIL_PREFIX}${encodeURIComponent(slug)}`;
