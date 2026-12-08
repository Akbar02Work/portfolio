import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Three copies: [A][B][C] — viewport stays in B; A/C are teleport buffers */
export const LOOP_COPIES = 3;

/**
 * Critically damped spring (no overshoot), settling in roughly 0.45 s. Unlike a
 * fixed-duration ease, a new target keeps the current velocity, so rapid
 * presses speed the strip up smoothly instead of restarting it with a jolt.
 */
const SPRING_OMEGA = 12;
/** Integration sub-step (s): keeps the spring stable on slow or dropped frames. */
const SPRING_STEP = 1 / 240;
const REST_DISTANCE = 0.5;
const REST_SPEED = 12;

type ScrollMotion = {
    frame: number | null;
    pos: number;
    /** px/s */
    vel: number;
    target: number;
    lastTime: number;
    /** scrollLeft as last written, to notice teleports made between frames. */
    written: number;
    onDone?: () => void;
};

const getNodes = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLElement>("[data-loop-index]"));

/** Pixels a mouse must travel before a press turns into a drag. */
const DRAG_THRESHOLD = 5;
/** Release speed (px/ms) that counts as a flick to the neighbour. */
const FLICK_VELOCITY = 0.35;

/**
 * Infinite, centre-snapping horizontal carousel. Render `total * loopCopies`
 * items, each with `data-loop-index`, inside the element bound to
 * `scrollerRef`. Touch and trackpad use native scrolling; a mouse can drag.
 */
export const useLoopCarousel = <T extends HTMLElement = HTMLDivElement>(total: number) => {
    const loopCopies = total === 1 ? 1 : LOOP_COPIES;
    const middleStart = total === 1 ? 0 : total;

    const scrollerRef = useRef<T>(null);
    const isJumpingRef = useRef(false);
    const isDraggingRef = useRef(false);
    const animatingToRef = useRef<number | null>(null);
    const settleTimerRef = useRef(0);
    const settleRafRef = useRef(0);
    const motionRef = useRef<ScrollMotion>({
        frame: null, pos: 0, vel: 0, target: 0, lastTime: 0, written: 0,
    });
    const [activeIndex, setActiveIndex] = useState(0);
    const [activeLoopIndex, setActiveLoopIndex] = useState(middleStart);

    /** Stops the strip dead (the user took over); `retarget` keeps its momentum. */
    const cancelScrollAnimation = useCallback(() => {
        const motion = motionRef.current;
        if (motion.frame != null) cancelAnimationFrame(motion.frame);
        motion.frame = null;
        motion.vel = 0;
        motion.onDone = undefined;
        animatingToRef.current = null;
    }, []);

    const cancelScheduledSettle = useCallback(() => {
        window.clearTimeout(settleTimerRef.current);
        if (settleRafRef.current) cancelAnimationFrame(settleRafRef.current);
        settleTimerRef.current = 0;
        settleRafRef.current = 0;
    }, []);

    /**
     * Springs `el.scrollLeft` to `nextLeft`. Calling it again while it runs only
     * moves the target; position and velocity carry over.
     */
    const runEasedScroll = useCallback(
        (el: HTMLElement, nextLeft: number, onDone?: () => void) => {
            const motion = motionRef.current;

            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                if (motion.frame != null) cancelAnimationFrame(motion.frame);
                motion.frame = null;
                motion.vel = 0;
                el.scrollLeft = nextLeft;
                animatingToRef.current = null;
                onDone?.();
                return;
            }

            if (motion.frame == null) {
                motion.pos = el.scrollLeft;
                motion.written = el.scrollLeft;
                motion.lastTime = performance.now();
            }
            motion.target = nextLeft;
            motion.onDone = onDone;

            if (Math.abs(nextLeft - motion.pos) < REST_DISTANCE && Math.abs(motion.vel) < REST_SPEED) {
                if (motion.frame != null) cancelAnimationFrame(motion.frame);
                motion.frame = null;
                motion.vel = 0;
                el.scrollLeft = nextLeft;
                animatingToRef.current = null;
                motion.onDone = undefined;
                onDone?.();
                return;
            }

            if (motion.frame != null) return;

            const tick = (now: number) => {
                // A loop-copy teleport between frames moves the whole strip;
                // follow it so the spring continues from the visible position.
                const shift = el.scrollLeft - motion.written;
                if (Math.abs(shift) > 2) motion.pos += shift;

                let dt = Math.min(0.064, Math.max(0, (now - motion.lastTime) / 1000));
                motion.lastTime = now;
                const stiffness = SPRING_OMEGA * SPRING_OMEGA;
                const damping = 2 * SPRING_OMEGA;
                while (dt > 0) {
                    const h = Math.min(SPRING_STEP, dt);
                    const accel = stiffness * (motion.target - motion.pos) - damping * motion.vel;
                    motion.vel += accel * h;
                    motion.pos += motion.vel * h;
                    dt -= h;
                }

                const atRest =
                    Math.abs(motion.target - motion.pos) < REST_DISTANCE &&
                    Math.abs(motion.vel) < REST_SPEED;
                if (atRest) motion.pos = motion.target;
                el.scrollLeft = motion.pos;
                motion.written = el.scrollLeft;

                if (!atRest) {
                    motion.frame = requestAnimationFrame(tick);
                    return;
                }

                motion.frame = null;
                motion.vel = 0;
                animatingToRef.current = null;
                const done = motion.onDone;
                motion.onDone = undefined;
                done?.();
            };

            motion.frame = requestAnimationFrame(tick);
        },
        []
    );

    /** Carries a mouse flick's speed (px/s of scroll) into the next spring. */
    const seedVelocity = useCallback((velocity: number) => {
        const el = scrollerRef.current;
        const motion = motionRef.current;
        if (!el || motion.frame != null) return;
        motion.vel = velocity;
    }, []);

    const withFrozenTransitions = useCallback((el: HTMLElement, fn: () => void) => {
        const nodes = getNodes(el);
        nodes.forEach((node) => {
            node.style.transition = "none";
        });
        fn();
        void el.offsetHeight;
        requestAnimationFrame(() => {
            nodes.forEach((node) => {
                node.style.transition = "";
            });
        });
    }, []);

    const toMiddleLoopIndex = useCallback(
        (loopIndex: number) => {
            if (total <= 0) return loopIndex;
            return middleStart + (((loopIndex % total) + total) % total);
        },
        [middleStart, total]
    );

    const getCenteredScrollLeft = useCallback((loopIndex: number) => {
        const el = scrollerRef.current;
        if (!el) return null;
        const node = getNodes(el).find(
            (item) => Number(item.dataset.loopIndex) === loopIndex
        );
        if (!node) return null;

        // Layout box only — ignore CSS scale transforms
        return node.offsetLeft + node.offsetWidth / 2 - el.clientWidth / 2;
    }, []);

    const applyActive = useCallback(
        (loopIndex: number) => {
            if (total === 0) return;
            setActiveLoopIndex(loopIndex);
            setActiveIndex(((loopIndex % total) + total) % total);
        },
        [total]
    );

    /** Instant teleport with transitions frozen so scale/image don't flash */
    const jumpToLoopIndex = useCallback(
        (loopIndex: number) => {
            const el = scrollerRef.current;
            const target = toMiddleLoopIndex(loopIndex);
            const nextLeft = getCenteredScrollLeft(target);
            if (!el || nextLeft == null) return;

            cancelScrollAnimation();
            isJumpingRef.current = true;
            animatingToRef.current = null;

            withFrozenTransitions(el, () => {
                el.scrollLeft = nextLeft;
                applyActive(target);
            });

            requestAnimationFrame(() => {
                isJumpingRef.current = false;
            });
        },
        [
            applyActive,
            cancelScrollAnimation,
            getCenteredScrollLeft,
            toMiddleLoopIndex,
            withFrozenTransitions,
        ]
    );

    /**
     * Seamless wrap: ease into the neighbouring loop copy (e.g. screen 6 → the
     * next copy's screen 1), then silently re-centre on the middle copy.
     */
    const animateThroughBuffer = useCallback(
        (loopIndex: number) => {
            const el = scrollerRef.current;
            const nextLeft = getCenteredScrollLeft(loopIndex);
            if (!el || nextLeft == null) return;

            animatingToRef.current = loopIndex;
            applyActive(loopIndex);
            runEasedScroll(
                el,
                nextLeft,
                () => {
                    const middle = toMiddleLoopIndex(loopIndex);
                    if (middle === loopIndex) return;
                    const middleLeft = getCenteredScrollLeft(middle);
                    if (middleLeft == null) return;
                    isJumpingRef.current = true;
                    withFrozenTransitions(el, () => {
                        el.scrollLeft = middleLeft;
                        applyActive(middle);
                    });
                    requestAnimationFrame(() => {
                        isJumpingRef.current = false;
                    });
                }
            );
        },
        [
            applyActive,
            getCenteredScrollLeft,
            runEasedScroll,
            toMiddleLoopIndex,
            withFrozenTransitions,
        ]
    );

    /**
     * Moves the viewport from a buffer copy to the same spot in the middle copy
     * without any visible change (keeps the current sub-item offset).
     */
    const rebaseToMiddle = useCallback(
        (loopIndex: number) => {
            const el = scrollerRef.current;
            const middle = toMiddleLoopIndex(loopIndex);
            if (!el || middle === loopIndex) return middle;
            const from = getCenteredScrollLeft(loopIndex);
            const to = getCenteredScrollLeft(middle);
            if (from == null || to == null) return middle;
            isJumpingRef.current = true;
            withFrozenTransitions(el, () => {
                el.scrollLeft += to - from;
                applyActive(middle);
            });
            requestAnimationFrame(() => {
                isJumpingRef.current = false;
            });
            return middle;
        },
        [applyActive, getCenteredScrollLeft, toMiddleLoopIndex, withFrozenTransitions]
    );

    const findClosestLoopIndexRef = useRef<() => number>(() => middleStart);

    const isLoopWrap = useCallback(
        (fromLoopIndex: number, toLoopIndex: number) => {
            if (total <= 1) return false;
            const fromReal = (((fromLoopIndex % total) + total) % total);
            const toReal = (((toLoopIndex % total) + total) % total);
            return (
                (fromReal === total - 1 && toReal === 0) ||
                (fromReal === 0 && toReal === total - 1)
            );
        },
        [total]
    );

    /** Eased scroll inside the middle copy only — wraps are always instant */
    const animateToLoopIndex = useCallback(
        (loopIndex: number) => {
            const el = scrollerRef.current;
            if (!el || total === 0) return;

            const target = toMiddleLoopIndex(loopIndex);
            let from = findClosestLoopIndexRef.current();
            if (from < total || from >= total * 2) {
                jumpToLoopIndex(from);
                from = toMiddleLoopIndex(from);
            } else {
                from = toMiddleLoopIndex(from);
            }

            if (target === from) {
                applyActive(target);
                return;
            }

            // Wrap to the neighbour: ease through the adjacent loop copy
            if (isLoopWrap(from, target)) {
                const fromReal = ((from % total) + total) % total;
                animateThroughBuffer(fromReal === total - 1 ? from + 1 : from - 1);
                return;
            }

            const nextLeft = getCenteredScrollLeft(target);
            if (nextLeft == null) return;

            animatingToRef.current = target;
            applyActive(target);
            runEasedScroll(el, nextLeft);
        },
        [
            animateThroughBuffer,
            applyActive,
            getCenteredScrollLeft,
            isLoopWrap,
            jumpToLoopIndex,
            runEasedScroll,
            toMiddleLoopIndex,
            total,
        ]
    );

    const findClosestLoopIndex = useCallback(() => {
        const el = scrollerRef.current;
        if (!el) return middleStart;

        const center = el.scrollLeft + el.clientWidth / 2;
        let closest = middleStart;
        let closestDist = Number.POSITIVE_INFINITY;

        getNodes(el).forEach((node) => {
            const nodeCenter = node.offsetLeft + node.offsetWidth / 2;
            const dist = Math.abs(nodeCenter - center);
            if (dist < closestDist) {
                closestDist = dist;
                closest = Number(node.dataset.loopIndex ?? middleStart);
            }
        });

        return closest;
    }, [middleStart]);

    findClosestLoopIndexRef.current = findClosestLoopIndex;

    /**
     * After a flick: wait until inertia is dead, remap buffer if needed,
     * then ease the nearest photo into center. Always restarts (no "раз через раз").
     */
    const settleToClosest = useCallback(() => {
        if (total <= 1 || isJumpingRef.current) return;

        const el = scrollerRef.current;
        if (!el) return;

        cancelScrollAnimation();

        const closest = findClosestLoopIndex();
        const target = toMiddleLoopIndex(closest);

        if (closest !== target) {
            const fromCenter = getCenteredScrollLeft(closest);
            const toCenter = getCenteredScrollLeft(target);
            if (fromCenter != null && toCenter != null) {
                isJumpingRef.current = true;
                withFrozenTransitions(el, () => {
                    el.scrollLeft = toCenter + (el.scrollLeft - fromCenter);
                    applyActive(target);
                });
                requestAnimationFrame(() => { isJumpingRef.current = false; });
            } else {
                applyActive(target);
            }
        } else {
            applyActive(target);
        }

        const nextLeft = getCenteredScrollLeft(target);
        if (nextLeft == null) return;

        const delta = Math.abs(nextLeft - el.scrollLeft);
        if (delta < 0.5) return;

        animatingToRef.current = target;
        runEasedScroll(el, nextLeft);
    }, [
        applyActive,
        cancelScrollAnimation,
        findClosestLoopIndex,
        getCenteredScrollLeft,
        runEasedScroll,
        toMiddleLoopIndex,
        total,
        withFrozenTransitions,
    ]);

    const settleToClosestRef = useRef(settleToClosest);
    settleToClosestRef.current = settleToClosest;

    /** Debounce until scroll position stays still for a few frames */
    const scheduleSettle = useCallback(() => {
        cancelScheduledSettle();

        settleTimerRef.current = window.setTimeout(() => {
            const el = scrollerRef.current;
            if (!el || isJumpingRef.current) return;

            let stableFrames = 0;
            let lastLeft = el.scrollLeft;

            const checkStill = () => {
                const current = scrollerRef.current;
                if (!current || isJumpingRef.current) return;

                if (Math.abs(current.scrollLeft - lastLeft) < 0.5) {
                    stableFrames += 1;
                    if (stableFrames >= 4) {
                        settleToClosestRef.current();
                        return;
                    }
                } else {
                    stableFrames = 0;
                    lastLeft = current.scrollLeft;
                }

                settleRafRef.current = requestAnimationFrame(checkStill);
            };

            settleRafRef.current = requestAnimationFrame(checkStill);
        }, 48);
    }, [cancelScheduledSettle]);

    useLayoutEffect(() => {
        if (total === 0) return;
        jumpToLoopIndex(middleStart);
    }, [jumpToLoopIndex, middleStart, total]);

    useEffect(() => {
        const el = scrollerRef.current;
        if (!el || total === 0) return;

        let scrollFrame = 0;
        const syncActive = () => {
            scrollFrame = 0;
            if (isJumpingRef.current || animatingToRef.current != null) return;
            applyActive(findClosestLoopIndex());
            if (!isDraggingRef.current) scheduleSettle();
        };

        const onScroll = () => {
            if (scrollFrame || isJumpingRef.current || animatingToRef.current != null) return;
            scrollFrame = requestAnimationFrame(syncActive);
        };

        const onScrollEnd = () => {
            if (isJumpingRef.current || isDraggingRef.current || animatingToRef.current != null) return;
            scheduleSettle();
        };

        const onPointerDown = (event: PointerEvent) => {
            if (event.target instanceof Element && event.target.closest("video, [data-no-drag]")) return;
            // User took over — cancel pending settle / in-flight ease
            cancelScheduledSettle();
            if (animatingToRef.current != null) {
                cancelScrollAnimation();
            }
        };

        el.addEventListener("scroll", onScroll, { passive: true });
        el.addEventListener("scrollend", onScrollEnd);
        el.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("resize", settleToClosest);

        return () => {
            cancelAnimationFrame(scrollFrame);
            el.removeEventListener("scroll", onScroll);
            el.removeEventListener("scrollend", onScrollEnd);
            el.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("resize", settleToClosest);
            cancelScheduledSettle();
            cancelScrollAnimation();
        };
    }, [
        applyActive,
        cancelScrollAnimation,
        cancelScheduledSettle,
        findClosestLoopIndex,
        scheduleSettle,
        settleToClosest,
        total,
    ]);

    const step = (direction: -1 | 1) => {
        if (total === 0) return;
        if (total === 1) return;

        // Rapid presses re-target the running spring instead of restarting it:
        // continue from where it is heading, keeping the current speed.
        const base = animatingToRef.current ?? findClosestLoopIndex();
        cancelScheduledSettle();
        const next = base + direction;
        // Stay in the buffer copies while they last; teleporting mid-flight
        // would snap the cards' scale, so re-centre only at the very edge.
        const from = next < 0 || next >= total * loopCopies ? rebaseToMiddle(base) : base;
        // The neighbour may sit in a buffer copy (6 → 1); it is re-centred on
        // the middle copy once the animation lands.
        animateThroughBuffer(from + direction);
    };

    const focusLoopIndex = (loopIndex: number) => {
        if (total === 0 || isJumpingRef.current) return;
        if (animatingToRef.current != null) return;

        const target = toMiddleLoopIndex(loopIndex);
        if (target === activeLoopIndex) return;

        const from = toMiddleLoopIndex(findClosestLoopIndex());
        if (isLoopWrap(from, target)) {
            // The visible neighbour across the seam is one step away in loop space.
            const fromReal = ((from % total) + total) % total;
            jumpToLoopIndex(from);
            animateThroughBuffer(fromReal === total - 1 ? from + 1 : from - 1);
            return;
        }

        animateToLoopIndex(target);
    };

    const stepRef = useRef(step);
    stepRef.current = step;
    const seedVelocityRef = useRef(seedVelocity);
    seedVelocityRef.current = seedVelocity;

    /** Mouse drag: move with the pointer, then settle or flick to a neighbour. */
    useEffect(() => {
        const el = scrollerRef.current;
        if (!el || total <= 1) return;

        let pointerId: number | null = null;
        let startX = 0;
        let startLeft = 0;
        let startLoop = 0;
        let lastX = 0;
        let lastTime = 0;
        let velocity = 0;
        let moved = false;

        const swallowClick = (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
        };

        const onPointerDown = (event: PointerEvent) => {
            if (event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
            // Native video seeking and volume controls must not drag the gallery.
            if (event.target instanceof Element && event.target.closest("video, [data-no-drag]")) return;
            pointerId = event.pointerId;
            startX = lastX = event.clientX;
            lastTime = event.timeStamp;
            startLeft = el.scrollLeft;
            startLoop = findClosestLoopIndexRef.current();
            velocity = 0;
            moved = false;
        };

        const onPointerMove = (event: PointerEvent) => {
            if (pointerId !== event.pointerId) return;
            const dx = event.clientX - startX;
            if (!moved) {
                if (Math.abs(dx) < DRAG_THRESHOLD) return;
                moved = true;
                isDraggingRef.current = true;
                el.setPointerCapture(event.pointerId);
                el.dataset.dragging = "true";
                cancelScheduledSettle();
                cancelScrollAnimation();
            }
            const dt = Math.max(1, event.timeStamp - lastTime);
            velocity = (event.clientX - lastX) / dt;
            lastX = event.clientX;
            lastTime = event.timeStamp;
            el.scrollLeft = startLeft - dx;
        };

        const onPointerUp = (event: PointerEvent) => {
            if (pointerId !== event.pointerId) return;
            pointerId = null;
            if (!moved) return;
            isDraggingRef.current = false;
            delete el.dataset.dragging;
            if (event.type !== "pointerup") {
                settleToClosestRef.current();
                return;
            }
            // The click that ends a drag must not open or select a card.
            el.addEventListener("click", swallowClick, { capture: true, once: true });
            window.setTimeout(() => el.removeEventListener("click", swallowClick, { capture: true }), 80);

            const stale = event.timeStamp - lastTime > 90;
            if (!stale && Math.abs(velocity) > FLICK_VELOCITY && findClosestLoopIndexRef.current() === startLoop) {
                // Pointer px/ms → scroll px/s (the strip moves against the pointer).
                seedVelocityRef.current(-velocity * 1000);
                stepRef.current(velocity < 0 ? 1 : -1);
            } else {
                settleToClosestRef.current();
            }
        };

        const preventNativeDrag = (event: DragEvent) => event.preventDefault();

        el.addEventListener("pointerdown", onPointerDown);
        el.addEventListener("pointermove", onPointerMove);
        el.addEventListener("pointerup", onPointerUp);
        el.addEventListener("pointercancel", onPointerUp);
        el.addEventListener("lostpointercapture", onPointerUp);
        el.addEventListener("dragstart", preventNativeDrag);
        return () => {
            el.removeEventListener("pointerdown", onPointerDown);
            el.removeEventListener("pointermove", onPointerMove);
            el.removeEventListener("pointerup", onPointerUp);
            el.removeEventListener("pointercancel", onPointerUp);
            el.removeEventListener("lostpointercapture", onPointerUp);
            el.removeEventListener("dragstart", preventNativeDrag);
            el.removeEventListener("click", swallowClick, { capture: true });
            delete el.dataset.dragging;
            isDraggingRef.current = false;
        };
    }, [cancelScheduledSettle, cancelScrollAnimation, total]);

    return {
        scrollerRef,
        activeIndex,
        activeLoopIndex,
        loopCopies,
        middleStart,
        step,
        focusLoopIndex,
    };
};
