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

for (const path of ["", "voicenotes"]) {
  test(`Creative keyboard route in both directions before and after Back on /${path}`, async ({ page }) => {
    const stops = path
      ? [".story .hear", ".story .gh", ".pl.a", ".pl.b", ...Array.from({ length: 9 }, (_, i) => `.sws button:nth-child(${i + 1})`), ".disc"]
      : Array.from({ length: 5 }, (_, i) => [`footer li:nth-child(${i + 1}) .main`, `footer li:nth-child(${i + 1}) .cp`]).flat();
    await page.goto(`/creative/${path}`);
    for (const back of [false, true]) {
      if (back) { await page.goto("/creative/lumingo"); await page.goBack(); }
      await expect(page.locator(path ? ".story" : "footer")).toHaveAttribute("data-ready", "");
      await page.locator(path ? ".nav .theme" : ".bio .q").last().focus();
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
}

test("Creative menu commits About once across resize and withdraws it on explicit Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");
  const burger = page.locator(".nav .burger"), about = page.locator(".m-about a");
  await page.locator('.nav a[href="#about"]').evaluate((el) => {
    let calls = 0;
    el.addEventListener("click", () => { document.documentElement.dataset.calls = String(++calls); });
  });
  await burger.click();
  await about.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
  await expect(page.locator("html")).not.toHaveAttribute("data-calls");
  await burger.click();
  await about.click();
  await page.waitForTimeout(70);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator("html")).toHaveAttribute("data-calls", "1");
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  await expect(page.locator(".nav .aka")).toBeFocused();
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
