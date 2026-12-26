import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ThemeProvider } from "@/hooks/useTheme";
import { PageTransitionProvider, ViewTransitionLink } from "@/hooks/usePageTransition";
import { ThemeMenu } from "@/components/layout/navbar/ThemeMenu";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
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
  vi.restoreAllMocks();
  document.documentElement.classList.remove("instant-styles", "dark");
  localStorage.clear();
});

describe("ViewTransitionLink", () => {
  it("never hijacks modified clicks or non-_self targets", () => {
    const LocationEcho = () => <output data-testid="loc">{useLocation().pathname}</output>;
    render(
      <Providers initial="/">
        <ViewTransitionLink to="/projects/voicenotes">Normal</ViewTransitionLink>
        <ViewTransitionLink to="/projects/voicenotes" target="_blank">Blank</ViewTransitionLink>
        <LocationEcho />
      </Providers>,
    );

    let preventedByLink = false;
    const stopJsdomNav = (e: Event) => { preventedByLink = e.defaultPrevented; e.preventDefault(); };
    window.addEventListener("click", stopJsdomNav);
    try {
      const link = screen.getByText("Normal");
      for (const mods of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { shiftKey: true }]) {
        link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...mods }));
        expect(preventedByLink).toBe(false);
      }

      screen.getByText("Blank").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }));
      expect(preventedByLink).toBe(false);
    } finally {
      window.removeEventListener("click", stopJsdomNav);
    }
  });
});

describe("ThemeMenu", () => {
  it("keeps closed items tabIndex=-1, opens at last on ArrowUp, and closes on outside pointerdown", () => {
    render(<Providers><ThemeMenu /></Providers>);
    const trigger = screen.getByRole("button", { name: /select theme/i });
    const items = () => screen.getAllByRole("menuitem", { hidden: true });

    for (const item of items()) expect(item.tabIndex).toBe(-1);

    fireEvent.keyDown(trigger, { key: "ArrowUp" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(items()[items().length - 1]);
    for (const item of items()) expect(item.tabIndex).toBe(0);

    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    for (const item of items()) expect(item.tabIndex).toBe(-1);
  });
});

describe("useCopyFeedback", () => {
  it("enforces latest-wins monotonic ordering under out-of-order async resolution", async () => {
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
      await act(async () => { resolvers[1]!(); await p2; });
      expect(result.current.copiedKey).toBe("b");
      await act(async () => { resolvers[0]!(); await p1; });
      expect(result.current.copiedKey).toBe("b");
      unmount();
    } finally {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: origClipboard });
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

    selected().focus();
    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    expect(selected().id).toBe(deviceTabId("panel", "phone"));
    expect(document.activeElement).toBe(selected());
    expect(panel.getAttribute("aria-labelledby")).toBe(selected().id);
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([-1, 0]);

    fireEvent.keyDown(selected(), { key: "ArrowRight" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "desktop"));
    fireEvent.keyDown(selected(), { key: "ArrowLeft" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "phone"));
    fireEvent.keyDown(selected(), { key: "Home" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "desktop"));
    fireEvent.keyDown(selected(), { key: "End" });
    expect(document.activeElement?.id).toBe(deviceTabId("panel", "phone"));

    const shortcut = fireEvent.keyDown(selected(), { key: "ArrowLeft", altKey: true });
    expect(shortcut).toBe(true);
    expect(selected().id).toBe(deviceTabId("panel", "phone"));
  });
});
