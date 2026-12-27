import { useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { prefersReducedMotion } from "@/lib/motion";

const OMEGA = 12;
const REST_DIST = 0.5;
const REST_VEL = 12;
const DRAG_THRESHOLD = 5;
const FLICK_VELOCITY = 0.35;

/** A physical slide belongs to one of three consecutive copies. Only the middle one is permanent. */
function connectCarousel(el: HTMLDivElement, total: number, select: (index: number) => void) {
  const events = new AbortController(), { signal } = events;
  const slides = [...el.querySelectorAll<HTMLElement>("[data-loop-index]")];
  const middle = (index: number) => total + index % total;
  let active = total, targets: number[] = [], copyWidth = 0, maxScroll = 0;
  let frame = 0, freeze = 0, scrollFrame = 0, settleFrame = 0, settleTimer = 0;
  let pos = 0, velocity = 0, lastTime = 0;
  const activate = (index: number) => { active = index; select(index); };
  const measure = () => {
    const origin = (slides[0]?.offsetParent === el ? 0 : el.offsetLeft) + el.clientWidth / 2;
    targets = slides.map((slide) => slide.offsetLeft + slide.offsetWidth / 2 - origin);
    copyWidth = targets[total]! - targets[0]!;
    maxScroll = el.scrollWidth - el.clientWidth;
  };
  const closest = () => {
    const x = el.scrollLeft;
    let lo = 0, hi = targets.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (x > (targets[mid]! + targets[mid + 1]!) / 2) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = velocity = 0;
  };
  const cancelSettle = () => {
    clearTimeout(settleTimer);
    cancelAnimationFrame(settleFrame);
    cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  };

  // Suppress scroll echoes and CSS transitions for the jump, never user input.
  const recenter = (index: number, offset = 0) => {
    const selected = middle(index), previous = el.scrollLeft;
    cancelAnimationFrame(freeze);
    el.dataset.jumping = "";
    el.scrollLeft = targets[selected]! + offset;
    if (frame) pos += el.scrollLeft - previous;
    activate(selected);
    freeze = requestAnimationFrame(() => {
      freeze = requestAnimationFrame(() => { delete el.dataset.jumping; freeze = 0; });
    });
  };
  const atRest = () => Math.abs(targets[active]! - pos) < REST_DIST && Math.abs(velocity) < REST_VEL;
  const finish = () => {
    stop();
    if (active !== middle(active)) recenter(active);
    else el.scrollLeft = targets[active]!;
  };
  const tick = (now: number) => {
    // Exact critically damped spring. Retargeting keeps its current position and velocity.
    const dt = Math.min(0.064, Math.max(0, (now - lastTime) / 1000)), decay = Math.exp(-OMEGA * dt);
    const target = targets[active]!, delta = pos - target, slope = velocity + OMEGA * delta;
    lastTime = now;
    pos = target + (delta + slope * dt) * decay;
    velocity = (velocity - OMEGA * slope * dt) * decay;
    if (atRest()) return finish();
    el.scrollLeft = pos;
    frame = requestAnimationFrame(tick);
  };
  const focus = (index: number) => {
    if (targets[index] === undefined || (frame && index === active)) return;
    cancelSettle();
    activate(index);
    if (!frame) { pos = el.scrollLeft; lastTime = performance.now(); }
    if (prefersReducedMotion() || atRest()) finish();
    else if (!frame) frame = requestAnimationFrame(tick);
  };
  const step = (direction: -1 | 1) => {
    let from = frame ? active : closest();
    if (targets[from + direction] === undefined) {
      let offset = el.scrollLeft - targets[from]!;
      const destination = targets[middle(from)]! + offset;
      if (copyWidth > 0 && maxScroll > 0) {
        if (destination < 0) offset += copyWidth;
        if (destination > maxScroll) offset -= copyWidth;
      }
      recenter(from, offset);
      from = middle(from);
    }
    focus(from + direction);
  };

  const settle = () => {
    const index = closest();
    if (index !== middle(index)) recenter(index, el.scrollLeft - targets[index]!);
    focus(middle(index));
  };
  const scheduleSettle = () => {
    if (frame || freeze || el.dataset.dragging) return;
    clearTimeout(settleTimer);
    cancelAnimationFrame(settleFrame);
    settleTimer = window.setTimeout(() => {
      let stable = 0, last = el.scrollLeft;
      const check = () => {
        stable = Math.abs(el.scrollLeft - last) < REST_DIST ? stable + 1 : 0;
        last = el.scrollLeft;
        if (stable >= 4) settle();
        else settleFrame = requestAnimationFrame(check);
      };
      settleFrame = requestAnimationFrame(check);
    }, 48);
  };
  el.addEventListener("scroll", () => {
    if (frame || freeze || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (frame || freeze) return;
      activate(closest());
      scheduleSettle();
    });
  }, { passive: true, signal });
  el.addEventListener("scrollend", scheduleSettle, { signal });

  let pointer: number | null = null, startX = 0, startLeft = 0, startSlide = 0, lastX = 0, lastMove = 0, speed = 0;
  let swallowTimer = 0;
  const swallow = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  el.addEventListener("pointerdown", (e) => {
    if (e.target instanceof Element && e.target.closest("video, [data-no-drag]")) return;
    cancelSettle();
    stop();
    if (e.pointerType !== "mouse" || e.button !== 0 || !e.isPrimary) return;
    pointer = e.pointerId;
    startX = lastX = e.clientX; lastMove = e.timeStamp;
    startLeft = el.scrollLeft; startSlide = closest();
  }, { signal });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - startX;
    if (!el.dataset.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* Continue without capture. */ }
      el.dataset.dragging = "true";
      cancelSettle();
      stop();
    }
    speed = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastMove);
    lastX = e.clientX; lastMove = e.timeStamp;
    if (copyWidth > 0 && maxScroll > copyWidth) {
      if (startLeft - dx < copyWidth * 0.25) startLeft += copyWidth;
      else if (startLeft - dx > maxScroll - copyWidth * 0.25) startLeft -= copyWidth;
    }
    el.scrollLeft = startLeft - dx;
  }, { signal });
  const release = (e: PointerEvent) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (!el.dataset.dragging) return;
    delete el.dataset.dragging;
    if (e.type !== "pointerup") return settle();
    clearTimeout(swallowTimer);
    el.addEventListener("click", swallow, { capture: true, once: true, signal });
    swallowTimer = window.setTimeout(() => el.removeEventListener("click", swallow, true), 80);
    if (e.timeStamp - lastMove <= 90 && Math.abs(speed) > FLICK_VELOCITY && closest() === startSlide) {
      velocity = -speed * 1000;
      step(speed < 0 ? 1 : -1);
    } else settle();
  };
  el.addEventListener("pointerup", release, { signal });
  el.addEventListener("pointercancel", release, { signal });
  el.addEventListener("lostpointercapture", release, { signal });
  el.addEventListener("dragstart", (e) => e.preventDefault(), { signal });

  const resize = () => {
    const previous = targets[active];
    measure();
    if (el.dataset.dragging || previous === targets[active]) return;
    cancelSettle();
    stop();
    recenter(active);
  };
  resize();
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  observer?.observe(el, { box: "border-box" });
  if (slides[0]) observer?.observe(slides[0]);
  if (!observer) window.addEventListener("resize", resize, { signal });

  return { focus, step, disconnect() {
    events.abort(); observer?.disconnect();
    cancelSettle(); stop(); clearTimeout(swallowTimer); cancelAnimationFrame(freeze);
    delete el.dataset.jumping;
    delete el.dataset.dragging;
  } };
}

export const useLoopCarousel = (total: number, ready = true) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof connectCarousel> | null>(null);
  const middleStart = total > 1 ? total : 0;
  const [activeLoopIndex, setActiveLoopIndex] = useState(middleStart);
  useIsomorphicLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!ready || !el) return;
    if (total <= 1) { setActiveLoopIndex(0); return; }
    api.current = connectCarousel(el, total, setActiveLoopIndex);
    return () => { api.current?.disconnect(); api.current = null; };
  }, [total, ready]);
  return {
    scrollerRef, activeIndex: total ? activeLoopIndex % total : 0, activeLoopIndex,
    loopCopies: total > 1 ? 3 : 1, middleStart,
    step: (direction: -1 | 1) => api.current?.step(direction),
    focusLoopIndex: (index: number) => api.current?.focus(index),
  };
};
