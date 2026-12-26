import { expect, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ru-RU", colorScheme: "dark" });

test("Creative loads the screenshots of a project on approach, in the theme and language of the page", async ({ page }) => {
  const screens = new Set<string>();
  page.on("request", (req) => { const path = new URL(req.url()).pathname; if (/\/voicenotes\/.*screen-/.test(path)) screens.add(path); });
  await page.goto("/creative/");
  await expect(page.locator(".vn")).toHaveAttribute("data-ready", "");
  expect([...screens]).toEqual([]);
  await page.locator(".vn").evaluate((el: HTMLElement) => scrollTo({ top: el.offsetTop + innerHeight, behavior: "instant" }));
  await expect.poll(() => page.locator(".fan img[data-screen]").evaluateAll((images) => images.length > 0 && images.every((el) => (el as HTMLImageElement).naturalWidth > 0))).toBe(true);
  expect([...screens].filter((path) => !path.includes("/ru/") || !path.endsWith("-dark.avif"))).toEqual([]);
});
