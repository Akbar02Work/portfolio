import { expect, test, type Page } from "./fixtures";

/** The scrollbar of both versions: public/door/rail.js. */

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

for (const path of ["/", "/creative/"]) {
  test(`the thumb follows the hand and the page: ${path}`, async ({ page }) => {
    await open(page, path);
    await reach(page);
    await expect(rail(page)).toHaveClass(/near/);
    const from = await grip(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 30, from.y + 150, { steps: 6 });
    expect(await top(page)).toBeGreaterThan(200);
    await expect(rail(page)).toHaveClass(/grab/);
    await page.mouse.move(from.x, 2000, { steps: 4 });
    await expect.poll(async () => await end(page) - await top(page)).toBeLessThan(2);
    await page.mouse.up();
    await page.mouse.move(400, 300);
    await expect(rail(page)).not.toHaveClass(/near|grab|open/);
  });
}

test("without the script the bar of the browser stays", async ({ page }) => {
  await page.route("**/door/door.js", (route) => route.abort()); // the release keeps the rail in it
  for (const path of ["/", "/creative/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe("thin");
    await expect(rail(page)).toHaveCount(0);
  }
});
