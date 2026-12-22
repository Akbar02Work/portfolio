import { useEffect, useRef } from "react";
import gsap from "gsap";

const SEEN_KEY = "signal-preloader-seen";
const hasSeen = () => { try { return window.sessionStorage.getItem(SEEN_KEY) === "1"; } catch { return false; } };
const markSeen = () => { try { window.sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* Restricted storage. */ } };

export function Preloader({ onReady, onReveal, onExitComplete }: { onReady: () => void; onReveal: () => void; onExitComplete: () => void }) {
  const countRef = useRef<HTMLSpanElement>(null), fillRef = useRef<HTMLDivElement>(null), rootRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false), replayRef = useRef(new URLSearchParams(window.location.search).get("intro") === "1");

  useEffect(() => {
    if (replayRef.current) {
      const url = new URL(window.location.href);
      url.searchParams.delete("intro");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
    document.body.classList.add("is-loading");
    const setCount = (v: number) => {
      const txt = String(Math.round(v)).padStart(2, "0");
      if (countRef.current && countRef.current.textContent !== txt) countRef.current.textContent = txt;
      if (v >= 100) rootRef.current?.setAttribute("aria-hidden", "true");
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || (!replayRef.current && hasSeen())) {
      setCount(100); document.body.classList.remove("is-loading"); document.getElementById("boot-curtain")?.remove(); onReady();
      const frame = requestAnimationFrame(() => { onReveal(); onExitComplete(); });
      return () => cancelAnimationFrame(frame);
    }

    let cancelled = false;
    const obj = { v: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        if (doneRef.current || cancelled) return;
        doneRef.current = true; markSeen(); onReady();
        gsap.delayedCall(0.04, () => {
          if (cancelled) return;
          document.body.classList.remove("is-loading");
          gsap.to(rootRef.current, {
            yPercent: -100, duration: 0.58, ease: "power4.inOut",
            onComplete: () => { if (!cancelled) { document.getElementById("boot-curtain")?.remove(); onReveal(); gsap.delayedCall(0.02, onExitComplete); } },
          });
        });
      },
    }).to(obj, {
      v: 100, duration: replayRef.current ? 0.9 : Math.max(0.35, 0.9 - performance.now() / 1000), ease: "power2.inOut",
      onUpdate: () => { setCount(obj.v); if (fillRef.current) fillRef.current.style.transform = `scaleX(${obj.v / 100})`; },
    });
    return () => { cancelled = true; tl.kill(); document.body.classList.remove("is-loading"); };
  }, [onReady, onReveal, onExitComplete]);

  return (
    <div className="preloader" ref={rootRef}>
      <div className="preloader__inner">
        <p className="preloader__label">Booting signal // portfolio lab</p>
        <p className="preloader__count"><span ref={countRef}>00</span><span>%</span></p>
        <div className="preloader__bar" aria-hidden="true"><div className="preloader__bar-fill" ref={fillRef} /></div>
        <p className="preloader__hint">Craft first. Then ship.</p>
      </div>
    </div>
  );
}
