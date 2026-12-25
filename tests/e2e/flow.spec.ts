import { expect, test, type Page } from "@playwright/test";

/* The momentum of the wheel in Creative (public/creative/js/flow.js). */
const place = async (page: Page, screens: number) => { await page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens); await page.waitForTimeout(400); };
const open = async (page: Page, path: string, screens = 3) => {
  await page.goto(path); await page.waitForLoadState("networkidle"); await place(page, screens); await page.mouse.move(400, 300);
};
/** Turns the wheel: `flicks` of three clicks each. The events come from the page itself, so their rhythm does not depend on a busy machine. Returns the way gone once the page stands still. */
const turn = (page: Page, flicks: number, way = 1) => page.evaluate(([flicks, way]) => new Promise<number>((done) => {
  const from = scrollY, clicks = Array.from({ length: flicks * 3 }, (_, i) => Math.floor(i / 3) * 420 + (i % 3) * 50), t0 = performance.now(); let i = 0;
  const go = () => { while (i < clicks.length && performance.now() - t0 >= clicks[i]!) { i++; document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 100 * way!, bubbles: true, cancelable: true })); } if (i < clicks.length) setTimeout(go, 4); else setTimeout(() => done(scrollY - from), 3500); };
  go();
}), [flicks, way]);
/** One push. True when the page left it to the browser. */
const push = (page: Page, how: WheelEventInit = {}) => page.evaluate((how) => document.body.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true, ...how })), how);
const click = async (page: Page, screens: number) => {
  await place(page, screens); const from = await page.evaluate(() => scrollY);
  await push(page); await page.waitForTimeout(1200); return await page.evaluate(() => scrollY) - from;
};

for (const path of ["/creative/", "/creative/voicenotes", "/creative/lumingo", "/creative/lumingo/en"]) test(`The wheel has momentum on ${path}`, async ({ page }) => {
  await open(page, path, 1);
  expect(await push(page)).toBe(false);
  await page.waitForTimeout(1200); expect(await page.evaluate(() => scrollY - innerHeight)).toBeGreaterThan(40);
});

test("One flick ends with the hand, three in a row run on", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  const one = await turn(page, 1); expect(one).toBeGreaterThan(80); expect(one).toBeLessThan(420);
  await place(page, 3); const three = await turn(page, 3);
  expect(three).toBeGreaterThan(one * 3.5); expect(three).toBeLessThan(1500);
  expect(await turn(page, 1, -1)).toBeLessThan(-80);
});

test("The page brakes in a change and hurries where the picture rests", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  const flood = await click(page, 7.3), still = await click(page, 7.85);
  expect(flood).toBeLessThan(80); expect(still).toBeGreaterThan(115);
});

test("A press and a key stop the run", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  for (const stop of [() => page.mouse.click(400, 300), () => page.keyboard.press("a")]) {
    await push(page, { deltaY: 900 }); await page.waitForTimeout(80); await stop();
    const held = await page.evaluate(() => scrollY); await page.waitForTimeout(400); expect(await page.evaluate(() => scrollY)).toBe(held);
  }
});

test("Zoom, a sideways turn, an open dialog and reduced motion stay with the browser", async ({ page }) => {
  await open(page, "/creative/voicenotes");
  expect(await push(page, { ctrlKey: true })).toBe(true); expect(await push(page, { deltaX: 200 })).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" }); await expect.poll(() => push(page)).toBe(true);
  await page.emulateMedia({ reducedMotion: "no-preference" }); await expect.poll(() => push(page)).toBe(false);
  await page.evaluate(() => document.querySelector<HTMLDialogElement>("dialog.ct")!.showModal()); expect(await push(page)).toBe(true);
});
