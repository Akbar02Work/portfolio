import { useCallback, useEffect, useRef, useState } from "react";
import { scrollBehavior } from "@/lib/motion";

type Options<T extends string> = { isHome: boolean; pathname: string; sectionIds: readonly T[]; detailSection: T | ""; homeSection: T; offsetPx: number };
const INTERRUPT_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
const INTERRUPT_EVENTS = ["wheel", "touchstart", "touchmove", "pointerdown"] as const;

export const useActiveSection = <T extends string>({ isHome, pathname, sectionIds, detailSection, homeSection, offsetPx }: Options<T>) => {
  const [activeSection, setActiveSection] = useState<T | "">(isHome ? homeSection : detailSection);
  const observedRef = useRef(activeSection), cleanupRef = useRef<(() => void) | null>(null);

  const updateActive = useCallback((next: T | "") => {
    observedRef.current = next;
    if (!cleanupRef.current) setActiveSection((prev) => (prev === next ? prev : next));
  }, []);

  const scrollToSection = useCallback((sectionId: T) => {
    const section = document.getElementById(sectionId);
    if (sectionId !== homeSection && !section) return;
    cleanupRef.current?.(); setActiveSection(sectionId);
    let timer = 0;
    const finish = () => {
      window.clearTimeout(timer); window.removeEventListener("scroll", onScroll);
      INTERRUPT_EVENTS.forEach((ev) => window.removeEventListener(ev, interrupt));
      window.removeEventListener("keydown", onKeyDown); cleanupRef.current = null;
    };
    function interrupt(e?: Event) {
      if ((e?.type === "pointerdown" || e?.type === "touchstart") && e.target instanceof Element && e.target.closest("[data-nav-section]")) return;
      finish(); window.scrollTo({ top: window.scrollY, behavior: "instant" }); setActiveSection(observedRef.current);
    }
    function onKeyDown(e: KeyboardEvent) { if (!e.defaultPrevented && INTERRUPT_KEYS.has(e.key)) interrupt(); }
    function onScroll() { window.clearTimeout(timer); timer = window.setTimeout(() => { finish(); setActiveSection(observedRef.current); }, 160); }

    cleanupRef.current = finish;
    window.addEventListener("scroll", onScroll, { passive: true });
    INTERRUPT_EVENTS.forEach((ev) => window.addEventListener(ev, interrupt, { passive: true }));
    window.addEventListener("keydown", onKeyDown);
    onScroll();
    if (sectionId === homeSection) window.scrollTo({ top: 0, behavior: scrollBehavior() });
    else section?.scrollIntoView({ behavior: scrollBehavior() });
  }, [homeSection]);

  useEffect(() => () => cleanupRef.current?.(), [isHome, pathname]);

  useEffect(() => {
    if (!isHome) { updateActive(detailSection); return; }
    const sections = sectionIds.map((id) => document.getElementById(id)).filter((s): s is HTMLElement => Boolean(s));
    if (!sections.length) { updateActive(homeSection); return; }
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Set<HTMLElement>(), topMargin = window.innerHeight > offsetPx + 40 ? offsetPx : 0;
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) visible.add(e.target as HTMLElement); else visible.delete(e.target as HTMLElement);
      if (!visible.size) return;
      let best = sections[0]!, bestDist = Infinity;
      for (const el of visible) { const d = Math.abs(el.getBoundingClientRect().top - offsetPx); if (d < bestDist) { bestDist = d; best = el; } }
      updateActive(best.id as T);
    }, { rootMargin: `-${topMargin}px 0px -20% 0px`, threshold: [0, 0.25, 0.5, 0.75, 1] });
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [detailSection, homeSection, isHome, offsetPx, pathname, sectionIds, updateActive]);

  return { activeSection, setActiveSection, scrollToSection };
};
