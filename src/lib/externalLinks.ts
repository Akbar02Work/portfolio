const ALLOWED_DOMAINS = [
  "github.com",
  "linkedin.com",
  "t.me",
  "play.google.com",
  ...(import.meta.env.PROD ? [] : ["lumingo.me"]),
];

export const isAllowedExternalUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_DOMAINS.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
  } catch {
    return false;
  }
};
