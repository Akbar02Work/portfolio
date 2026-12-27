import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rememberLocale } from "@/i18n/useI18n";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ThemeProvider, useTheme } from "@/hooks/useTheme";
import { PageTransitionProvider, ViewTransitionLink } from "@/hooks/usePageTransition";
import { LocalizedText } from "@/components/ui/LocalizedText";
import { ThemeMenu } from "@/components/layout/navbar/ThemeMenu";
import { HiddenVersionsDialog } from "@/components/layout/navbar/HiddenVersionsDialog";
import { Navbar } from "@/components/layout/Navbar";
import Index from "@/pages/Index";
import { useEasterLogo } from "@/hooks/useEasterLogo";
import { useScrollMemory } from "@/hooks/useScrollMemory";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useLoopCarousel } from "@/hooks/useLoopCarousel";
import { copyText } from "@/lib/clipboard";
import ProjectMediaFrame from "@/components/project/ProjectMediaFrame";
import ProjectGallery from "@/components/project/ProjectGallery";
import { projectsByLocale } from "@/data/projects";
import PromoPlayer from "@/components/project/PromoPlayer";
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
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("instant-styles", "dark");
  localStorage.clear();
});

describe("Navigation", () => {
  it("leaves links with a modifier key or a target of their own to the browser", () => {
    render(
      <Providers>
        <ViewTransitionLink to="/projects/voicenotes">Normal</ViewTransitionLink>
        <ViewTransitionLink to="/projects/voicenotes" target="_blank">Blank</ViewTransitionLink>
      </Providers>,
    );
    let taken = false;
    const look = (e: Event) => { taken = e.defaultPrevented; e.preventDefault(); };
    const click = (name: string, init: MouseEventInit = {}) => { fireEvent.click(screen.getByText(name), { button: 0, ...init }); return taken; };
    window.addEventListener("click", look);
    try {
      const keys = ["metaKey", "ctrlKey", "shiftKey", "altKey"];
      for (let mask = 0; mask < 16; mask++) for (const button of [0, 1, 2]) {
        const modifiers = Object.fromEntries(keys.map((key, bit) => [key, Boolean(mask & (1 << bit))]));
        const event = { ...modifiers, button };
        expect(click("Normal", event), JSON.stringify(event)).toBe(!mask && !button);
        expect(click("Blank", event), JSON.stringify(event)).toBe(false);
      }
    } finally {
      window.removeEventListener("click", look);
    }
  });

  it("three plain clicks on the logo of the home page open the hidden versions", () => {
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

  it("Back restores the position of the project that was left", () => {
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

  it("ThemeMenu is out of the Tab order while closed, opens by keyboard and closes on a press outside", () => {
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

  it("carries a Russian URL choice into Creative from the hidden versions dialog", () => {
    rememberLocale("en");
    render(<Providers initial="/ru"><HiddenVersionsDialog open onOpenChange={() => {}} returnFocusRef={{ current: null }} /></Providers>);
    const creative = screen.getByRole("link", { name: /Creative/ });
    expect(creative).toHaveAttribute("href", "/creative/");
    creative.addEventListener("click", (e) => e.preventDefault(), { once: true });
    fireEvent.click(creative);
    expect(localStorage.getItem("locale")).toBe("ru");
  });

  it("keeps keyboard focus out of a dismissed Projects menu and inside an active one", () => {
    vi.useFakeTimers();
    render(<Providers><Navbar /></Providers>);
    const trigger = screen.getByRole("button", { name: "Projects" });
    const other = screen.getByRole("button", { name: "About" });
    act(() => other.focus());
    fireEvent.mouseEnter(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(other, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(other).toHaveFocus();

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

    const last = screen.getByRole("menuitem", { name: "Lumingo" });
    for (const [direction, end] of [["ArrowUp", last], ["ArrowDown", first]] as const) {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      expect(trigger).toHaveFocus();
      fireEvent.keyDown(trigger, { key: direction });
      act(() => vi.advanceTimersByTime(50));
      expect(end).toHaveFocus();
      for (const [key, expected] of [["Home", first], ["ArrowUp", last], ["ArrowDown", first], ["End", last]] as const) {
        fireEvent.keyDown(document.activeElement!, { key });
        expect(expected).toHaveFocus();
      }
    }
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

  it("an old browser without the observers and matchMedia still gets the menus and the gallery", () => {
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
            <ThemeMenu />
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

describe("Content", () => {
  it("LocalizedText shows one language and hides the other from readers and search", () => {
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

  it("falls back to the original picture when a modern format fails", () => {
    const { container } = render(<Providers><ProjectMediaFrame image="/projects/voicenotes/01-home.png" alt="Screen" /></Providers>);
    expect(container.querySelectorAll("source").length).toBeGreaterThan(0);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelectorAll("source")).toHaveLength(0);
    expect(container.querySelector("img")).toHaveAttribute("src", expect.stringContaining("01-home.png"));
  });

  it("copyText tells whether the text was copied, with or without the Clipboard API", async () => {
    const clipboard = navigator.clipboard, exec = document.execCommand;
    try {
      for (const api of ["ok", "refused", "missing"]) for (const command of [true, false]) {
        const copied = api === "ok" || command;
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: api === "missing" ? undefined : { writeText: async () => { if (api === "refused") throw new Error("denied"); } } });
        document.execCommand = () => command;
        expect(await copyText("text"), `Clipboard API ${api}, old command ${command}`).toBe(copied);
        expect(document.querySelector("textarea")).toBeNull();
      }
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
      document.execCommand = exec;
    }
  });

  it("only the latest request may report a copy or retry through the selection", async () => {
    const clipboard = navigator.clipboard, command = document.execCommand;
    const keys = ["a", "b", "c"];
    const orders = ["abc", "acb", "bac", "bca", "cab", "cba"];
    try {
      for (const order of orders) for (let mask = 0; mask < 8; mask++) {
        const pending = new Map<string, () => void>();
        const success = (key: string) => Boolean(mask & (1 << keys.indexOf(key)));
        const fallback = vi.fn(() => false);
        document.execCommand = fallback;
        const writeText = (key: string) => new Promise<void>((resolve, reject) => {
          pending.set(key, () => success(key) ? resolve() : reject(new Error("denied")));
        });
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
        const { result, unmount } = renderHook(() => useCopyFeedback());
        const requests = new Map<string, Promise<void>>();
        act(() => { for (const key of keys) requests.set(key, result.current.copy(key, key)); });
        const completed = new Set<string>();
        for (const key of order) {
          await act(async () => { pending.get(key)!(); await requests.get(key); });
          completed.add(key);
          const latest = completed.has("c"), trace = `order ${order}, success mask ${mask}, after ${key}`;
          expect(result.current.copiedKey, trace).toBe(latest && success("c") ? "c" : null);
          expect(result.current.failedKey, trace).toBe(latest && !success("c") ? "c" : null);
          expect(result.current.copiedKeys, trace).toEqual(new Set([...completed].filter(success)));
          expect(fallback, trace).toHaveBeenCalledTimes(latest && !success("c") ? 1 : 0);
        }
        unmount();
      }
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
      document.execCommand = command;
    }
  });

  it.each([[2, 1], [7, 9]])("the gallery slides toward the clicked screen and across its seam (%i screens, copy %i)", (total, target) => {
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
    expect(strip).toHaveAttribute("data-active", String(total + target % total));

    // At either seam a second selection must work immediately, even before the next paint.
    const media = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => ({ ...media(query), matches: query.includes("reduced-motion") }));
    for (let i = 0; i < 3 * total; i++) {
      fireEvent.click(screen.getByText(String(i)));
      const expected = total + i % total;
      expect(strip, `copy ${i} of ${total}`).toHaveAttribute("data-active", String(expected));
      expect(strip.scrollLeft).toBe(expected * 100);
    }
  });

  it("the film goes on from the same second when the theme changes", () => {
    const film = (theme: string) => (
      <Providers>
        <PromoPlayer video={`/projects/voicenotes/promo-${theme}.mp4`} poster={`/projects/voicenotes/promo-${theme}-poster.jpg`} captions="/projects/voicenotes/promo.vtt" />
      </Providers>
    );
    for (const time of [0, 0.01, 12.5, 41.999, 42]) for (const paused of [true, false]) {
      for (const duration of [12, 42]) for (const changes of [1, 2]) {
        const { container, rerender, unmount } = render(film("light"));
        const current = () => container.querySelector("video")!;
        const play = vi.fn().mockResolvedValue(undefined);
        current().currentTime = time;
        Object.defineProperty(current(), "paused", { configurable: true, value: paused });
        for (let i = 0; i < changes; i++) {
          rerender(film(i % 2 ? "light" : "dark"));
          // Replacing a source resets playback before metadata for the last one arrives.
          current().currentTime = 0;
          Object.defineProperty(current(), "paused", { configurable: true, value: true });
        }
        const player = current();
        player.play = play;
        Object.defineProperty(player, "duration", { configurable: true, value: duration });
        fireEvent.loadedMetadata(player);
        const description = JSON.stringify({ time, paused, duration, changes });
        expect(player.currentTime, description).toBe(Math.min(time, duration));
        expect(play, description).toHaveBeenCalledTimes(paused ? 0 : 1);
        unmount();
      }
    }
  });
});

describe("DeviceTabs", () => {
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

    const enabled = tabs();
    selected().focus();
    for (const start of enabled) for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      for (const modifier of [null, "altKey", "metaKey", "ctrlKey"]) {
        fireEvent.click(start);
        start.focus();
        const consumed = !fireEvent.keyDown(start, modifier ? { key, [modifier]: true } : { key });
        const target = modifier ? start : key === "Home" ? enabled[0] : key === "End" ? enabled[enabled.length - 1] : enabled.find((tab) => tab !== start);
        expect(consumed).toBe(!modifier);
        expect(document.activeElement).toBe(target);
        expect(selected()).toBe(target);
        expect(panel.getAttribute("aria-labelledby")).toBe(target!.id);
        expect(enabled.filter((tab) => tab.tabIndex === 0)).toEqual([target]);
      }
    }
  });
});
