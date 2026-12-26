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
    expect(document.querySelector(".door-link")).toHaveAttribute("href", "/creative/en");
    expect(screen.getAllByRole("link", { name: "Open case study" }).map((link) => link.getAttribute("href"))).toEqual(["/projects/voicenotes", "/projects/lumingo"]);
  });
});
