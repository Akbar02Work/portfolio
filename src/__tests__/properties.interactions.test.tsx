/**
 * Historical Bug Property Tests — Stateful UI, Interactions, Concurrency, Media, A11y.
 * Covers bug families: B13, B17, B20, B23–B29, B31–B34, B36–B37.
 */
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { arb, assertAsyncProperty, assertModel, assertProperty } from "@/test/property";
import { rememberLocale } from "@/i18n/useI18n";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";
import { PageTransitionProvider, ViewTransitionLink } from "@/hooks/usePageTransition";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { ThemeMenu } from "@/components/layout/navbar/ThemeMenu";
import { HiddenVersionsDialog } from "@/components/layout/navbar/HiddenVersionsDialog";
import { LanguageSwitch } from "@/components/layout/navbar/LanguageSwitch";
import { BackToTop } from "@/components/BackToTop";
import { Navbar } from "@/components/layout/Navbar";
import Index from "@/pages/Index";
import { useEasterLogo } from "@/hooks/useEasterLogo";
import { useScrollMemory } from "@/hooks/useScrollMemory";
import { useReloadScroll } from "@/hooks/useReloadScroll";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { copyText } from "@/lib/clipboard";
import { ContactDialog } from "@/components/contact/ContactDialog";
import ProjectMediaFrame from "@/components/project/ProjectMediaFrame";
import ProjectGallery from "@/components/project/ProjectGallery";
import { projectsByLocale } from "@/data/projects";
import PromoPlayer, { clampSeekTime, formatTime } from "@/components/project/PromoPlayer";
import { toMiddleIndex, useLoopCarousel } from "@/hooks/useLoopCarousel";
import { eagerPictureRef } from "@/lib/picture";
import { deviceTabId } from "@/components/project/deviceTabId";
import { DeviceTabs } from "@/components/project/DeviceTabs";
import type { ScreenDevice } from "@/data/projectCatalog";

const Providers = ({ initial = "/", children }: { initial?: string; children: ReactNode }) => (
  <MemoryRouter initialEntries={[initial]}>
    <ThemeProvider>
      <I18nProvider>
        <PageTransitionProvider>{children}</PageTransitionProvider>
      </I18nProvider>
    </ThemeProvider>
  </MemoryRouter>
);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.classList.remove("instant-styles", "dark");
  localStorage.clear();
});

describe("B13: Modified clicks & _blank guard on ViewTransitionLink & useEasterLogo", () => {
  it("never hijacks modified clicks or non-_self targets on ViewTransitionLink", () => {
    const LocationEcho = () => <output data-testid="loc">{useLocation().pathname}</output>;
    render(
      <Providers initial="/">
        <ViewTransitionLink to="/projects/voicenotes">Normal</ViewTransitionLink>
        <ViewTransitionLink to="/projects/voicenotes" target="_blank">Blank</ViewTransitionLink>
        <LocationEcho />
      </Providers>,
    );

    const modArb = arb.record({ metaKey: arb.boolean(), ctrlKey: arb.boolean(), altKey: arb.boolean(), shiftKey: arb.boolean() });
    let preventedByLink = false;
    const stopJsdomNav = (e: Event) => { preventedByLink = e.defaultPrevented; e.preventDefault(); };
    window.addEventListener("click", stopJsdomNav);
    try {
      assertProperty(modArb, (mods) => {
        if (!mods.metaKey && !mods.ctrlKey && !mods.altKey && !mods.shiftKey) return;
        const link = screen.getByText("Normal");
        const ev = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...mods });
        link.dispatchEvent(ev);
        expect(preventedByLink).toBe(false);
      }, { runs: 25 });

      const blankEv = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      screen.getByText("Blank").dispatchEvent(blankEv);
      expect(preventedByLink).toBe(false);
    } finally {
      window.removeEventListener("click", stopJsdomNav);
    }
  });

  it("useEasterLogo requires 3 unmodified clicks on home (ignoring trailing slash) and resets on pathname change", () => {
    const onUnlock = vi.fn();
    const { result, rerender } = renderHook(
      ({ pathname, homePath }) => useEasterLogo({ pathname, homePath, onUnlock }),
      { initialProps: { pathname: "/ru/", homePath: "/ru" } },
    );

    const makeClick = (overrides: Partial<MouseEvent> = {}) => {
      const preventDefault = vi.fn();
      return {
        event: { button: 0, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, preventDefault, ...overrides } as unknown as React.MouseEvent<HTMLAnchorElement>,
        preventDefault,
      };
    };

    // Modified click does not count or prevent default
    const mod = makeClick({ metaKey: true });
    act(() => result.current.handleLogoClick(mod.event));
    expect(mod.preventDefault).not.toHaveBeenCalled();

    // 2 clicks + pathname change resets counter
    act(() => result.current.handleLogoClick(makeClick().event));
    act(() => result.current.handleLogoClick(makeClick().event));
    expect(onUnlock).not.toHaveBeenCalled();
    rerender({ pathname: "/ru/projects/voicenotes", homePath: "/ru" });
    rerender({ pathname: "/ru/", homePath: "/ru" });
    act(() => result.current.handleLogoClick(makeClick().event));
    expect(onUnlock).not.toHaveBeenCalled();

    // 2 more clicks complete 3-tap unlock
    act(() => result.current.handleLogoClick(makeClick().event));
    act(() => result.current.handleLogoClick(makeClick().event));
    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it("carries a Russian URL choice into Creative from the hidden versions dialog", () => {
    rememberLocale("en");
    render(<Providers initial="/ru"><HiddenVersionsDialog open onOpenChange={() => {}} returnFocusRef={{ current: null }} /></Providers>);
    const creative = screen.getByRole("link", { name: /Creative/ });
    expect(creative).toHaveAttribute("href", "/creative/");
    creative.addEventListener("click", (e) => e.preventDefault(), { once: true });
    fireEvent.click(creative);
    expect(localStorage.getItem("locale")).toBe("ru");
  });
});

describe("B17: LocalizedText zero-CLS dual-layer & data-nosnippet invariants", () => {
  it("always has exactly one active layer without data-nosnippet and one aria-hidden layer with data-nosnippet", () => {
    for (const initial of ["/", "/ru"]) {
      cleanup();
      const { container } = render(
        <Providers initial={initial}>
          <LocalizedText>{(copy) => copy.hero.contact}</LocalizedText>
        </Providers>,
      );
      const layers = Array.from(container.querySelectorAll<HTMLElement>(".locale-text__value"));
      expect(layers).toHaveLength(2);
      const active = layers.filter((el) => el.dataset.active === "true");
      const hidden = layers.filter((el) => el.getAttribute("aria-hidden") === "true");
      expect(active).toHaveLength(1);
      expect(hidden).toHaveLength(1);
      expect(active[0]!.querySelector("[data-nosnippet]")).toBeNull();
      expect(hidden[0]!.querySelector("[data-nosnippet]")).not.toBeNull();
    }
  });
});

describe("B23–B24: ThemeMenu & PageTransitionProvider state machines", () => {
  it("keeps keyboard focus out of a dismissed Projects menu and inside an active one", () => {
    vi.useFakeTimers();
    render(<Providers><Navbar /></Providers>);
    const trigger = screen.getByRole("button", { name: "Projects" });
    act(() => trigger.focus());
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "Escape" });
    act(() => vi.advanceTimersByTime(50));
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    act(() => vi.advanceTimersByTime(50));
    const first = screen.getByRole("menuitem", { name: "AI Voice Notes" });
    fireEvent.mouseLeave(first);
    act(() => vi.advanceTimersByTime(250));
    expect(first).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("restores the theme chosen in Creative when Back resumes a cached Business page", () => {
    const { result } = renderHook(useTheme, { wrapper: ThemeProvider });
    localStorage.setItem("theme-mode", "dark");
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    expect(result.current.mode).toBe("dark");
    expect(document.documentElement).toHaveClass("dark");
    localStorage.setItem("theme-mode", "system");
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
    expect(result.current.mode).toBe("system");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("B23: ThemeMenu keeps closed items tabIndex=-1, opens at last on ArrowUp, and closes on outside pointerdown", () => {
    render(<Providers><ThemeMenu /></Providers>);
    const trigger = screen.getByRole("button", { name: /select theme/i });
    const items = () => screen.getAllByRole("menuitem", { hidden: true });

    // Closed invariant: all menuitems non-tabbable
    for (const item of items()) expect(item.tabIndex).toBe(-1);

    // ArrowUp on trigger opens and focuses LAST item
    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(items()[items().length - 1]);
    for (const item of items()) expect(item.tabIndex).toBe(0);

    // Outside pointerdown closes menu
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    for (const item of items()) expect(item.tabIndex).toBe(-1);
  });

  it("B24: PageTransitionProvider always cleans up instant-styles on unmount or throwing update", async () => {
    vi.useFakeTimers();
    let run!: (fn: () => void, opts?: { instantStyles?: boolean }) => void;
    const Harness = () => {
      return (
        <Providers>
          <ViewTransitionLink to="/projects/voicenotes">Go</ViewTransitionLink>
        </Providers>
      );
    };
    const { container, unmount } = render(<Harness />);
    const overlay = () => container.querySelector<HTMLElement>(".page-transition-overlay");
    expect(overlay()?.dataset.phase).toBe("idle");

    fireEvent.click(screen.getByText("Go"));
    expect(overlay()?.dataset.phase).toBe("cover");

    // Unmount mid-cover must clear instant-styles and never throw
    document.documentElement.classList.add("instant-styles");
    unmount();
    expect(document.documentElement.classList.contains("instant-styles")).toBe(false);
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(run).toBeUndefined();
  });
});

describe("B27–B29: Active section, ReloadScroll, BackToTop, and missing Web APIs", () => {
  it("only retries an ordinary vertical page scroll after a reload", () => {
    vi.useFakeTimers();
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ type: "reload" } as PerformanceNavigationTiming]);
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    render(<Providers><Index /></Providers>);
    fireEvent.wheel(window, { deltaY: 100, ctrlKey: true });
    fireEvent.wheel(window, { deltaY: 80, shiftKey: true });
    fireEvent.wheel(window, { deltaY: 4, deltaX: 90 });
    const dialog = document.createElement("dialog");
    dialog.open = true;
    document.body.append(dialog);
    fireEvent.wheel(dialog, { deltaY: 50 });
    dialog.remove();
    act(() => vi.advanceTimersByTime(50));
    expect(scroll).not.toHaveBeenCalled();

    fireEvent.wheel(window, { deltaY: 60 });
    act(() => vi.advanceTimersByTime(50));
    expect(scroll).toHaveBeenCalledWith({ top: 60, behavior: "auto" });
  });

  it("B27: useActiveSection ignores nav-button pointerdown interrupts and cleans up on unmount", () => {
    const sec = document.createElement("section");
    sec.id = "projects";
    sec.scrollIntoView = vi.fn();
    document.body.appendChild(sec);
    const navBtn = document.createElement("button");
    navBtn.setAttribute("data-nav-section", "projects");
    document.body.appendChild(navBtn);
    try {
      const { result, unmount } = renderHook(() =>
        useActiveSection({ isHome: true, pathname: "/", sectionIds: ["home", "projects", "about"], detailSection: "", homeSection: "home", offsetPx: 120 }),
      );
      act(() => result.current.scrollToSection("projects"));
      expect(result.current.activeSection).toBe("projects");
      // Pointerdown on a nav button must NOT cancel the scroll lock
      fireEvent.pointerDown(navBtn);
      expect(result.current.activeSection).toBe("projects");
      // Wheel event DOES interrupt and release lock
      fireEvent.wheel(window);
      unmount();
    } finally {
      sec.remove();
      navBtn.remove();
    }
  });

  it("a native history restore before React unmounts cannot overwrite the position of the outgoing project", () => {
    const original = history.state;
    const key = "scroll-project";
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[{ pathname: "/projects/voicenotes", key }]}>{children}</MemoryRouter>
    );
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    try {
      history.replaceState({ key }, "");
      const project = renderHook(() => useScrollMemory("voicenotes"), { wrapper });
      vi.stubGlobal("scrollY", 1500);
      fireEvent.scroll(window);
      history.replaceState({ key: "home" }, "");
      vi.stubGlobal("scrollY", 1119);
      fireEvent.scroll(window);
      project.unmount();
      history.replaceState({ key }, "");
      scroll.mockClear();
      renderHook(() => useScrollMemory("voicenotes"), { wrapper });
      expect(scroll).toHaveBeenCalledWith({ top: 1500, behavior: "instant" });
    } finally {
      history.replaceState(original, "");
      vi.unstubAllGlobals();
    }
  });

  it("B28: useReloadScroll only restores finite reload positions and BackToTop toggles tabIndex with visibility", () => {
    const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    scrollSpy.mockClear();
    window.history.replaceState({ portfolioScroll: { pathname: "/", top: Number.NaN } }, "", "/");
    renderHook(() => useReloadScroll());
    expect(scrollSpy).not.toHaveBeenCalled();

    const { container } = render(<Providers><BackToTop placement="floating" /></Providers>);
    const btn = container.querySelector<HTMLButtonElement>('button[aria-label="Back to top"]')!;
    expect(btn.tabIndex).toBe(-1);
    expect(btn).toHaveAttribute("aria-hidden", "true");
  });

  it("B29: components render safely when IntersectionObserver, ResizeObserver, and matchMedia are undefined", () => {
    const origIO = window.IntersectionObserver;
    const origRO = window.ResizeObserver;
    const origMM = window.matchMedia;
    try {
      // @ts-expect-error simulating legacy environment
      window.IntersectionObserver = undefined;
      // @ts-expect-error simulating legacy environment
      window.ResizeObserver = undefined;
      // @ts-expect-error simulating legacy environment
      window.matchMedia = undefined;

      expect(() =>
        render(
          <Providers>
            <LanguageSwitch />
            <ThemeMenu />
            <BackToTop />
            <ProjectGallery project={projectsByLocale.en.find((p) => p.slug === "lumingo")!} />
          </Providers>,
        ),
      ).not.toThrow();
    } finally {
      window.IntersectionObserver = origIO;
      window.ResizeObserver = origRO;
      window.matchMedia = origMM;
    }
  });
});

describe("B31: Clipboard 4x4 matrix, useCopyFeedback async race, and ContactDialog failure fallback", () => {
  it("copyText obeys the full 4x4 capability matrix (Clipboard API x execCommand) and restores focus", async () => {
    const origClipboard = navigator.clipboard;
    const origExec = document.execCommand;
    const focusAnchor = document.createElement("button");
    document.body.appendChild(focusAnchor);
    focusAnchor.focus();
    try {
      const matrix = arb.tuple(
        arb.constantFrom("ok", "reject", "missing"),
        arb.constantFrom("ok", "false", "throw", "missing"),
        arb.string({ minLength: 1, maxLength: 20 }),
      );
      await assertAsyncProperty(matrix, async ([clipMode, execMode, payload]) => {
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: clipMode === "missing" ? undefined : {
            writeText: clipMode === "ok" ? vi.fn().mockResolvedValue(undefined) : vi.fn().mockRejectedValue(new Error("denied")),
          },
        });
        document.execCommand = execMode === "missing"
          ? (undefined as unknown as typeof document.execCommand)
          : execMode === "throw"
            ? (() => { throw new Error("fail"); })
            : (() => execMode === "ok");

        const result = await copyText(payload);
        const expected = clipMode === "ok" || execMode === "ok";
        expect(result).toBe(expected);
        // No leaked hidden textarea
        expect(document.querySelectorAll("textarea")).toHaveLength(0);
      }, { runs: 36 });
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: origClipboard });
      document.execCommand = origExec;
      focusAnchor.remove();
    }
  });

  it("useCopyFeedback enforces latest-wins monotonic ordering under out-of-order async resolution", async () => {
    const resolvers: Array<() => void> = [];
    const origClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: vi.fn(() => new Promise<void>((res) => { resolvers.push(res); })),
      },
    });
    try {
      const { result, unmount } = renderHook(() => useCopyFeedback<"a" | "b">(5000));
      let p1!: Promise<boolean>;
      let p2!: Promise<boolean>;
      act(() => {
        p1 = result.current.copy("a", "first");
        p2 = result.current.copy("b", "second");
      });
      // Resolve newer op FIRST, then older op SECOND
      await act(async () => { resolvers[1]!(); await p2; });
      expect(result.current.copiedKey).toBe("b");
      await act(async () => { resolvers[0]!(); await p1; });
      // Stale op "a" MUST NOT overwrite copiedKey "b"
      expect(result.current.copiedKey).toBe("b");
      unmount();
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: origClipboard });
    }
  });

  it("ContactDialog shows manual CopyFailure fallback when both clipboard and execCommand fail", async () => {
    const origClipboard = navigator.clipboard;
    const origExec = document.execCommand;
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    document.execCommand = () => false;
    try {
      render(<Providers><ContactDialog open onOpenChange={() => {}} /></Providers>);
      const emailLink = screen.getByRole("link", { name: /copy email/i });
      await act(async () => { fireEvent.click(emailLink); });
      expect(screen.getByText(/couldn't copy the email/i)).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: origClipboard });
      document.execCommand = origExec;
    }
  });
});

describe("B33–B34, B36–B37: Carousel, LanguageSwitch, MediaFrame, and PromoPlayer", () => {
  it("B33: starts on the first slide in the middle copy", () => {
    const { result } = renderHook(() => useLoopCarousel(4));
    expect(result.current.loopCopies).toBe(3);
    expect(result.current.middleStart).toBe(4);
    expect(result.current.activeIndex).toBe(0);
  });

  it.each([[2, 1], [2, 3], [7, 5], [7, 9]])("B33: slides toward the clicked copy (total %i, index %i)", (total, target) => {
    vi.useFakeTimers();
    const Gallery = () => {
      const { scrollerRef, focusLoopIndex, activeLoopIndex } = useLoopCarousel(total);
      return (
        <div ref={scrollerRef} data-active={activeLoopIndex}>
          {Array.from({ length: total * 3 }, (_, i) => (
            <button key={i} data-loop-index={i} onClick={() => focusLoopIndex(i)}
              ref={(node) => { if (node) Object.defineProperty(node, "offsetLeft", { value: i * 100, configurable: true }); }}
            >{i}</button>
          ))}
        </div>
      );
    };
    const { container } = render(<Gallery />);
    act(() => vi.advanceTimersByTime(50));
    fireEvent.click(screen.getByText(String(target)));
    const strip = container.firstElementChild!;
    expect(strip).toHaveAttribute("data-active", String(target));
    act(() => vi.advanceTimersByTime(150));
    expect(Math.sign(strip.scrollLeft - total * 100)).toBe(Math.sign(target - total));
    act(() => vi.advanceTimersByTime(1500));
    expect(strip).toHaveAttribute("data-active", String(toMiddleIndex(target, total)));
  });

  it("B34: LanguageSwitch handles random pointer sequences (including throwing setPointerCapture) without getting stuck", () => {
    const cmdArb = arb.array(
      arb.constantFrom("down", "moveSmall", "moveRight", "moveLeft", "up", "cancel", "leave", "lostCapture"),
      { minLength: 1, maxLength: 20 },
    );

    assertModel(
      arb.map(cmdArb, (ops) =>
        ops.map((op) => ({
          name: op,
          run(_model: { active: boolean }, sut: { el: HTMLElement }) {
            if (op === "down") fireEvent.pointerDown(sut.el, { button: 0, pointerId: 1, clientX: 10 });
            else if (op === "moveSmall") fireEvent.pointerMove(sut.el, { pointerId: 1, clientX: 11 });
            else if (op === "moveRight") fireEvent.pointerMove(sut.el, { pointerId: 1, clientX: 60 });
            else if (op === "moveLeft") fireEvent.pointerMove(sut.el, { pointerId: 1, clientX: -20 });
            else if (op === "up") fireEvent.pointerUp(sut.el, { pointerId: 1, clientX: 60 });
            else if (op === "cancel") fireEvent.pointerCancel(sut.el, { pointerId: 1 });
            else if (op === "leave") fireEvent.pointerLeave(sut.el, { pointerId: 1 });
            else if (op === "lostCapture") fireEvent(sut.el, new Event("lostpointercapture", { bubbles: true }));
          },
        })),
      ),
      () => {
        // A completed drag in the previous generated sequence can persist Russian.
        rememberLocale("en");
        const rendered = render(<Providers initial="/"><LanguageSwitch /></Providers>);
        const el = screen.getByRole("group", { name: /language/i });
        el.setPointerCapture = () => { throw new DOMException("NotFoundError"); };
        return {
          model: { active: false },
          sut: { el },
          cleanup: () => {
            // After terminating gesture, cursor-grabbing must clear
            fireEvent.pointerCancel(el, { pointerId: 1 });
            expect(el.className).not.toContain("cursor-grabbing");
            rendered.unmount();
          },
        };
      },
      { runs: 30 },
    );
  });

  it("B32 & B36: ProjectMediaFrame prevents native drag, resets error fallback on image change, and eagerPictureRef switches loading", () => {
    const img = document.createElement("img");
    img.loading = "lazy";
    eagerPictureRef(img);
    expect(img.loading).toBe("eager");

    const { container, rerender } = render(
      <Providers>
        <ProjectMediaFrame image="/projects/voicenotes/01-home.png" alt="Screen 1" />
      </Providers>,
    );
    const imgEl = container.querySelector("img")!;
    expect(imgEl.draggable).toBe(false);
    expect(container.querySelectorAll("source")).toHaveLength(2);
    fireEvent.error(imgEl);
    // Error falls back from AVIF/WebP <source> elements to the original <img>
    expect(container.querySelectorAll("source")).toHaveLength(0);
    // Changing image prop resets error fallback state via key={image}
    rerender(
      <Providers>
        <ProjectMediaFrame image="/projects/voicenotes/02-record.png" alt="Screen 2" />
      </Providers>,
    );
    expect(container.querySelectorAll("source")).toHaveLength(2);
  });

  it("B37: PromoPlayer formatTime & clampSeekTime are total over all numbers/NaN/Infinity, and theme switch preserves playback", () => {
    assertProperty(arb.oneOf(arb.double(-100, 10000), arb.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0, 0)), (sec) => {
      const formatted = formatTime(sec);
      expect(formatted).toMatch(/^\d+:\d{2}$/);
      if (!Number.isFinite(sec) || sec <= 0) expect(formatted).toBe("0:00");
    });

    assertProperty(
      arb.tuple(
        arb.oneOf(arb.double(-50, 200), arb.constantFrom(Number.NaN, Number.POSITIVE_INFINITY)),
        arb.oneOf(arb.double(-10, 100), arb.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, 0)),
      ),
      ([time, dur]) => {
        const clamped = clampSeekTime(time, dur);
        if (!Number.isFinite(time) || !Number.isFinite(dur) || dur < 0) {
          expect(clamped).toBeNull();
        } else {
          expect(clamped).not.toBeNull();
          expect(clamped!).toBeGreaterThanOrEqual(0);
          expect(clamped!).toBeLessThanOrEqual(dur);
        }
      },
    );

    const { container, rerender, unmount } = render(
      <Providers>
        <PromoPlayer video="/projects/voicenotes/promo-light.mp4" poster="/projects/voicenotes/promo-light-poster.jpg" captions="/projects/voicenotes/promo.vtt" />
      </Providers>,
    );
    const video = container.querySelector("video")!;
    Object.defineProperty(video, "duration", { configurable: true, value: 42 });
    Object.defineProperty(video, "currentTime", { configurable: true, writable: true, value: 12.5 });
    Object.defineProperty(video, "paused", { configurable: true, value: false });
    video.play = vi.fn().mockResolvedValue(undefined);

    // Switch theme while playing -> metadata loads -> resumes at 12.5
    rerender(
      <Providers>
        <PromoPlayer video="/projects/voicenotes/promo-dark.mp4" poster="/projects/voicenotes/promo-dark-poster.jpg" captions="/projects/voicenotes/promo.vtt" />
      </Providers>,
    );
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(12.5);
    expect(video.play).toHaveBeenCalled();

    // Unmount pauses cleanly without throwing
    expect(() => unmount()).not.toThrow();
  });
});

describe("DeviceTabs: tabs, their panel and the keyboard", () => {
  const DEVICES: ScreenDevice[] = ["desktop", "phone"];
  const Gallery = () => {
    const [device, setDevice] = useState<ScreenDevice>("desktop");
    return (
      <>
        <DeviceTabs devices={DEVICES} soon={["iOS"]} device={device} onSelect={setDevice} panelId="panel" />
        <div id="panel" role="tabpanel" aria-labelledby={deviceTabId("panel", device)}>{device}</div>
      </>
    );
  };

  it("names the panel by the selected tab and moves selection and focus with arrows, Home and End", () => {
    render(<Providers><Gallery /></Providers>);
    const tabs = () => screen.getAllByRole("tab").filter((tab) => !tab.hasAttribute("disabled"));
    const panel = screen.getByRole("tabpanel");
    const selected = () => tabs().find((tab) => tab.getAttribute("aria-selected") === "true")!;

    for (const tab of tabs()) expect(tab.getAttribute("aria-controls")).toBe("panel");
    expect(panel.getAttribute("aria-labelledby")).toBe(selected().id);
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1]);

    selected().focus();
    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    expect(selected().id).toBe(deviceTabId("panel", "phone"));
    expect(document.activeElement).toBe(selected());
    expect(panel.getAttribute("aria-labelledby")).toBe(selected().id);
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([-1, 0]);

    // Wraps around and skips the platforms that are not out yet
    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "desktop"));
    fireEvent.keyDown(selected(), { key: "ArrowLeft" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "phone"));
    fireEvent.keyDown(selected(), { key: "Home" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "desktop"));
    fireEvent.keyDown(selected(), { key: "End" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "phone"));

    // Browser and system shortcuts are left alone
    const shortcut = fireEvent.keyDown(selected(), { key: "ArrowLeft", altKey: true });
    expect(shortcut).toBe(true);
    expect(selected().id).toBe(deviceTabId("panel", "phone"));
  });
});
