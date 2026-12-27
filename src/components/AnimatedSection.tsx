import { useEffect, useRef, type ReactNode } from "react";

export const AnimatedSection = ({ children, delay }: { children: ReactNode; delay: number }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!el?.animate || reduce?.matches || typeof IntersectionObserver === "undefined") return;

    // Leave the HTML readable even when scripts never run. Never hide content
    // somebody is already reading while the page loads or restores their place.
    let first = true, animation: Animation | undefined;
    const stop = () => { observer.disconnect(); animation?.cancel(); };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const top = entry.boundingClientRect.top;
      const alreadyVisible = first && (top < innerHeight || scrollY >= innerHeight);
      first = false;
      if (!entry.isIntersecting && top >= 0) return;
      observer.disconnect();
      if (alreadyVisible || top < 0) return;
      animation = el.animate([
        { opacity: 0, transform: "translateY(1.5rem)" },
        { opacity: 1, transform: "translateY(0)" },
      ], { delay, duration: 700, easing: "cubic-bezier(0, 0, 0.2, 1)", fill: "backwards" });
    }, { threshold: 0.1, rootMargin: "0px 0px 200px 0px" });
    observer.observe(el);
    reduce?.addEventListener?.("change", stop, { once: true });
    return () => { stop(); reduce?.removeEventListener?.("change", stop); };
  }, [delay]);

  return <div ref={ref}>{children}</div>;
};
