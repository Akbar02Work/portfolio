import { expect, test, type Page } from "./fixtures";

async function visibleFocus(page: Page, selector: string) {
  const active = page.locator(selector);
  await expect(active).toBeFocused();
  await expect.poll(() => active.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    let opacity = 1;
    for (let node: Element | null = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    return opacity > 0.9 && x >= 0 && x < innerWidth && y >= 0 && y < innerHeight && el.contains(document.elementFromPoint(x, y));
  }), { message: selector }).toBe(true);
}

test("Creative keyboard route in both directions before and after Back on /voicenotes", async ({ page }) => {
  const stops = [".story .transcript summary", ".story .hear", ".story .gh", ".pl.a", ".pl.b", ...Array.from({ length: 9 }, (_, i) => `.sws button:nth-child(${i + 1})`), ".disc"];
  await page.goto("/creative/voicenotes");
  for (const back of [false, true]) {
    if (back) { await page.goto("/creative/lumingo"); await page.goBack(); }
    await expect(page.locator(".story")).toHaveAttribute("data-ready", "");
    await page.locator(".nav .theme").last().focus();
    for (const stop of stops) {
      await page.keyboard.press("Tab");
      await visibleFocus(page, stop);
    }
    await page.keyboard.press("Tab");
    await expect(page.locator(stops.at(-1)!)).not.toBeFocused();
    for (const stop of stops.toReversed()) {
      await page.keyboard.press("Shift+Tab");
      await visibleFocus(page, stop);
    }
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(stops[0])).not.toBeFocused();
  }
});

test("Creative contacts return focus after Enter, Space and a menu handoff", async ({ page }) => {
  await page.goto("/creative/");
  const dialog = page.locator("dialog.ct"), trigger = page.locator(".nav [data-contact]");
  for (const key of ["Enter", "Space"]) {
    await trigger.press(key);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.addEventListener("overlaychange", () => {
      const root = document.documentElement;
      root.dataset.events = (root.dataset.events ?? "") + Number(root.hasAttribute("data-overlay"));
    });
  });
  const burger = page.locator(".nav .burger");
  await burger.click();
  await page.locator(".m-contact button").click();
  await expect(page.locator("dialog.menu")).toBeHidden();
  await expect(dialog.locator(".x")).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("data-events", "1");
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("data-events", "10");
});

test("Creative transcript matches the spoken example, even without scripts", async ({ page, browser }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "en"));
  const path = "/creative/voicenotes/en";
  await page.goto(path);
  const sample = await page.evaluate(async () => {
    const { STORY } = await import(new URL("app.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
    const kept = (STORY.words as string[][]).filter((w) => w[2] === "k").map((w) => w[3] ?? w[0]);
    return [STORY.raw, kept.join(" ")];
  });
  const check = async (target: Page) => {
    await target.locator(".transcript summary").click();
    await expect(target.locator(".transcript p:visible")).toHaveText(sample);
    await expect(target.locator(".transcript div:visible")).toHaveAttribute("lang", "en");
    await expect(target.locator(".say.main, .dk").first()).toHaveAttribute("aria-hidden", "true");
  };
  await check(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(".transcript")).not.toHaveAttribute("open");
  await expect(page.locator(".nav .lng")).toHaveAccessibleName(/RU EN/);
  const fallback = await browser.newPage({ javaScriptEnabled: false });
  try {
    await fallback.goto(new URL(path, page.url()).href);
    await check(fallback);
  } finally { await fallback.close(); }
});
