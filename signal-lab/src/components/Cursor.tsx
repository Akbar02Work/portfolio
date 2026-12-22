import { useEffect, useRef } from "react";

export function Cursor() {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current, dot = dotRef.current, ringEl = ringRef.current, labelEl = labelRef.current;
    if (!root || !dot || !ringEl || !labelEl) return;
    let raf = 0, running = false, tx = -100, ty = -100, rx = -100, ry = -100, lastLabel = "";

    const tick = () => {
      rx += (tx - rx) * 0.22;
      ry += (ty - ry) * 0.22;
      ringEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      if (Math.hypot(tx - rx, ty - ry) > 0.1) raf = requestAnimationFrame(tick);
      else running = false;
    };
    const onMove = (e: PointerEvent) => {
      tx = e.clientX; ty = e.clientY;
      dot.style.transform = `translate3d(${tx}px, ${ty}px, 0) translate(-50%, -50%)`;
      if (!running) { running = true; raf = requestAnimationFrame(tick); }
    };
    const onOver = (e: PointerEvent) => {
      const hoverable = (e.target as HTMLElement | null)?.closest<HTMLElement>("a, button, [data-cursor='hover']");
      const label = hoverable?.dataset.cursorLabel?.trim() ?? "";
      root.classList.toggle("is-hover", Boolean(hoverable));
      root.classList.toggle("has-label", Boolean(label));
      if (label !== lastLabel) { lastLabel = label; labelEl.textContent = label; }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.style.cursor = "none";
    return () => {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      document.documentElement.style.cursor = "";
    };
  }, []);

  return (
    <div className="cursor" ref={rootRef} aria-hidden="true">
      <div className="cursor__dot" ref={dotRef} />
      <div className="cursor__ring" ref={ringRef}><span className="cursor__label" ref={labelRef} /></div>
    </div>
  );
}
