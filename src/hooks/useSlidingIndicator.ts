import { useCallback, useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { prefersReducedMotion } from "@/lib/motion";

export const slidingIndicatorTransition =
  "transition-[transform,width] duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

const HIDDEN_CLIP = "inset(0 100% 0 0)";
type ItemBox = { value: string; left: number; top: number; width: number; height: number; el: HTMLElement };
type LabelBox = { el: HTMLElement; left: number; right: number; width: number };
export type DragMetrics = { step: number; maxX: number; baseLeft: number };

const applyClips = (labels: LabelBox[], pillLeft: number, pillWidth: number) => {
  const pillRight = pillLeft + pillWidth;
  for (const l of labels) {
    const left = Math.max(0, Math.min(l.width, pillLeft - l.left));
    const right = Math.max(0, Math.min(l.width, l.right - pillRight));
    const clip = left + right >= l.width ? HIDDEN_CLIP : `inset(0 ${right}px 0 ${left}px)`;
    if (l.el.style.clipPath !== clip) l.el.style.clipPath = clip;
  }
};

/** Shared sliding pill with cached layout geometry (zero reflows during drag) and transition-synced label clips. */
export const useSlidingIndicator = (value: string, { position = null, itemsKey = "" }: { position?: number | null; itemsKey?: string } = {}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const selRef = useRef({ value, position });
  const cacheRef = useRef<{ items: ItemBox[]; labels: LabelBox[]; rootLeft: number; initialized: boolean }>({ items: [], labels: [], rootLeft: 0, initialized: false });
  const applyRef = useRef<((dragPos?: number | null) => void) | null>(null);

  const setDragPosition = useCallback((dragPos: number | null) => { selRef.current.position = dragPos; applyRef.current?.(dragPos); }, []);
  const getDragMetrics = useCallback((): DragMetrics => {
    const { items } = cacheRef.current;
    const first = items[0], second = items[1], last = items[items.length - 1];
    return first && second && last
      ? { step: Math.max(1, second.left - first.left), maxX: Math.max(0, last.left - first.left), baseLeft: first.left }
      : { step: 38, maxX: 38, baseLeft: 0 };
  }, []);

  useIsomorphicLayoutEffect(() => { selRef.current = { value, position }; applyRef.current?.(); }, [value, position, itemsKey]);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current, indicator = indicatorRef.current;
    if (!root || !indicator) return;
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let frame: number | null = null, disposed = false;
    const stopSync = () => { if (frame !== null) { cancelAnimationFrame(frame); frame = null; } };

    const measure = () => {
      const rr = root.getBoundingClientRect(), ox = rr.left + root.clientLeft - root.scrollLeft, oy = rr.top + root.clientTop - root.scrollTop;
      const items = Array.from(root.querySelectorAll<HTMLElement>("[data-indicator-value]")).map((el) => {
        const r = el.getBoundingClientRect();
        return { value: el.dataset.indicatorValue ?? "", left: r.left - ox, top: r.top - oy, width: r.width, height: r.height, el };
      });
      const labels = Array.from(root.querySelectorAll<HTMLElement>("[data-indicator-label]")).map((el) => {
        const r = el.getBoundingClientRect();
        return { el, left: r.left - ox, right: r.right - ox, width: r.width };
      });
      cacheRef.current = { items, labels, rootLeft: ox, initialized: cacheRef.current.initialized };
    };

    const apply = (overridePos?: number | null) => {
      stopSync();
      const cache = cacheRef.current, selected = selRef.current.value;
      const draggedPos = overridePos !== undefined ? overridePos : selRef.current.position;
      if (!cache.items.length) measure();
      const target = cache.items.find((i) => i.value === selected);
      if (!target?.width) {
        indicator.style.opacity = "0"; cache.initialized = false;
        for (const l of cache.labels) l.el.style.clipPath = l.el.parentElement === target?.el ? "inset(0)" : HIDDEN_CLIP;
        return;
      }
      const x = draggedPos === null ? target.left : (cache.items[0]?.left ?? target.left) + draggedPos;
      const animate = cache.initialized && draggedPos === null && !prefersReducedMotion();
      indicator.style.transition = animate ? "" : "none";
      indicator.style.width = `${target.width}px`; indicator.style.height = `${target.height}px`;
      indicator.style.top = `${target.top}px`; indicator.style.transform = `translate3d(${x}px, 0, 0)`; indicator.style.opacity = "1";
      cache.initialized = true;
      if (!animate) { applyClips(cache.labels, x, target.width); return; }
      const until = performance.now() + 340;
      const tick = (now: number) => {
        const pill = indicator.getBoundingClientRect();
        applyClips(cacheRef.current.labels, pill.left - cacheRef.current.rootLeft, pill.width);
        frame = now < until ? requestAnimationFrame(tick) : null;
      };
      frame = requestAnimationFrame(tick);
    };

    const onTransitionEnd = () => {
      stopSync();
      const target = cacheRef.current.items.find((i) => i.value === selRef.current.value);
      if (target?.width && selRef.current.position === null) applyClips(cacheRef.current.labels, target.left, target.width);
    };

    const refresh = () => { measure(); apply(); };
    applyRef.current = apply;
    refresh();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refresh);
    ro?.observe(root); cacheRef.current.items.forEach((i) => ro?.observe(i.el));
    indicator.addEventListener("transitionend", onTransitionEnd);
    media?.addEventListener?.("change", refresh);
    void document.fonts?.ready.then(() => { if (!disposed) refresh(); });
    return () => {
      disposed = true; stopSync(); applyRef.current = null; ro?.disconnect();
      indicator.removeEventListener("transitionend", onTransitionEnd); media?.removeEventListener?.("change", refresh);
    };
  }, [itemsKey]);

  return { rootRef, indicatorRef, setDragPosition, getDragMetrics };
};
