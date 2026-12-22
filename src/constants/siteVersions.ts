import { withBase } from "@/lib/urls";

const DEV_SIGNAL_LAB_URL = "https://127.0.0.1:2618/";

export const getCreativeUrl = (): string => withBase("creative/");

/** The previous Creative: a separate app with its own dev server and an intro on request. */
export const getSignalLabUrl = (): string => {
  const fromEnv = import.meta.env.VITE_SIGNAL_LAB_URL?.trim();
  const dest = new URL(fromEnv || (import.meta.env.DEV ? DEV_SIGNAL_LAB_URL : withBase("signal-lab/")), window.location.origin);
  if (!dest.pathname.endsWith("/")) dest.pathname += "/";
  dest.searchParams.set("intro", "1");
  return dest.href;
};

export const getOldUrl = (): string => withBase("old/");
