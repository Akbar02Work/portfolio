import { useCallback, useEffect, useRef, type MouseEvent } from "react";
import { scrollBehavior } from "@/lib/motion";

const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

export const useEasterLogo = ({
  pathname, homePath, onUnlock, clicksRequired = 3, clickWindowMs = 1600,
}: { pathname: string; homePath: string; onUnlock: () => void; clicksRequired?: number; clickWindowMs?: number }) => {
  const countRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const reset = useCallback(() => {
    countRef.current = 0;
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  }, []);

  useEffect(() => reset, [pathname, reset]);

  const handleLogoClick = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    if (trimSlash(pathname) !== trimSlash(homePath)) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    if (++countRef.current >= clicksRequired) { reset(); onUnlock(); return; }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(reset, clickWindowMs);
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, [clickWindowMs, clicksRequired, homePath, onUnlock, pathname, reset]);

  return { handleLogoClick };
};
