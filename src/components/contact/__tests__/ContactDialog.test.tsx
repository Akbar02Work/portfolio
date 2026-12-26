import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactDialog } from "../ContactDialog";

const execCommand = vi.fn<(command: string) => boolean>();
const originalExecCommand = Object.getOwnPropertyDescriptor(document, "execCommand");
const writeText = vi.fn<(text: string) => Promise<void>>();

const clickLink = (link: HTMLElement) => {
  let prevented = false;
  document.addEventListener("click", (event) => {
    prevented = event.defaultPrevented;
    event.preventDefault();
  }, { once: true });
  fireEvent.click(link);
  return prevented;
};

describe("ContactDialog", () => {
  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    execCommand.mockReset().mockReturnValue(false);
    Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  });

  afterEach(() => {
    cleanup();
    if (originalExecCommand) Object.defineProperty(document, "execCommand", originalExecCommand);
    else Reflect.deleteProperty(document, "execCommand");
  });

  it("keeps a direct link available when both clipboard methods fail", async () => {
    writeText.mockRejectedValue(new Error("Blocked"));
    render(<ContactDialog trigger={<button type="button">Contact</button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Contact" }));
    const copy = screen.getByRole("link", { name: "Copy Telegram link" });
    await act(async () => { clickLink(copy); });
    const direct = screen.getByRole("link", { name: "Open Telegram" });
    expect(direct.getAttribute("href")).toBe(copy.getAttribute("href"));
    expect(clickLink(direct)).toBe(false);
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it("does not retry or report a stale clipboard failure after a newer copy succeeds", async () => {
    let rejectFirst!: (error: Error) => void;
    writeText.mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectFirst = reject; }));
    render(<ContactDialog open />);
    clickLink(screen.getByRole("link", { name: "Copy Telegram link" }));
    await act(async () => { clickLink(screen.getByRole("link", { name: "Copy GitHub link" })); });
    await act(async () => { rejectFirst(new Error("Blocked")); });

    expect(execCommand).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("GitHub link copied");
  });

  it("reports copy failure and allows retrying without navigating", async () => {
    writeText.mockRejectedValueOnce(new DOMException("Clipboard denied", "NotAllowedError"));
    render(<ContactDialog trigger={<button type="button">Contact</button>} />);
    fireEvent.click(screen.getByRole("button", { name: "Contact" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Show and copy phone number" })));

    expect(screen.getByRole("alert").textContent).toContain("Couldn't copy the number");
    expect(screen.queryByRole("status")).toBeNull();
    const call = screen.getByRole("link", { name: "Call" });
    expect(call.getAttribute("href")).toMatch(/^tel:\+/);
    expect(clickLink(call)).toBe(false);

    await act(async () => expect(clickLink(screen.getByRole("link", { name: /Phone .* — copy number/ }))).toBe(true));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Phone number copied to clipboard")).toBeTruthy();
  });
});
