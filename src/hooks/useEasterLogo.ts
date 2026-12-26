import { useCallback, useEffect, useRef, type MouseEvent } from "react";
import { scrollBehavior } from "@/lib/motion";
import { trimSlash } from "@/lib/urls";
import { hasModifier } from "@/lib/click";

const CLICKS_REQUIRED = 3, CLICK_WINDOW_MS = 1600;

export const useEasterLogo = ({
  pathname, homePath, onUnlock,
}: { pathname: string; homePath: string; onUnlock: () => void }) => {
  const countRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const reset = useCallback(() => {
    countRef.current = 0;
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  }, []);

  useEffect(() => reset, [pathname, reset]);

  const handleLogoClick = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    if (trimSlash(pathname) !== trimSlash(homePath)) return;
    if (e.button !== 0 || hasModifier(e)) return;
    e.preventDefault();
    if (++countRef.current >= CLICKS_REQUIRED) { reset(); onUnlock(); return; }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(reset, CLICK_WINDOW_MS);
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, [homePath, onUnlock, pathname, reset]);

  return { handleLogoClick };
};
