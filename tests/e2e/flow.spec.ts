import { expect, test, type Page } from "./fixtures";

const open = async (page: Page, path: string) => {
  await page.clock.install();
  await page.goto(path);
  await expect(page.locator(".nav[data-menu]")).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.mouse.move(400, 300);
  await page.evaluate(() => scrollTo({ top: innerHeight * 3, behavior: "instant" }));
  await page.clock.runFor(1000);
};
const push = (page: Page, how: WheelEventInit = {}) => page.evaluate((how) => document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true, ...how })), how);

test("Zoom, a sideways turn, an open dialog and reduced motion stay with the browser", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  expect(await push(page, { ctrlKey: true })).toBe(true);
  expect(await push(page, { deltaX: 200 })).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => push(page)).toBe(true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => push(page)).toBe(false);
  await page.evaluate(() => document.querySelector<HTMLDialogElement>("dialog.ct")!.showModal());
  expect(await push(page)).toBe(true);
});
