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
/** Turns the wheel: `flicks` of three clicks each. Returns the way gone once the page stands still. */
const turn = async (page: Page, flicks: number, way = 1) => {
  const from = await top(page);
  for (let i = 0; i < flicks * 3; i++) { await push(page, { deltaY: 100 * way }); await page.clock.runFor(i % 3 === 2 ? 320 : 50); }
  await page.clock.runFor(3500);
  return await top(page) - from;
};
const click = async (page: Page, screens: number) => {
  const from = await place(page, screens);
  await push(page);
  await page.clock.runFor(1200);
  return await top(page) - from;
};

for (const path of ["/creative/", "/creative/voicenotes", "/creative/lumingo", "/creative/lumingo/en"]) test(`The wheel has momentum on ${path}`, async ({ page }) => {
  const from = await open(page, path, 1);
  expect(await push(page)).toBe(false);
  await page.clock.runFor(1200);
  expect(await top(page) - from).toBeGreaterThan(40);
});

test("One flick ends with the hand, three in a row run on", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  const one = await turn(page, 1);
  expect(one).toBeGreaterThan(80);
  expect(one).toBeLessThan(420);
  await place(page, 3);
  const three = await turn(page, 3);
  expect(three).toBeGreaterThan(one * 3.5);
  expect(three).toBeLessThan(1500);
  expect(await turn(page, 1, -1)).toBeLessThan(-80);
});

test("A gentle trackpad does not jump, also with the fractional steps of a zoomed page", async ({ page }) => {
  const from = await open(page, "/creative/voicenotes");
  for (const deltaY of [0.5, 1.5, 0.5, 1.5, 0.5, 1.5]) { await push(page, { deltaY }); await page.clock.runFor(16); }
  await page.clock.runFor(1000);
  expect(await top(page) - from).toBeLessThan(12);
});

test("The page brakes in a change and hurries where the picture rests", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  const flood = await click(page, 7.3), still = await click(page, 7.85);
  expect(flood).toBeLessThan(80);
  expect(still).toBeGreaterThan(115);
});

test("A press and a key stop the run", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  for (const stop of [() => page.mouse.click(400, 300), () => page.keyboard.press("a")]) {
    await push(page, { deltaY: 900 });
    await page.clock.runFor(80);
    await stop();
    const held = await top(page);
    await page.clock.runFor(400);
    expect(await top(page)).toBe(held);
  }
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
