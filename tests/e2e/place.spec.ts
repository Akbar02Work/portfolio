import { expect, resizeAndSettle, test, type Page } from "./fixtures";

/** Puts `share` of the way through an element on the screen: a pinned scene by its moment, anything else by its height. */
const go = async (page: Page, selector: string, share: number) => {
  await page.locator(selector).first().waitFor({ state: "attached" });
  await page.evaluate(([s, k]) => new Promise<void>((resolve) => {
    addEventListener("scroll", () => resolve(), { once: true });
    const r = document.querySelector(s as string)!.getBoundingClientRect(), pinned = r.height > innerHeight * 1.8;
    scrollTo({ top: scrollY + r.top + (pinned ? r.height - innerHeight : r.height) * (k as number), behavior: "instant" });
  }), [selector, share] as const);
};
const through = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return -r.top / (r.height - innerHeight); });
const top = (page: Page) => page.evaluate(() => Math.round(scrollY));
const click = (page: Page, selector: string) => page.locator(selector).first().evaluate((el: HTMLElement) => el.click());

for (const capture of [true, false]) {
  test(`new input wins ${capture ? "before" : "during"} a resize restore`, async ({ page }) => {
    await page.goto("/creative/voicenotes");
    await go(page, ".story", 0.6);
    // Exercise both orders deterministically. The first listener runs before
    // place.js sees the resize, the second after it schedules its callbacks.
    await page.evaluate((capture) => {
      addEventListener("resize", () => {
        dispatchEvent(new WheelEvent("wheel", { deltaY: -300 }));
        scrollTo({ top: 0, behavior: "instant" });
      }, { capture, once: true });
    }, capture);
    await resizeAndSettle(page, 390, 844);
    // Cross the last timer and frame to catch a stale callback after cancellation.
    await page.evaluate(() => new Promise((resolve) => setTimeout(() => requestAnimationFrame(resolve), 400)));
    expect(await top(page)).toBe(0);
  });
}

test("Business: Back, Forward and the link to the projects return to the place that was left", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await go(page, "#projects", 0.45);
  const home = await top(page), project = 'a[href$="/projects/voicenotes"]';
  // The Projects link reads the saved position, which is written after scroll settles.
  await expect.poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem("place:business") ?? "null")?.y)).toBe(home);
  await click(page, project); await page.waitForURL(/voicenotes/);
  await expect.poll(() => top(page)).toBe(0);
  await expect(page.locator("[data-project-detail]")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve) => {
    addEventListener("scroll", () => resolve(), { once: true });
    scrollTo({ top: 1500, behavior: "instant" });
  }));
  await page.goBack(); await expect.poll(() => top(page)).toBe(home);
  await page.goForward(); await expect.poll(() => top(page)).toBe(1500);
  await click(page, "[data-project-detail] a[href='/']"); await expect(page.locator("#projects")).toBeAttached();
  await expect.poll(() => top(page)).toBe(home);
});

test("Creative: the link to the projects returns to the scene of the project", async ({ page }) => {
  await page.goto("/creative/");
  await go(page, ".pin.lu", 0.7);
  const left = await top(page);
  await click(page, '.pin.lu a[href="lumingo"]'); await page.waitForURL(/lumingo/);
  await click(page, '.nav a[href="./#work"]'); await page.waitForURL(/\/creative\/$/);
  await expect.poll(() => top(page)).toBe(left);
  // opened by its own address: to the start of its scene
  await page.goto("/creative/lumingo"); await page.evaluate(() => sessionStorage.clear());
  await click(page, '.nav a[href="./#work"]'); await page.waitForURL(/\/creative\/$/);
  await expect.poll(() => through(page, ".pin.lu").then(Math.abs)).toBeLessThan(0.01);
});

test("another language keeps the scene, the colour and the minutes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes");
  await go(page, ".story", 0.6);
  await click(page, '[data-tint="5"]');
  await click(page, ".nav .lng"); await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator('[data-tint="5"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveCSS("--c", "rgb(43, 105, 172)");
  await expect.poll(async () => Math.abs(await through(page, ".story") - 0.6)).toBeLessThan(0.01);
  await page.goto("/creative/lumingo");
  await page.locator("#m").evaluate((el: HTMLInputElement) => { el.value = "60"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await click(page, ".nav .lng"); await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#m")).toHaveValue("60");
});
