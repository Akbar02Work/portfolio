import { expect, test, type Page } from "./fixtures";

/** The scrollbar of both versions: public/door/rail.js. */
const PAGES = [["/", "hair", "<Contact/>"], ["/creative/en", "string", /\S/]] as const;

const rail = (page: Page) => page.locator(".rail");
const top = (page: Page) => page.evaluate(() => Math.round(scrollY));
const end = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const open = async (page: Page, path: string) => {
  await page.goto(path);
  await rail(page).waitFor({ state: "attached" });
  await page.mouse.move(400, 300);
};
/** The mouse goes to the right edge of the window. */
const reach = async (page: Page, y = 400) => { const w = page.viewportSize()!.width; await page.mouse.move(w - 12, y); await page.mouse.move(w - 6, y); };
const grip = async (page: Page) => { const r = (await page.locator(".rail-hit").boundingBox())!; return { x: r.x + r.width - 6, y: r.y + r.height / 2 }; };

for (const [path, kind, last] of PAGES) {
  test(`the bar takes no room, names the chapter and follows the hand: ${path}`, async ({ page }) => {
    await open(page, path);
    expect(await page.evaluate(() => [document.documentElement.dataset.rail, getComputedStyle(document.documentElement).scrollbarWidth, innerWidth - document.documentElement.clientWidth, document.documentElement.scrollWidth - innerWidth])).toEqual([kind, "none", 0, 0]);
    await expect(rail(page)).not.toHaveClass(/\bon\b/); // quiet until someone scrolls
    await page.mouse.wheel(0, 300);
    await expect(rail(page)).toHaveClass(/\bon\b/);

    await reach(page);
    await expect(rail(page)).toHaveClass(/near/);
    const from = await grip(page), before = await top(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 30, from.y + 150, { steps: 6 });
    await expect.poll(() => top(page)).toBeGreaterThan(before + 200);
    await page.mouse.move(from.x, 2000, { steps: 4 });
    await expect.poll(async () => await end(page) - await top(page)).toBeLessThan(2);
    await expect(page.locator(".rail-name > b:not(.rail-gone), [data-rail=hair] .rail-name")).toHaveText(last);
    await page.mouse.up();
    await page.mouse.move(400, 300);
    await expect(rail(page)).not.toHaveClass(/near|grab|open/);
  });
}

test("a press on the edge leads there", async ({ page }) => {
  await open(page, "/");
  await reach(page, 700);
  await page.mouse.click(page.viewportSize()!.width - 3, 700);
  await expect.poll(async () => await top(page) / await end(page)).toBeGreaterThan(0.85);
});

test("an open dialog hides the bar and the page does not jump", async ({ page }) => {
  await open(page, "/");
  await page.mouse.wheel(0, 200);
  await expect(rail(page)).toHaveClass(/\bon\b/);
  const width = await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().width);
  await page.getByRole("button", { name: "Contact" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(rail(page)).toBeHidden();
  expect(await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().width)).toBe(width);
});

test("without the script the bar of the browser stays", async ({ page }) => {
  await page.route("**/door/door.js", (route) => route.abort()); // the release keeps the rail in it
  for (const path of ["/", "/creative/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe("thin");
    await expect(rail(page)).toHaveCount(0);
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  /** A finger, moved by hand: [x, y, how long it stays there]. */
  const finger = async (page: Page, points: [number, number, number][]) => {
    const cdp = await page.context().newCDPSession(page);
    for (const [i, [x, y, wait]] of points.entries()) {
      await cdp.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: [{ x, y }] });
      await page.waitForTimeout(wait);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const swipe = (page: Page) => {
    const x = 200;
    return finger(page, [[x, 600, 16], ...Array.from({ length: 10 }, (_, i): [number, number, number] => [x, 580 - i * 30, 16])]);
  };

  test("a finger scrolls the page also over the line, holding the line grabs it", async ({ page }) => {
    await page.goto("/creative/");
    await swipe(page);
    await expect(rail(page)).toHaveClass(/\bon\b/);
    await expect(rail(page)).toHaveClass(/touch/);
    const before = await top(page);
    expect(before).toBeGreaterThan(100);
    // the header and its menu button stay free
    expect((await rail(page).boundingBox())!.y).toBeGreaterThanOrEqual(62);

    const at = await grip(page);
    await finger(page, [[at.x, at.y, 16], [at.x, at.y - 20, 16], [at.x, at.y - 50, 16], [at.x, at.y - 90, 60]]);
    expect(await rail(page).getAttribute("class")).not.toContain("grab");
    expect(await top(page)).toBeGreaterThan(before); // up with the finger, down the page: an ordinary swipe

    await swipe(page);
    // Pull sideways immediately, then drag down without waiting for a long press.
    const string = await grip(page), cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [string] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: string.x - 60, y: string.y }] });
    await expect.poll(() => page.locator(".rail-line path").evaluate((line) => line.getBoundingClientRect().width)).toBeGreaterThan(20);
    const pulled = await top(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: string.x - 60, y: string.y + 120 }] });
    await expect.poll(() => top(page)).toBeGreaterThan(pulled + 200);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(rail(page)).not.toHaveClass(/grab|open/);

    await swipe(page);
    const hold = await grip(page), start = await top(page);
    await finger(page, [[hold.x, hold.y, 400], [hold.x, hold.y + 60, 60], [hold.x, hold.y + 160, 120]]);
    expect(await top(page)).toBeGreaterThan(start + 400);
    await expect(rail(page)).not.toHaveClass(/grab|open/);
  });

  test("a tap on the line goes through to the link under it", async ({ page }) => {
    await page.goto("/creative/");
    await swipe(page);
    await page.evaluate(() => {
      const r = document.querySelector(".rail-hit")!.getBoundingClientRect(), b = document.createElement("button");
      b.id = "under"; b.style.cssText = `position:fixed;z-index:1;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; b.onclick = () => { b.dataset.hit = "yes"; }; document.body.append(b);
    });
    const at = await grip(page);
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator("#under")).toHaveAttribute("data-hit", "yes");
  });
});
