import { useEffect, useRef, type MutableRefObject } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SECTIONS } from "../siteData";

export function ScrollNav({ onJump, scrollRef }: { onJump: (id: string) => void; scrollRef: MutableRefObject<number> }) {
  const rootRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-sec]"));
    const sectionEls = SECTIONS.map((s) => document.getElementById(s.id));
    const lastIndex = Math.max(1, SECTIONS.length - 1);
    let raf = 0, lastProgress = -1, lastActive = -1, railHeight = 0, sectionTops: number[] = [];

    // Cache section document offsets + rail height on resize only — zero getBoundingClientRect per scroll frame.
    const measure = () => {
      const sy = window.scrollY;
      sectionTops = sectionEls.map((el) => (el ? el.getBoundingClientRect().top + sy : Infinity));
      railHeight = railRef.current?.clientHeight ?? 0;
    };

    const update = () => {
      raf = 0;
      const progress = Math.min(1, Math.max(0, scrollRef.current));
      const probeY = window.scrollY + window.innerHeight * 0.32;
      let active = 0;
      for (let i = 0; i < sectionTops.length; i++) if (sectionTops[i] <= probeY) active = i;

      if (active !== lastActive) {
        lastActive = active;
        buttons.forEach((btn, i) => {
          btn.classList.toggle("is-active", i === active);
          if (i === active) btn.setAttribute("aria-current", "location");
          else btn.removeAttribute("aria-current");
        });
      }
      if (Math.abs(progress - lastProgress) > 0.0008) {
        lastProgress = progress;
        if (fillRef.current) fillRef.current.style.transform = `scaleY(${progress})`;
        if (headRef.current) {
          headRef.current.style.transform = `translate3d(-50%, ${progress * railHeight}px, 0) translateY(-50%)`;
          headRef.current.style.opacity = progress > 0.02 && progress < 0.98 ? "1" : "0";
        }
        const passed = progress * lastIndex;
        buttons.forEach((btn, i) => btn.classList.toggle("is-passed", i <= passed + 0.02));
      }
    };

    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    const onResize = () => { measure(); lastProgress = -1; schedule(); };
    measure();
    schedule();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(onResize);
    ro?.observe(document.documentElement);
    if (railRef.current) ro?.observe(railRef.current);
    let disposed = false;
    void document.fonts?.ready.then(() => { if (!disposed) onResize(); });
    ScrollTrigger.addEventListener("refresh", onResize);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    return () => { disposed = true; ScrollTrigger.removeEventListener("refresh", onResize); cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", onResize); };
  }, [scrollRef]);

  return (
    <nav className="scroll-nav" ref={rootRef} aria-label="Section navigation">
      <div className="scroll-nav__body">
        <div className="scroll-nav__spine" aria-hidden="true">
          <div className="scroll-nav__rail" ref={railRef}>
            <div className="scroll-nav__fill" ref={fillRef} />
            <span className="scroll-nav__head" ref={headRef} />
          </div>
        </div>
        <ol className="scroll-nav__stops">
          {SECTIONS.map((s) => (
            <li key={s.id} className="scroll-nav__stop">
              <button type="button" className="scroll-nav__btn" data-sec={s.id} data-cursor="hover" data-cursor-label={s.label} aria-label={`Go to ${s.name}`} onClick={() => onJump(s.id)}>
                <span className="scroll-nav__meta"><span className="scroll-nav__index">{s.label}</span><span className="scroll-nav__name">{s.name}</span></span>
                <span className="scroll-nav__node" aria-hidden="true"><span className="scroll-nav__node-core" /></span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
