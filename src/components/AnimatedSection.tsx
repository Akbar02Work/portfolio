import { useEffect, useRef, useState, type ReactNode } from "react";
import { useBrowserState } from "@/lib/hydration";
import { prefersReducedMotion } from "@/lib/motion";

export const AnimatedSection = ({ children, className = "", delay = 0 }: {
  children: ReactNode; className?: string; delay?: number;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [reduceMotion, setReduceMotion] = useBrowserState(prefersReducedMotion, false);
  const [state, setState] = useState<{ visible: boolean; instant: boolean }>(() => ({
    visible: reduceMotion, instant: reduceMotion,
  }));

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      setReduceMotion(mq.matches);
      if (mq.matches) setState({ visible: true, instant: true });
    };
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, [setReduceMotion]);

  useEffect(() => {
    if (reduceMotion) { setState({ visible: true, instant: true }); return; }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setState({ visible: true, instant: false }); return; }
    let handled = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const passed = entry.boundingClientRect.top < 0;
      const deepRestore = !handled && window.scrollY >= window.innerHeight;
      handled = true;
      if (entry.isIntersecting || passed) {
        setState({ visible: true, instant: passed || deepRestore });
        observer.disconnect();
      }
    }, { threshold: 0.1, rootMargin: "0px 0px 200px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduceMotion]);

  const instant = reduceMotion || state.instant;
  const visible = reduceMotion || state.visible;
  return (
    <div
      ref={ref}
      className={`${instant ? "transition-none" : "transition-[opacity,transform] duration-700 ease-out"} ${className} ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
      style={{ transitionDelay: instant ? "0ms" : `${delay}ms` }}
    >
      {children}
    </div>
  );
};
