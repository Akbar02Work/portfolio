import { withBase } from "@/lib/urls";

const DEV_CREATIVE_URL = "https://127.0.0.1:2618/";

export const getCreativeUrl = (): string => {
  const fromEnv = import.meta.env.VITE_CREATIVE_URL?.trim();
  const dest = new URL(fromEnv || (import.meta.env.DEV ? DEV_CREATIVE_URL : withBase("creative/")), window.location.origin);
  if (!dest.pathname.endsWith("/")) dest.pathname += "/";
  dest.searchParams.set("intro", "1");
  return dest.href;
};

export const getOldUrl = (): string => withBase("old/");
