import { expect, resizeAndSettle, test } from "./fixtures";

test("Creative Voice Notes keeps the phone in sync through colour changes, resize and reverse scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(7.9);
  const swatch = page.locator('[data-tint="3"]');
  await swatch.click();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await resizeAndSettle(page, 390, 844);
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await seek(4.5);
  await expect(page.locator(".find.on mark").first()).toBeVisible();
  await expect(page.locator(".ph")).not.toHaveCSS("transform", "none");
  await seek(0);
  await expect(page.locator(".say.main")).toBeVisible();
  await expect(page.locator(".list.on")).toBeAttached();
});

test("Creative Voice Notes keeps both players silent until explicitly started", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [], active = new Set<HTMLMediaElement>();
    Object.assign(window, { calls });
    const media = HTMLMediaElement.prototype;
    Object.defineProperty(media, "paused", { get() { return !active.has(this); } });
    media.play = function () {
      calls.push("play " + this.src.split("/").pop());
      active.add(this);
      return Promise.resolve();
    };
    media.pause = function () {
      if (active.delete(this)) calls.push("stop");
    };
  });
  const calls = () => page.evaluate(() => (window as Window & { calls?: string[] }).calls);
  const jump = (n: number) => page.evaluate((s) => scrollTo({ top: innerHeight * s, behavior: "instant" }), n);
  const hear = page.locator(".hear"), title = page.locator(".disc");
  await page.goto("/creative/voicenotes/en");
  await jump(7.9);
  await page.locator('[data-tint="3"]').click();
  await jump(0);
  await expect(hear).toBeVisible();
  expect(await calls()).toEqual([]);
  await hear.click();
  await expect(hear).toHaveAttribute("data-s", "on");
  // A locator retry during the hover transition can scroll the pinned story to its next scene.
  // Press the visible control again without moving the viewport.
  await expect(hear).toBeInViewport();
  const { x, y, width, height } = (await hear.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(hear).toHaveAttribute("data-s", "play");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await calls()).toEqual(["play speech-en.mp4", "stop"]);
  await jump(9.1);
  await expect(title).toBeVisible();
  expect(await calls()).toEqual(["play speech-en.mp4", "stop"]);
  await title.click();
  await page.locator(".nav [data-contact]").click();
  await expect(page.locator("dialog.ct")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.ct")).toBeHidden();
  await jump(0);
  await expect(hear).toBeVisible();
  expect(await calls()).toEqual(["play speech-en.mp4", "stop", "play name.mp4", "stop"]);
});

test("Business opens Creative, and its project pages are reachable", async ({ page }) => {
  await page.goto("/");
  const logo = page.locator("nav").getByRole("link").first();
  for (let i = 0; i < 3; i++) await logo.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link")).toHaveCount(2);
  await expect(dialog.getByRole("link", { name: /^Old/ })).toHaveAttribute("href", "/old/");
  await dialog.getByRole("link", { name: /^Creative/ }).click();
  await expect(page).toHaveURL(/\/creative\/en$/);
  for (const [i, slug] of ["voicenotes", "lumingo"].entries()) {
    await expect(page.locator(".pin .cap a.btn").nth(i)).toHaveAttribute("href", `${slug}/en`);
  }
});

test("Creative applies motion preferences without reloading", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 7.42, behavior: "instant" }));
  const phone = page.locator(".ph");
  await expect(phone).toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(phone).not.toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(phone).toHaveClass(/turned/);
});

test("Creative contacts reset the copy confirmation when reopened", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } }));
  await page.goto("/creative/");
  const open = page.locator(".nav .btn"), dialog = page.locator("dialog.ct");
  await open.click();
  await dialog.locator(".cp").first().press("Enter");
  await expect(dialog.locator(".copied .ok.success")).toHaveText("Copied");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await open.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".copied,.done")).toHaveCount(0);
});

test("Creative mobile contacts: the phone number copies, the rest of its stripe calls", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { document.documentElement.dataset.copied = text; } } });
    addEventListener("click", (e) => { const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="tel:"]'); if (link) { e.preventDefault(); document.documentElement.dataset.called = link.href; } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");
  await page.evaluate(() => document.querySelector<HTMLElement>(".nav [data-contact], [data-contact]")!.click());
  const root = page.locator("html"), stripe = page.locator("dialog.ct li").nth(2);
  await stripe.getByText("+998 90 694 67 69").click();
  await expect(root).toHaveAttribute("data-copied", "+998906946769");
  await expect(root).not.toHaveAttribute("data-called");
  await stripe.locator(".wd").click();
  await expect(root).toHaveAttribute("data-called", "tel:+998906946769");
});
