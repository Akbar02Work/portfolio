import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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

  const onPreloaderReady = useCallback(() => {
    flushSync(() => setReady(true));
  }, []);
  const onPreloaderReveal = useCallback(() => setReveal(true), []);
  const onPreloaderExit = useCallback(() => setBooting(false), []);

  const scrollToId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (window.location.hash !== `#${id}`) {
      window.history.pushState(window.history.state, "", `#${id}`);
    }
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(el, { offset: 0, duration: 1.35 });
    } else {
      el.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
    }
  }, [reduced]);

  const onNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      scrollToId(id);
    },
    [scrollToId],
  );

  useEffect(() => {
    if (!reveal) return;
    let frame: number;
    const restoreHash = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); }
      catch { return; }
      const element = id && document.getElementById(id);
      if (!element) return;
      const lenis = lenisRef.current;
      if (lenis) {
        // Native hash navigation can run before Lenis receives its scroll event.
        lenis.resize();
        lenis.scrollTo(element, { immediate: true, force: true });
      }
      else element.scrollIntoView({ behavior: "instant" });
    };
    const scheduleRestore = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(restoreHash);
    };
    scheduleRestore();
    window.addEventListener("hashchange", scheduleRestore);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scheduleRestore);
    };
  }, [reveal]);

  const copyEmail = useCallback(async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText("akbar02work@gmail.com");
      setEmailCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setEmailCopied(false), 1800);
    } catch {
      window.location.href = "mailto:akbar02work@gmail.com";
    }
  }, []);

  useLayoutEffect(() => {
    if (!ready) return;

    let lenis: Lenis | null = null;
    let ticker: ((time: number) => void) | null = null;
    const interactionCleanups: Array<() => void> = [];
    const responsive = gsap.matchMedia();

    responsive.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        lenis = new Lenis({
          lerp: 0.075,
          wheelMultiplier: 0.9,
          smoothWheel: true,
        });
        lenisRef.current = lenis;
        lenis.on("scroll", ScrollTrigger.update);

        ticker = (time: number) => {
          lenis?.raf(time * 1000);
        };
        gsap.ticker.add(ticker);
        gsap.ticker.lagSmoothing(0);

        return () => {
          if (ticker) gsap.ticker.remove(ticker);
          lenis?.destroy();
          lenis = null;
          ticker = null;
          lenisRef.current = null;
        };
      },
    );

    const ctx = gsap.context(() => {
      // Lock intro in the "from" pose under the curtain (played on reveal).
      gsap.set(".nav", { opacity: 0, y: -24 });
      gsap.set(".hero__line span", { yPercent: 110 });
      gsap.set([".hero__meta", ".hero__bottom", ".hero__index"], {
        opacity: 0,
        y: 20,
      });
      const scrollNav = document.querySelector(".scroll-nav");
      if (scrollNav) gsap.set(scrollNav, { opacity: 0 });

      // Draw section index underlines
      gsap.utils.toArray<HTMLElement>("[data-draw]").forEach((el) => {
        if (reduced) {
          gsap.set(el, { scaleX: 1 });
          return;
        }
        gsap.fromTo(
          el,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: 1.1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
            },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        if (reduced) {
          gsap.set(el, { opacity: 1, y: 0 });
          return;
        }
        gsap.fromTo(
          el,
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              toggleActions: "play none none none",
            },
            clearProps: "transform",
          },
        );
      });

      const manifestoWords = gsap.utils.toArray<HTMLElement>(".manifesto__text span");
      if (manifestoWords.length) {
        if (reduced) {
          gsap.set(manifestoWords, { opacity: 1 });
        } else {
          gsap.fromTo(
            manifestoWords,
            { opacity: 0.15 },
            {
              opacity: 1,
              stagger: 0.06,
              ease: "none",
              scrollTrigger: {
                trigger: ".manifesto",
                start: "top 75%",
                end: "center 45%",
                scrub: 0.4,
              },
            },
          );
        }
      }

      // Reuse tweens across pointer events. The GSAP context also owns their cleanup.
      if (!reduced && window.matchMedia("(hover: hover)").matches) {
        const bindHover = (element: HTMLElement, update: (x: number, y: number) => void) => {
          const onMove = (e: MouseEvent) => {
            const rect = element.getBoundingClientRect();
            update((e.clientX - rect.left) / rect.width - 0.5, (e.clientY - rect.top) / rect.height - 0.5);
          };
          const onLeave = () => update(0, 0);
          element.addEventListener("mousemove", onMove);
          element.addEventListener("mouseleave", onLeave);
          interactionCleanups.push(() => {
            element.removeEventListener("mousemove", onMove);
            element.removeEventListener("mouseleave", onLeave);
          });
        };

        for (const panel of document.querySelectorAll<HTMLElement>(".work-card__panel, .about__portrait")) {
          const portrait = panel.classList.contains("about__portrait");
          const glow = panel.querySelector<HTMLElement>(".work-card__glow, .about__portrait-glow");
          const glyph = panel.querySelector<HTMLElement>(".work-card__glyph");
          const duration = portrait ? 0.4 : 0.45;
          gsap.set(panel, { transformPerspective: portrait ? 1000 : 900 });
          const rotateX = gsap.quickTo(panel, "rotationX", { duration, ease: "power2.out" });
          const rotateY = gsap.quickTo(panel, "rotationY", { duration, ease: "power2.out" });
          const glowX = glow && gsap.quickTo(glow, "x", { duration });
          const glowY = glow && gsap.quickTo(glow, "y", { duration });
          const glyphX = glyph && gsap.quickTo(glyph, "x", { duration });
          const glyphY = glyph && gsap.quickTo(glyph, "y", { duration });
          bindHover(panel, (x, y) => {
            rotateX(y * (portrait ? -7 : -2.5));
            rotateY(x * (portrait ? 9 : 3));
            glowX?.(x * (portrait ? 55 : 40));
            glowY?.(y * (portrait ? 40 : 30));
            glyphX?.(x * 18);
            glyphY?.(y * 12);
          });
        }

        const cta = document.querySelector<HTMLElement>(".hero__cta");
        if (cta) {
          const moveX = gsap.quickTo(cta, "x", { duration: 0.35, ease: "power2.out" });
          const moveY = gsap.quickTo(cta, "y", { duration: 0.35, ease: "power2.out" });
          bindHover(cta, (x, y) => {
            moveX(x * cta.offsetWidth * 0.22);
            moveY(y * cta.offsetHeight * 0.28);
          });
        }
      }

      responsive.add(
        "(prefers-reduced-motion: no-preference)",
        () => {
          const track = document.querySelector<HTMLElement>(".works__track");
          const pin = document.querySelector<HTMLElement>(".works__pin");
          if (!track || !pin) return;
          const cards = gsap.utils.toArray<HTMLElement>(".work-card");

          const getStartX = () => {
            const card = cards[0];
            if (!card) return 0;
            return pin.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2);
          };

          const getEndX = () => {
            const card = cards[cards.length - 1];
            if (!card) return getStartX();
            return pin.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2);
          };

          const getTravel = () => Math.max(0, getStartX() - getEndX());
          // Vertical slack while first project stays magnetized to center
          const getHold = () => Math.round(window.innerHeight * 0.42);

          const updateCardFocus = () => {
            const pinRect = pin.getBoundingClientRect();
            const focusX = pinRect.left + pinRect.width * 0.5;
            // Read all card geometry before writing transforms and filters.
            const distances = cards.map((card) => {
              const rect = card.getBoundingClientRect();
              const cardMid = rect.left + rect.width / 2;
              return Math.min(1, Math.abs(cardMid - focusX) / (pinRect.width * 0.7));
            });
            cards.forEach((card, index) => {
              const t = distances[index];
              gsap.set(card, {
                opacity: 1 - t * 0.62,
                scale: 1 - t * 0.1,
                filter: `blur(${(t * 2.4).toFixed(2)}px)`,
              });
            });
          };

          const applyTrackX = (progress: number) => {
            const hold = getHold();
            const travel = getTravel();
            const total = Math.max(1, hold + travel);
            const holdRatio = hold / total;
            const startX = getStartX();
            const endX = getEndX();

            if (progress <= holdRatio) {
              gsap.set(track, { x: startX });
            } else {
              const t = (progress - holdRatio) / Math.max(0.0001, 1 - holdRatio);
              gsap.set(track, { x: gsap.utils.interpolate(startX, endX, t) });
            }
            updateCardFocus();
          };

          gsap.set(track, { x: getStartX() });
          updateCardFocus();

          ScrollTrigger.create({
            trigger: pin,
            start: "top top",
            end: () => `+=${getHold() + getTravel()}`,
            pin: true,
            scrub: 0.45,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            fastScrollEnd: true,
            onUpdate: (self) => applyTrackX(self.progress),
            onRefresh: (self) => applyTrackX(self.progress),
          });
        },
      );

      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });

      ScrollTrigger.create({
        start: "top -40",
        onEnter: () => document.querySelector(".nav")?.classList.add("is-scrolled"),
        onLeaveBack: () =>
          document.querySelector(".nav")?.classList.remove("is-scrolled"),
      });
    });

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener("resize", onResize);
    const refreshTimers = [100, 400, 900].map((ms) =>
      window.setTimeout(() => ScrollTrigger.refresh(), ms),
    );

    return () => {
      refreshTimers.forEach(clearTimeout);
      window.removeEventListener("resize", onResize);
      interactionCleanups.forEach((cleanup) => cleanup());
      responsive.revert();
      ctx.revert();
      lenisRef.current = null;
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, [ready, reduced]);

  // Visible intro starts only after the curtain has fully cleared.
  useLayoutEffect(() => {
    if (!reveal) return;

    if (reduced) {
      gsap.set(".nav", { opacity: 1, y: 0 });
      gsap.set(".hero__line span", { yPercent: 0 });
      gsap.set([".hero__meta", ".hero__bottom", ".hero__index"], {
        opacity: 1,
        y: 0,
      });
      const scrollNav = document.querySelector(".scroll-nav");
      if (scrollNav) gsap.set(scrollNav, { opacity: 1 });
      return;
    }

    const ctx = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
      const scrollNav = document.querySelector(".scroll-nav");

      intro
        .to(
          ".nav",
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            clearProps: "transform",
          },
          0,
        )
        .to(
          ".hero__line span",
          {
            yPercent: 0,
            duration: 0.9,
            stagger: 0.07,
            ease: "power4.out",
            clearProps: "transform",
          },
          0.04,
        )
        .to(
          [".hero__meta", ".hero__bottom", ".hero__index"],
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.05,
            clearProps: "transform",
          },
          0.22,
        );

      if (scrollNav) {
        intro.to(
          scrollNav,
          {
            opacity: 1,
            duration: 0.55,
            ease: "power2.out",
          },
          0.28,
        );
      }
    });

    return () => ctx.revert();
  }, [reveal, reduced]);

  return (
    <>
      {booting && (
        <Preloader
          onReady={onPreloaderReady}
          onReveal={onPreloaderReveal}
          onExitComplete={onPreloaderExit}
        />
      )}
      {ready && !reduced && <ShaderCanvas scrollRef={scrollProgressRef} />}
      <div className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      {!reduced && <Cursor />}
      {ready && <ScrollNav onJump={scrollToId} scrollRef={scrollProgressRef} />}

      <PortfolioPage
        ready={ready}
        reveal={reveal}
        emailCopied={emailCopied}
        onCopyEmail={copyEmail}
        onNavClick={onNavClick}
      />
    </>
  );
}
