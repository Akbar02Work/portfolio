import { useCallback, useEffect, useRef, useState } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { prefersReducedMotion } from "@/lib/motion";

const LOOP_COPIES = 3;
const OMEGA = 12;
const REST_DIST = 0.5;
const REST_VEL = 12;
const DRAG_THRESHOLD = 5;
const FLICK_VELOCITY = 0.35;

export const wrapRealIndex = (index: number, total: number): number =>
  total <= 0 ? 0 : ((index % total) + total) % total;

export const toMiddleIndex = (loopIndex: number, total: number): number =>
  total <= 1 ? 0 : total + wrapRealIndex(loopIndex, total);

/** Exact closed-form critically damped spring step (zero sub-stepping drift). */
export const stepCriticallyDampedSpring = (pos: number, vel: number, target: number, dt: number) => {
  const x0 = pos - target, decay = Math.exp(-OMEGA * dt);
  return {
    pos: target + (x0 + (vel + OMEGA * x0) * dt) * decay,
    vel: (vel - OMEGA * (vel + OMEGA * x0) * dt) * decay,
  };
};

type Metrics = { nodes: HTMLElement[]; centers: number[]; targets: number[]; indices: number[]; copyWidth: number; maxScroll: number };
type Motion = { frame: number | null; pos: number; vel: number; target: number; lastTime: number; onDone?: () => void };

export const useLoopCarousel = <T extends HTMLElement = HTMLDivElement>(total: number) => {
  const loopCopies = total === 1 ? 1 : LOOP_COPIES;
  const middleStart = total === 1 ? 0 : total;
  const scrollerRef = useRef<T>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeLoopIndex, setActiveLoopIndex] = useState(middleStart);

  const stateRef = useRef({
    metrics: { nodes: [], centers: [], targets: [], indices: [], copyWidth: 0, maxScroll: 0 } as Metrics,
    motion: { frame: null, pos: 0, vel: 0, target: 0, lastTime: 0 } as Motion,
    jumping: false, dragging: false, animatingTo: null as number | null,
    settleTimer: 0, settleRaf: 0, freezeRaf: 0, activeLoop: middleStart,
  });
  stateRef.current.activeLoop = activeLoopIndex;

  const ctrl = useRef({
    total, loopCopies, middleStart,
    applyActive: (loopIndex: number) => {
      if (ctrl.current.total <= 0) return;
      setActiveLoopIndex(loopIndex);
      setActiveIndex(wrapRealIndex(loopIndex, ctrl.current.total));
    },
    measure: (): Metrics => {
      const el = scrollerRef.current;
      if (!el) return stateRef.current.metrics;
      const nodes = Array.from(el.querySelectorAll<HTMLElement>("[data-loop-index]"));
      const half = el.clientWidth / 2;
      const baseOffset = nodes[0]?.offsetParent === el ? 0 : el.offsetLeft;
      const centers: number[] = [], targets: number[] = [], indices: number[] = [];
      for (const node of nodes) {
        const idx = Number(node.dataset.loopIndex);
        if (!Number.isFinite(idx)) continue;
        const center = node.offsetLeft - baseOffset + node.offsetWidth / 2;
        centers.push(center); targets.push(center - half); indices.push(idx);
      }
      const n = ctrl.current.total;
      const copyWidth = n > 1 && targets.length >= n * 2 ? targets[n]! - targets[0]! : 0;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      return (stateRef.current.metrics = { nodes, centers, targets, indices, copyWidth, maxScroll });
    },
    getTarget: (loopIndex: number) => {
      let m = stateRef.current.metrics;
      if (!m.targets.length) m = ctrl.current.measure();
      const pos = m.indices.indexOf(loopIndex);
      return pos >= 0 ? m.targets[pos] : null;
    },
    findClosest: () => {
      const el = scrollerRef.current;
      if (!el) return ctrl.current.middleStart;
      let m = stateRef.current.metrics;
      if (!m.centers.length) m = ctrl.current.measure();
      if (!m.centers.length) return ctrl.current.middleStart;
      const viewCenter = el.scrollLeft + (m.centers[0]! - m.targets[0]!);
      let best = ctrl.current.middleStart, bestDist = Infinity;
      for (let i = 0; i < m.centers.length; i++) {
        const dist = Math.abs(m.centers[i]! - viewCenter);
        if (dist < bestDist) { bestDist = dist; best = m.indices[i]!; }
      }
      return best;
    },
    cancelAnimation: () => {
      const m = stateRef.current.motion;
      if (m.frame != null) cancelAnimationFrame(m.frame);
      m.frame = null; m.vel = 0; m.onDone = undefined;
      stateRef.current.animatingTo = null;
    },
    cancelSettle: () => {
      window.clearTimeout(stateRef.current.settleTimer);
      cancelAnimationFrame(stateRef.current.settleRaf);
      stateRef.current.settleTimer = 0; stateRef.current.settleRaf = 0;
    },
    teleport: (el: HTMLElement, nextLeft: number, targetLoop: number, shiftMotion = false) => {
      const s = stateRef.current;
      const nodes = s.metrics.nodes.length ? s.metrics.nodes : Array.from(el.querySelectorAll<HTMLElement>("[data-loop-index]"));
      cancelAnimationFrame(s.freezeRaf);
      s.jumping = true;
      const prevLeft = el.scrollLeft;
      for (const node of nodes) node.style.transition = "none";
      el.scrollLeft = nextLeft;
      if (shiftMotion && s.motion.frame != null) s.motion.pos += el.scrollLeft - prevLeft;
      ctrl.current.applyActive(targetLoop);
      s.freezeRaf = requestAnimationFrame(() => {
        s.freezeRaf = requestAnimationFrame(() => {
          for (const node of nodes) node.style.transition = "";
          s.jumping = false;
        });
      });
    },
    runSpring: (el: HTMLElement, nextLeft: number, onDone?: () => void) => {
      const s = stateRef.current, motion = s.motion;
      if (prefersReducedMotion()) { ctrl.current.cancelAnimation(); el.scrollLeft = nextLeft; onDone?.(); return; }
      if (motion.frame == null) { motion.pos = el.scrollLeft; motion.lastTime = performance.now(); }
      motion.target = nextLeft; motion.onDone = onDone;
      if (Math.abs(nextLeft - motion.pos) < REST_DIST && Math.abs(motion.vel) < REST_VEL) {
        ctrl.current.cancelAnimation(); el.scrollLeft = nextLeft; onDone?.(); return;
      }
      if (motion.frame != null) return;
      const tick = (now: number) => {
        const dt = Math.min(0.064, Math.max(0, (now - motion.lastTime) / 1000));
        motion.lastTime = now;
        const next = stepCriticallyDampedSpring(motion.pos, motion.vel, motion.target, dt);
        motion.pos = next.pos; motion.vel = next.vel;
        const atRest = Math.abs(motion.target - motion.pos) < REST_DIST && Math.abs(motion.vel) < REST_VEL;
        if (atRest) motion.pos = motion.target;
        const max = s.metrics.maxScroll;
        el.scrollLeft = max > 0 ? Math.max(0, Math.min(max, motion.pos)) : motion.pos;
        if (!atRest) { motion.frame = requestAnimationFrame(tick); return; }
        motion.frame = null; motion.vel = 0; s.animatingTo = null;
        const done = motion.onDone; motion.onDone = undefined; done?.();
      };
      motion.frame = requestAnimationFrame(tick);
    },
    animateThroughBuffer: (loopIndex: number) => {
      const el = scrollerRef.current, nextLeft = ctrl.current.getTarget(loopIndex);
      if (!el || nextLeft == null) return;
      stateRef.current.animatingTo = loopIndex;
      ctrl.current.applyActive(loopIndex);
      ctrl.current.runSpring(el, nextLeft, () => {
        const middle = toMiddleIndex(loopIndex, ctrl.current.total);
        if (middle === loopIndex) return;
        const middleLeft = ctrl.current.getTarget(middle);
        if (middleLeft != null) ctrl.current.teleport(el, middleLeft, middle);
      });
    },
    rebaseToMiddle: (loopIndex: number) => {
      const el = scrollerRef.current, middle = toMiddleIndex(loopIndex, ctrl.current.total);
      if (!el || middle === loopIndex) return middle;
      const from = ctrl.current.getTarget(loopIndex), to = ctrl.current.getTarget(middle);
      if (from == null || to == null) return middle;
      const { copyWidth, maxScroll } = stateRef.current.metrics;
      let shifted = el.scrollLeft + (to - from);
      if (copyWidth > 0 && maxScroll > 0) {
        while (shifted < 0) shifted += copyWidth;
        while (shifted > maxScroll) shifted -= copyWidth;
      }
      ctrl.current.teleport(el, shifted, middle, true);
      return middle;
    },
    settleToClosest: () => {
      const el = scrollerRef.current, c = ctrl.current, s = stateRef.current;
      if (!el || c.total <= 1 || s.jumping) return;
      c.cancelAnimation();
      const closest = c.findClosest(), target = toMiddleIndex(closest, c.total);
      if (closest !== target) {
        const from = c.getTarget(closest), to = c.getTarget(target);
        if (from != null && to != null) c.teleport(el, to + (el.scrollLeft - from), target);
        else c.applyActive(target);
      } else c.applyActive(target);
      const nextLeft = c.getTarget(target);
      if (nextLeft == null || Math.abs(nextLeft - el.scrollLeft) < REST_DIST) return;
      s.animatingTo = target;
      c.runSpring(el, nextLeft);
    },
    scheduleSettle: () => {
      const c = ctrl.current, s = stateRef.current;
      c.cancelSettle();
      s.settleTimer = window.setTimeout(() => {
        const el = scrollerRef.current;
        if (!el || s.jumping) return;
        let stable = 0, last = el.scrollLeft;
        const check = () => {
          const cur = scrollerRef.current;
          if (!cur || s.jumping) return;
          if (Math.abs(cur.scrollLeft - last) < REST_DIST) { if (++stable >= 4) { c.settleToClosest(); return; } }
          else { stable = 0; last = cur.scrollLeft; }
          s.settleRaf = requestAnimationFrame(check);
        };
        s.settleRaf = requestAnimationFrame(check);
      }, 48);
    },
  });
  ctrl.current.total = total;
  ctrl.current.loopCopies = loopCopies;
  ctrl.current.middleStart = middleStart;

  const step = useCallback((direction: -1 | 1) => {
    const c = ctrl.current, s = stateRef.current;
    if (c.total <= 1) return;
    const base = s.animatingTo ?? c.findClosest();
    c.cancelSettle();
    const next = base + direction;
    const from = next < 0 || next >= c.total * c.loopCopies ? c.rebaseToMiddle(base) : base;
    c.animateThroughBuffer(from + direction);
  }, []);

  const focusLoopIndex = useCallback((loopIndex: number) => {
    const c = ctrl.current, s = stateRef.current;
    if (c.total <= 1 || s.jumping || loopIndex === s.animatingTo) return;
    // Animate to the copy the user clicked. Recenter only after it arrives.
    c.cancelSettle();
    c.animateThroughBuffer(loopIndex);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const el = scrollerRef.current, c = ctrl.current;
    if (!el || total === 0) return;
    c.measure();
    const left = c.getTarget(middleStart);
    if (left != null) { c.cancelAnimation(); c.teleport(el, left, middleStart); }
  }, [middleStart, total]);

  useEffect(() => {
    const el = scrollerRef.current, c = ctrl.current, s = stateRef.current;
    if (!el || total === 0) return;
    let scrollFrame = 0;
    let pointerId: number | null = null, startX = 0, startLeft = 0, startLoop = 0, lastX = 0, lastTime = 0, velocity = 0, moved = false, swallowTimer = 0;
    const swallowClick = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
    const clearSwallow = () => { window.clearTimeout(swallowTimer); el.removeEventListener("click", swallowClick, { capture: true }); };

    const onScroll = () => {
      if (scrollFrame || s.jumping || s.animatingTo != null) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        if (s.jumping || s.animatingTo != null) return;
        c.applyActive(c.findClosest());
        if (!s.dragging) c.scheduleSettle();
      });
    };
    const onScrollEnd = () => { if (!s.jumping && !s.dragging && s.animatingTo == null) c.scheduleSettle(); };
    const onResize = () => {
      // The old scroll offset can point at a different slide after a breakpoint change.
      const active = s.animatingTo ?? s.activeLoop;
      const previous = c.getTarget(active);
      c.measure();
      if (s.dragging || c.getTarget(active) === previous) return;
      const middle = toMiddleIndex(active, c.total);
      const left = c.getTarget(middle);
      if (left == null) return;
      c.cancelSettle();
      c.cancelAnimation();
      c.teleport(el, left, middle);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest("video, [data-no-drag]")) return;
      c.cancelSettle();
      if (s.animatingTo != null) c.cancelAnimation();
      if (total <= 1 || e.pointerType !== "mouse" || e.button !== 0 || !e.isPrimary) return;
      pointerId = e.pointerId; startX = lastX = e.clientX; lastTime = e.timeStamp;
      startLeft = el.scrollLeft; startLoop = c.findClosest(); velocity = 0; moved = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - startX;
      if (!moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        try { el.setPointerCapture(e.pointerId); } catch { /* Continue without capture. */ }
        moved = true; s.dragging = true; el.dataset.dragging = "true"; c.cancelSettle(); c.cancelAnimation();
      }
      velocity = (e.clientX - lastX) / Math.max(1, e.timeStamp - lastTime);
      lastX = e.clientX; lastTime = e.timeStamp;
      let next = startLeft - dx;
      const { copyWidth, maxScroll } = s.metrics;
      if (copyWidth > 0 && maxScroll > copyWidth) {
        if (next < copyWidth * 0.25) { next += copyWidth; startLeft += copyWidth; }
        else if (next > maxScroll - copyWidth * 0.25) { next -= copyWidth; startLeft -= copyWidth; }
      }
      el.scrollLeft = next;
    };
    const onPointerEnd = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      pointerId = null;
      if (!moved) return;
      s.dragging = false; delete el.dataset.dragging;
      if (e.type !== "pointerup") { c.settleToClosest(); return; }
      clearSwallow();
      el.addEventListener("click", swallowClick, { capture: true, once: true });
      swallowTimer = window.setTimeout(clearSwallow, 80);
      if (e.timeStamp - lastTime <= 90 && Math.abs(velocity) > FLICK_VELOCITY && c.findClosest() === startLoop) {
        if (s.motion.frame == null) s.motion.vel = -velocity * 1000;
        step(velocity < 0 ? 1 : -1);
      } else c.settleToClosest();
    };
    const preventDrag = (e: DragEvent) => e.preventDefault();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    ro?.observe(el, { box: "border-box" });
    if (s.metrics.nodes[0]) ro?.observe(s.metrics.nodes[0]);
    if (!ro) window.addEventListener("resize", onResize);
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", onScrollEnd);
    el.addEventListener("pointerdown", onPointerDown);
    if (total > 1) {
      el.addEventListener("pointermove", onPointerMove);
      el.addEventListener("pointerup", onPointerEnd);
      el.addEventListener("pointercancel", onPointerEnd);
      el.addEventListener("lostpointercapture", onPointerEnd);
      el.addEventListener("dragstart", preventDrag);
    }
    return () => {
      clearSwallow(); cancelAnimationFrame(scrollFrame); cancelAnimationFrame(s.freezeRaf);
      ro?.disconnect();
      if (!ro) window.removeEventListener("resize", onResize);
      el.removeEventListener("scroll", onScroll); el.removeEventListener("scrollend", onScrollEnd);
      el.removeEventListener("pointerdown", onPointerDown); el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerEnd); el.removeEventListener("pointercancel", onPointerEnd);
      el.removeEventListener("lostpointercapture", onPointerEnd); el.removeEventListener("dragstart", preventDrag);
      delete el.dataset.dragging; s.dragging = false; c.cancelSettle(); c.cancelAnimation();
    };
  }, [step, total]);

  return { scrollerRef, activeIndex, activeLoopIndex, loopCopies, middleStart, step, focusLoopIndex };
};
