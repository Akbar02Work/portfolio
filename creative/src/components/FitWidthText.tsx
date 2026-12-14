import { useLayoutEffect, useRef, type ReactNode } from "react";

export function FitWidthText({ className, children, deps = [] }: { className?: string; children: ReactNode; deps?: unknown[] }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current, parent = el?.parentElement;
    if (!el || !parent) return;
    let disposed = false;
    // scrollWidth ignores CSS transform — no need to reset scaleX(1) and force reflow.
    const fit = () => {
      if (disposed) return;
      const available = parent.clientWidth, natural = el.scrollWidth;
      if (available > 0 && natural > 0) el.style.transform = `scaleX(${available / natural})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(parent);
    void document.fonts?.ready.then(fit);
    return () => { disposed = true; ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return <em ref={ref} className={className}>{children}</em>;
}
