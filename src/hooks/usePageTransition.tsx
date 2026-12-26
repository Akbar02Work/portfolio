import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, type LinkProps, type NavigateOptions, type To } from "react-router-dom";
import { prefersReducedMotion } from "@/lib/motion";
import { hasModifier } from "@/lib/click";

type TransitionPhase = "idle" | "cover" | "reveal";
type PageTransitionContextValue = {
  isTransitioning: boolean;
  navigateWithTransition: (to: To, options?: NavigateOptions) => void;
  runWithTransition: (update: () => void, options?: { waitForMedia?: boolean; instantStyles?: boolean }) => void;
};

// eslint-disable-next-line react-refresh/only-export-components
export const PageTransitionContext = createContext<PageTransitionContextValue | null>(null);

const COVER_MS = 304, REVEAL_MS = 304, EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const abortableTimeout = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  if (signal.aborted) { resolve(); return; }
  let t = 0;
  const done = () => { window.clearTimeout(t); signal.removeEventListener("abort", done); resolve(); };
  t = window.setTimeout(done, ms);
  signal.addEventListener("abort", done, { once: true });
});

const waitForVisibleMedia = async (signal: AbortSignal) => {
  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
  };
  const images = Array.from(document.images).filter(inView);
  for (const v of document.querySelectorAll<HTMLVideoElement>("video[poster]")) {
    if (!inView(v)) continue;
    const img = new Image(); img.src = v.poster; images.push(img);
  }
  await Promise.race([abortableTimeout(1500, signal), Promise.all(images.map((i) => i.decode().catch(() => {})))]);
};

export function PageTransitionProvider({ children, preloadRoute }: { children: ReactNode; preloadRoute?: (to: To) => void }) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<TransitionPhase>("idle");
  const [background, setBackground] = useState<string>();
  const overlayRef = useRef<HTMLDivElement>(null), busyRef = useRef(false), abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); document.documentElement.classList.remove("instant-styles"); busyRef.current = false; }, []);

  const runWithTransition = useCallback<PageTransitionContextValue["runWithTransition"]>((update, options) => {
    if (busyRef.current) return;
    if (prefersReducedMotion()) { update(); return; }
    busyRef.current = true;
    const ac = new AbortController(); abortRef.current = ac;
    setBackground(overlayRef.current ? getComputedStyle(overlayRef.current).backgroundColor : undefined);

    void (async () => {
      try {
        setPhase("cover");
        await abortableTimeout(COVER_MS, ac.signal);
        if (ac.signal.aborted) return;
        if (options?.instantStyles) document.documentElement.classList.add("instant-styles");
        try { update(); } catch (err) { console.error("Transition update failed", err); }
        await nextFrame(); await nextFrame();
        if (ac.signal.aborted) return;
        if (options?.waitForMedia) await waitForVisibleMedia(ac.signal);
        document.documentElement.classList.remove("instant-styles");
        if (ac.signal.aborted) return;
        setPhase("reveal");
        await abortableTimeout(REVEAL_MS, ac.signal);
      } finally {
        document.documentElement.classList.remove("instant-styles");
        if (!ac.signal.aborted) { setPhase("idle"); setBackground(undefined); }
        busyRef.current = false;
      }
    })();
  }, []);

  const navigateWithTransition = useCallback((to: To, options?: NavigateOptions) => {
    if (!busyRef.current) preloadRoute?.(to);
    runWithTransition(() => navigate(to, options));
  }, [navigate, preloadRoute, runWithTransition]);

  const isTransitioning = phase !== "idle";
  const value = useMemo(() => ({ navigateWithTransition, runWithTransition, isTransitioning }), [navigateWithTransition, runWithTransition, isTransitioning]);
  const transform = phase === "cover" ? "translate3d(0, 0, 0)" : phase === "reveal" ? "translate3d(0, -101%, 0)" : "translate3d(0, 101%, 0)";

  return (
    <PageTransitionContext.Provider value={value}>
      {children}
      <div
        ref={overlayRef} className="page-transition-overlay" data-phase={phase} aria-hidden="true"
        style={{
          transform, backgroundColor: background,
          transition: phase === "idle" ? "none" : `transform ${phase === "cover" ? COVER_MS : REVEAL_MS}ms ${EASE}`,
          visibility: phase === "idle" ? "hidden" : "visible",
          pointerEvents: phase === "idle" ? "none" : "auto",
        }}
      />
    </PageTransitionContext.Provider>
  );
}

export function ViewTransitionLink({ onClick, to, replace, state, preventScrollReset, relative, ...rest }: LinkProps) {
  const ctx = useContext(PageTransitionContext);
  const navigate = useNavigate();
  return (
    <Link
      to={to} replace={replace} state={state} preventScrollReset={preventScrollReset} relative={relative}
      onClick={(e) => {
        onClick?.(e);
        if (rest.reloadDocument || (rest.target && rest.target !== "_self") || e.defaultPrevented || e.button !== 0 || hasModifier(e)) return;
        e.preventDefault();
        if (ctx) ctx.navigateWithTransition(to, { replace, state, preventScrollReset, relative });
        else navigate(to, { replace, state, preventScrollReset, relative });
      }}
      {...rest}
    />
  );
}
