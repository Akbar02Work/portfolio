import { expect, test, type Page } from "./fixtures";

/* The momentum of the wheel in Creative (public/creative/js/flow.js). The clock of the page stands still between the steps, so a slow renderer changes nothing. */
const top = (page: Page) => page.evaluate(() => scrollY);
const place = async (page: Page, screens: number) => {
  await page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await page.clock.runFor(1000);
  return top(page);
};
const open = async (page: Page, path: string, screens = 3) => {
  await page.clock.install();
  await page.goto(path);
  await expect(page.locator(".nav[data-menu]")).toBeVisible(); // the modules have run
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.mouse.move(400, 300);
  return place(page, screens);
};
/** One event of the wheel. True when the page left it to the browser. */
const push = (page: Page, how: WheelEventInit = {}) => page.evaluate((how) => document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true, ...how })), how);

test("The wheel moves the page, a gentle trackpad moves it gently, and a press or a key stops it", async ({ page }) => {
  let from = await open(page, "/creative/voicenotes", 1);
  expect(await push(page)).toBe(false);
  await page.clock.runFor(1200);
  expect(await top(page) - from).toBeGreaterThan(40);

  from = await place(page, 3);
  for (const deltaY of [0.5, 1.5, 0.5, 1.5, 0.5, 1.5]) { await push(page, { deltaY }); await page.clock.runFor(16); }
  await page.clock.runFor(1000);
  expect(await top(page) - from).toBeLessThan(12);

  for (const stop of [() => page.mouse.click(400, 300), () => page.keyboard.press("a")]) {
    await push(page, { deltaY: 900 });
    await page.clock.runFor(80);
    await stop();
    const held = await top(page);
    await page.clock.runFor(400);
    expect(await top(page)).toBe(held);
  }
});

test("An even trackpad stream is not taken for wheel clicks, a slow click still gets its distance", async ({ page }) => {
  const from = await open(page, "/creative/voicenotes", 1);
  for (let i = 0; i < 5; i++) { await push(page, { deltaY: 4.25 }); await page.clock.runFor(16); }
  await page.clock.runFor(1000);
  const moved = await top(page) - from;
  expect(moved).toBeGreaterThan(5);
  expect(moved).toBeLessThan(30);
  await push(page, { deltaY: 4.25 });
  await page.clock.runFor(1000);
  expect(await top(page) - from - moved).toBeGreaterThan(25);
});

test("A second trackpad flick runs on even when the first has already settled", async ({ page }) => {
  await open(page, "/creative/voicenotes", 1);
  const tail = async () => {
    for (let i = 0; i < 12; i++) { await push(page, { deltaY: 16 }); await page.clock.runFor(16); }
    await page.clock.runFor(200);
    const here = await top(page);
    await page.clock.runFor(160);
    return await top(page) - here;
  };
  expect(await tail()).toBe(0);
  expect(await tail()).toBeGreaterThan(4);
});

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
