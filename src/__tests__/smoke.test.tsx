import { cleanup, render, screen } from "@testing-library/react";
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
    // Lumingo is teased as "coming soon" but has no public case to link to.
    const lumingo = screen.getByRole("heading", { name: "Lumingo", level: 3 }).closest("article")!;
    expect(lumingo.querySelector("a")).toBeNull();
    expect(lumingo.textContent).toContain("Coming soon");
    expect(screen.getAllByRole("link", { name: "Open case study" })).toHaveLength(1);
    expect(document.querySelector('a[href*="lumingo"]')).toBeNull();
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
  });
});
