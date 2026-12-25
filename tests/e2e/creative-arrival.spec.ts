import { expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU" });

test("a machine that was too slow for the town gets its pictures for the rest of the visit", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("town-pictures", "1"));
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town")).toHaveClass(/plain/);
  await expect(page.locator(".town .still")).toBeVisible();
  await expect(page.locator(".town canvas")).toBeHidden();
  await page.locator(".town").evaluate((el) => scrollTo({ top: (6.7 / 9.2) * ((el as HTMLElement).offsetHeight - innerHeight), behavior: "instant" }));
  await expect(page.locator(".town .still")).toHaveAttribute("data-scene", "luz");
  await expect(page.locator(".tray .chip").first()).toBeEnabled();
});

/** A tab in the background: it says so and decodes no pictures until it is opened. */
async function background(page: Page) {
  await page.addInitScript(() => {
    let hidden = true;
    const waiting: (() => void)[] = [], decode = HTMLImageElement.prototype.decode;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    Object.defineProperty(document, "visibilityState", { get: () => (hidden ? "hidden" : "visible") });
    HTMLImageElement.prototype.decode = async function () { if (hidden) await new Promise<void>((resolve) => { waiting.push(resolve); }); return decode.call(this); };
    Object.assign(window, { look: (decodes: boolean) => { hidden = false; document.dispatchEvent(new Event("visibilitychange")); if (decodes) for (const go of waiting.splice(0)) go(); } });
  });
  await page.clock.install();
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town[data-ready]")).toBeAttached();
  await page.clock.fastForward(20_000);
  await expect(page.locator(".town")).not.toHaveClass(/ready|plain/);
  return (decodes: boolean) => page.evaluate((d) => (window as unknown as { look: (d: boolean) => void }).look(d), decodes);
}

test("a town opened in a background tab comes alive when the tab is looked at", async ({ page }) => {
  const look = await background(page);
  await look(true);
  await expect(page.locator(".town")).toHaveClass(/ready/);
  await page.clock.fastForward(9_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
});

test("a town that does not come gives way to pictures eight seconds after the tab is looked at", async ({ page }) => {
  const look = await background(page);
  await look(false);
  await page.clock.fastForward(7_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
  await page.clock.fastForward(1_500);
  await expect(page.locator(".town")).toHaveClass(/plain/);
});
