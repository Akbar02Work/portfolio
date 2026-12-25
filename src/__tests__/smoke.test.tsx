import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../App";

describe("smoke", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
  });

  it("renders the current home sections and editorial project links", () => {
    window.history.replaceState({}, "", "/");
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: /android engineer/i })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: /about me/i })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Selected Projects" })).toBeTruthy();
    expect(document.querySelector(".door-link")).toHaveAttribute("href", "/creative/en");
    expect(screen.getAllByRole("link", { name: "Open case study" }).map((link) => link.getAttribute("href"))).toEqual(["/projects/voicenotes", "/projects/lumingo"]);
  });

  it("renders the project detail flow", async () => {
    window.history.replaceState({}, "", "/projects/voicenotes");
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "AI Voice Notes" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Film & screens" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Engineering note" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Key Features" })).toBeTruthy();
    // No store listing yet: a disabled "coming soon" badge, not a link.
    expect(screen.getByRole("note", { name: "Google Play — coming soon" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /google play/i })).toBeNull();
    // One set of screens: nothing to switch.
    expect(screen.queryByRole("tablist", { name: "Device" })).toBeNull();
  });

  it("splits the Lumingo gallery by device and keeps the screen when the device changes", async () => {
    window.history.replaceState({}, "", "/projects/lumingo");
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Lumingo" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open Lumingo" }).getAttribute("href")).toBe("https://www.lumingo.me/en");
    const shown = () => document.querySelector('figure[aria-pressed="true"] img')?.getAttribute("src");
    expect(shown()).toBe("/creative/img/lumingo-1-en.webp");
    fireEvent.click(screen.getByRole("button", { name: "Next screen" }));
    expect(shown()).toBe("/creative/img/lumingo-2-en.webp");

    const [computer, phone, ios] = screen.getAllByRole("tab");
    expect(computer!.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(computer!, { key: "ArrowRight" });
    expect(phone!.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(phone);
    expect(shown()).toBe("/creative/img/lumingo-2-m-en.webp");

    // iOS is announced, but there is nothing to open: neither a click nor the arrows reach it.
    expect(ios!.textContent).toBe("iOSSoon");
    expect((ios as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(ios!);
    expect(phone!.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(phone!, { key: "ArrowRight" });
    expect(computer!.getAttribute("aria-selected")).toBe("true");

    // Every platform has a stack of its own, and every technology a named role.
    const stacks = ["Web", "Android", "iOS"].map((name) => screen.getByRole("heading", { level: 3, name }).parentElement!.parentElement!.textContent);
    expect(stacks[0]).toMatch(/Open beta.*TypeScript.*Next\.js/);
    expect(stacks[1]).toMatch(/Release in the works.*Kotlin.*Jetpack Compose/);
    expect(stacks[2]).toMatch(/Soon.*Swift.*SwiftUI/);
    expect(stacks.join()).not.toContain("module");
  });
});
