import { expect, test } from "./fixtures";

test.use({ locale: "ru-RU" });

test("the English pages are written in English before any script", async ({ request }) => {
  for (const path of ["/creative/en", "/creative/voicenotes/en", "/creative/lumingo/en"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain('<html lang="en"');
    expect(html, path).not.toMatch(/<body[^>]*\slang=/);
    const title = /<title>([^<]+)<\/title>/.exec(html)![1], heading = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1];
    expect(title + heading, path).not.toMatch(/[а-яё]/i);
  }
});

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
