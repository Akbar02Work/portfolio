import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { flushSync } from "react-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { Cursor } from "./Cursor";
import { PortfolioPage } from "./PortfolioPage";
import { Preloader } from "./Preloader";
import { ScrollNav } from "./ScrollNav";
import { ShaderCanvas } from "./ShaderCanvas";
import { useReducedMotion } from "../hooks/useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

export default function DesktopExperience() {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [booting, setBooting] = useState(true);
  const [emailCopied, setEmailCopied] = useState(false);
  const scrollProgressRef = useRef(0);
  const lenisRef = useRef<Lenis | null>(null);
  const copiedTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(copiedTimerRef.current), []);
  const onPreloaderReady = useCallback(() => { flushSync(() => setReady(true)); }, []);
  const onPreloaderReveal = useCallback(() => setReveal(true), []);
  const onPreloaderExit = useCallback(() => setBooting(false), []);

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (window.location.hash !== `#${id}`) window.history.pushState(window.history.state, "", `#${id}`);
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: 0, duration: 1.35 });
    else el.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
  }, [reduced]);

  const onNavClick = useCallback((e: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    scrollToId(id);
  }, [scrollToId]);

  useEffect(() => {
    if (!reveal) return;
    let frame = 0;
    const restoreHash = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const el = id && document.getElementById(id);
      if (!el) return;
      if (lenisRef.current) { lenisRef.current.resize(); lenisRef.current.scrollTo(el, { immediate: true, force: true }); }
      else el.scrollIntoView({ behavior: "instant" });
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(restoreHash); };
    schedule();
    window.addEventListener("hashchange", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("hashchange", schedule); };
  }, [reveal]);

  const copyEmail = useCallback(async (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText("akbar02work@gmail.com");
      setEmailCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setEmailCopied(false), 1800);
    } catch { window.location.href = "mailto:akbar02work@gmail.com"; }
  }, []);

  useLayoutEffect(() => {
    if (!ready) return;
    const cleanups: Array<() => void> = [];
    const responsive = gsap.matchMedia();
    let disposed = false;

    const ctx = gsap.context(() => {
      gsap.set(".nav", { opacity: 0, y: -24 });
      gsap.set(".hero__line span", { yPercent: 110 });
      gsap.set([".hero__meta", ".hero__bottom", ".hero__index"], { opacity: 0, y: 20 });
      const scrollNav = document.querySelector(".scroll-nav");
      if (scrollNav) gsap.set(scrollNav, { opacity: 0 });

      gsap.utils.toArray<HTMLElement>("[data-draw]").forEach((el) =>
        reduced ? gsap.set(el, { scaleX: 1 }) : gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }));
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) =>
        reduced ? gsap.set(el, { opacity: 1, y: 0 }) : gsap.fromTo(el, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none none" }, clearProps: "transform" }));
      const words = gsap.utils.toArray<HTMLElement>(".manifesto__text span");
      if (words.length) {
        if (reduced) gsap.set(words, { opacity: 1 });
        else gsap.fromTo(words, { opacity: 0.15 }, { opacity: 1, stagger: 0.06, ease: "none", scrollTrigger: { trigger: ".manifesto", start: "top 75%", end: "center 45%", scrub: 0.4 } });
      }

      if (!reduced && window.matchMedia("(hover: hover)").matches) {
        const bindHover = (el: HTMLElement, update: (x: number, y: number, w: number, h: number) => void) => {
          let rect: DOMRect | null = null;
          const onEnter = () => { rect = el.getBoundingClientRect(); };
          const onMove = (e: MouseEvent) => { const r = (rect ??= el.getBoundingClientRect()); if (r.width && r.height) update((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5, r.width, r.height); };
          const onLeave = () => { rect = null; update(0, 0, 0, 0); };
          const onScroll = () => { rect = null; }; // element moved under a stationary pointer
          window.addEventListener("scroll", onScroll, { passive: true });
          el.addEventListener("mouseenter", onEnter); el.addEventListener("mousemove", onMove); el.addEventListener("mouseleave", onLeave);
          cleanups.push(() => { window.removeEventListener("scroll", onScroll); el.removeEventListener("mouseenter", onEnter); el.removeEventListener("mousemove", onMove); el.removeEventListener("mouseleave", onLeave); });
        };

        for (const panel of document.querySelectorAll<HTMLElement>(".work-card__panel, .about__portrait")) {
          const portrait = panel.classList.contains("about__portrait"), dur = portrait ? 0.4 : 0.45;
          const glow = panel.querySelector<HTMLElement>(".work-card__glow, .about__portrait-glow");
          const glyph = panel.querySelector<HTMLElement>(".work-card__glyph");
          gsap.set(panel, { transformPerspective: portrait ? 1000 : 900 });
          const rx = gsap.quickTo(panel, "rotationX", { duration: dur, ease: "power2.out" });
          const ry = gsap.quickTo(panel, "rotationY", { duration: dur, ease: "power2.out" });
          const gx = glow && gsap.quickTo(glow, "x", { duration: dur }), gy = glow && gsap.quickTo(glow, "y", { duration: dur });
          const lx = glyph && gsap.quickTo(glyph, "x", { duration: dur }), ly = glyph && gsap.quickTo(glyph, "y", { duration: dur });
          bindHover(panel, (x, y) => { rx(y * (portrait ? -7 : -2.5)); ry(x * (portrait ? 9 : 3)); gx?.(x * (portrait ? 55 : 40)); gy?.(y * (portrait ? 40 : 30)); lx?.(x * 18); ly?.(y * 12); });
        }

        const cta = document.querySelector<HTMLElement>(".hero__cta");
        if (cta) {
          const mx = gsap.quickTo(cta, "x", { duration: 0.35, ease: "power2.out" }), my = gsap.quickTo(cta, "y", { duration: 0.35, ease: "power2.out" });
          bindHover(cta, (x, y, w, h) => { mx(x * w * 0.22); my(y * h * 0.28); });
        }
      }

      responsive.add("(prefers-reduced-motion: no-preference)", () => {
        const lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9, smoothWheel: true });
        lenisRef.current = lenis;
        lenis.on("scroll", ScrollTrigger.update);
        const ticker = (time: number) => lenis.raf(time * 1000);
        gsap.ticker.add(ticker); gsap.ticker.lagSmoothing(0);

        const track = document.querySelector<HTMLElement>(".works__track"), pin = document.querySelector<HTMLElement>(".works__pin");
        if (track && pin) {
          const cards = gsap.utils.toArray<HTMLElement>(".work-card");
          // Cache all static card geometry on refresh only — zero layout reads per scroll frame.
          let m = { pinWidth: 1, startX: 0, endX: 0, travel: 0, hold: 0, centers: [] as number[] };
          const measure = () => {
            const pw = pin.clientWidth || 1, centers = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
            const startX = centers.length ? pw / 2 - centers[0] : 0, endX = centers.length ? pw / 2 - centers[centers.length - 1] : startX;
            m = { pinWidth: pw, startX, endX, travel: Math.max(0, startX - endX), hold: Math.round(window.innerHeight * 0.42), centers };
          };
          const applyTrack = (progress: number) => {
            const holdRatio = m.hold / Math.max(1, m.hold + m.travel);
            const x = progress <= holdRatio ? m.startX : gsap.utils.interpolate(m.startX, m.endX, (progress - holdRatio) / Math.max(0.0001, 1 - holdRatio));
            gsap.set(track, { x });
            const focusX = m.pinWidth * 0.5, invRange = 1 / (m.pinWidth * 0.7);
            for (let i = 0; i < cards.length; i++) {
              const t = Math.min(1, Math.abs(m.centers[i] + x - focusX) * invRange);
              gsap.set(cards[i], { opacity: 1 - t * 0.62, scale: 1 - t * 0.1, filter: `blur(${(t * 2.4).toFixed(2)}px)` });
            }
          };
          measure(); applyTrack(0);
          ScrollTrigger.create({
            trigger: pin, start: "top top", end: () => `+=${m.hold + m.travel}`,
            pin: true, scrub: 0.45, anticipatePin: 1, invalidateOnRefresh: true, fastScrollEnd: true,
            onRefreshInit: measure, onUpdate: (self) => applyTrack(self.progress), onRefresh: (self) => { measure(); applyTrack(self.progress); },
          });
        }
        return () => { gsap.ticker.remove(ticker); lenis.destroy(); lenisRef.current = null; };
      });

      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => { scrollProgressRef.current = self.progress; } });
      const nav = document.querySelector(".nav");
      ScrollTrigger.create({ start: "top -40", onEnter: () => nav?.classList.add("is-scrolled"), onLeaveBack: () => nav?.classList.remove("is-scrolled") });
    });

    void document.fonts?.ready.then(() => { if (!disposed) ScrollTrigger.refresh(); });
    return () => {
      disposed = true; cleanups.forEach((fn) => fn()); responsive.revert(); ctx.revert();
      lenisRef.current = null; ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, [ready, reduced]);

  useLayoutEffect(() => {
    if (!reveal) return;
    const scrollNav = document.querySelector(".scroll-nav");
    if (reduced) {
      gsap.set(".nav", { opacity: 1, y: 0 }); gsap.set(".hero__line span", { yPercent: 0 });
      gsap.set([".hero__meta", ".hero__bottom", ".hero__index"], { opacity: 1, y: 0 });
      if (scrollNav) gsap.set(scrollNav, { opacity: 1 });
      return;
    }
    const ctx = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } })
        .to(".nav", { y: 0, opacity: 1, duration: 0.65, clearProps: "transform" }, 0)
        .to(".hero__line span", { yPercent: 0, duration: 0.9, stagger: 0.07, ease: "power4.out", clearProps: "transform" }, 0.04)
        .to([".hero__meta", ".hero__bottom", ".hero__index"], { opacity: 1, y: 0, duration: 0.7, stagger: 0.05, clearProps: "transform" }, 0.22);
      if (scrollNav) intro.to(scrollNav, { opacity: 1, duration: 0.55, ease: "power2.out" }, 0.28);
    });
    return () => ctx.revert();
  }, [reveal, reduced]);

  return (
    <>
      {booting && <Preloader onReady={onPreloaderReady} onReveal={onPreloaderReveal} onExitComplete={onPreloaderExit} />}
      {ready && !reduced && <ShaderCanvas scrollRef={scrollProgressRef} />}
      <div className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      {!reduced && <Cursor />}
      {ready && <ScrollNav onJump={scrollToId} scrollRef={scrollProgressRef} />}
      <PortfolioPage ready={ready} reveal={reveal} emailCopied={emailCopied} onCopyEmail={copyEmail} onNavClick={onNavClick} />
    </>
  );
}
