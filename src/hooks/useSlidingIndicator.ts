import { useRef, type CSSProperties } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

/** Measure the resting positions only. CSS moves the background and the label masks together. */
export const useSlidingIndicator = (value: string) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const step = useRef(40);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-indicator-value]")];
    const measure = () => {
      const boxes = items.map((item) => item.getBoundingClientRect());
      const first = boxes[0];
      if (!first?.width) return;
      if (boxes[1]) step.current = boxes[1].left - first.left;
      items.forEach((item, index) => {
        const { left, width } = boxes[index]!, key = item.dataset.indicatorValue;
        const x = `${left - first.left}px`;
        root.style.setProperty(`--${key}-left`, x);
        root.style.setProperty(`--${key}-width`, `${width}px`);
        item.style.setProperty("--label-left", x);
      });
      root.dataset.measured = "";
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    items.forEach((item) => observer?.observe(item));
    if (!observer) window.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  const style = {
    "--indicator-x": `var(--drag-x, var(--${value}-left))`,
    "--indicator-width": `var(--${value}-width)`,
  } as CSSProperties;
  return { rootRef, style, step };
};
