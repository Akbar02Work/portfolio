import { expect, test, type Page } from "./fixtures";

const go = async (page: Page, selector: string, share: number) => {
  await page.locator(selector).first().waitFor({ state: "attached" });
  await page.evaluate(([s, k]) => {
    const r = document.querySelector(s as string)!.getBoundingClientRect(), pinned = r.height > innerHeight * 1.8;
    scrollTo({ top: scrollY + r.top + (pinned ? r.height - innerHeight : r.height) * (k as number), behavior: "instant" });
  }, [selector, share] as const);
  await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 350)); }));
};
const through = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return -r.top / (r.height - innerHeight); });
const top = (page: Page) => page.evaluate(() => Math.round(scrollY));
const click = (page: Page, selector: string) => page.locator(selector).first().evaluate((el: HTMLElement) => el.click());

test("Business: Back, Forward and the link to the projects return to the place that was left", async ({ page }) => {
  await page.goto("/");
  await go(page, "#projects", 0.45);
  const home = await top(page), project = 'a[href$="/projects/voicenotes"]';
  await click(page, project); await page.waitForURL(/voicenotes/);
  await expect.poll(() => top(page)).toBe(0);
  await page.locator("[data-project-detail]").waitFor({ state: "visible" });
  await page.waitForTimeout(800);
  await page.evaluate(() => scrollTo({ top: 1500, behavior: "instant" }));
  await page.waitForTimeout(200);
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
  await page.goto("/creative/lumingo"); await page.evaluate(() => sessionStorage.clear());
  await click(page, '.nav a[href="./#work"]'); await page.waitForURL(/\/creative\/$/);
  await expect.poll(() => through(page, ".pin.lu").then(Math.abs)).toBeLessThan(0.01);
});

test("the switch between the versions opens the first page at its start", async ({ page }) => {
  await page.goto("/");
  await go(page, "#projects", 0.4);
  await click(page, '[data-version-switch] a[href$="creative/en"]'); await page.waitForURL(/\/creative\/en$/);
  await expect.poll(() => top(page)).toBe(0);
  await go(page, ".pin.vn", 0.6);
  const creative = await top(page);
  await click(page, ".nav .vs a"); await page.waitForURL((url) => !url.pathname.includes("creative"));
  await expect.poll(() => top(page)).toBe(0);
  await page.goBack(); await expect.poll(() => top(page)).toBe(creative);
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
