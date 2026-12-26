import { expect, test, type Page } from "./fixtures";

const rail = (page: Page) => page.locator(".rail");
const name = (page: Page) => page.locator(".rail-name > b:not(.rail-gone), [data-rail=hair] .rail-name");
const top = (page: Page) => page.evaluate(() => Math.round(scrollY));
const end = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const jump = (page: Page, share: number) => page.evaluate((k) => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * k, behavior: "instant" }), share);
const open = async (page: Page, path: string) => {
  await page.goto(path);
  await rail(page).waitFor({ state: "attached" });
  await page.mouse.move(400, 300);
};
const reach = async (page: Page, y = 400) => { const w = page.viewportSize()!.width; await page.mouse.move(w - 12, y); await page.mouse.move(w - 6, y); };
const grip = async (page: Page) => { const r = (await page.locator(".rail-hit").boundingBox())!; return { x: r.x + r.width - 6, y: r.y + r.height / 2 }; };

test("the thumb follows the hand and scrolls the page", async ({ page }) => {
  await open(page, "/creative/");
  await reach(page);
  await expect(rail(page)).toHaveClass(/near/);
  const from = await grip(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 30, from.y + 150, { steps: 6 });
  await expect.poll(async () => Math.abs((await grip(page)).y - from.y - 150)).toBeLessThan(3);
  expect(await top(page)).toBeGreaterThan(200);
  await expect(rail(page)).toHaveClass(/grab/);
  await page.mouse.move(from.x, 2000, { steps: 4 });
  await expect.poll(async () => await end(page) - await top(page)).toBeLessThan(2);
  await page.mouse.up();
  await page.mouse.move(400, 300);
  await expect(rail(page)).not.toHaveClass(/near|grab|open/);
});

test("the bar tells the chapters of Business in both languages", async ({ page }) => {
  for (const [path, first, last] of [["/", "<Home/>", "<Contact/>"], ["/ru", "<Главная/>", "<Контакты/>"], ["/ru/projects/voicenotes", "<AI Voice Notes/>", "<Контакты/>"]] as const) {
    await page.addInitScript((l) => localStorage.setItem("locale", l), path.startsWith("/ru") ? "ru" : "en");
    await open(page, path);
    await reach(page);
    await expect(name(page)).toHaveText(first);
    await page.mouse.wheel(0, 1);
    await expect.poll(async () => { await jump(page, 1); return name(page).textContent(); }).toBe(last);
  }
});

test("a press on the edge leads there", async ({ page }) => {
  await open(page, "/");
  await reach(page, 700);
  await page.mouse.click(page.viewportSize()!.width - 3, 700);
  await expect.poll(async () => await top(page) / await end(page)).toBeGreaterThan(0.85);
});
