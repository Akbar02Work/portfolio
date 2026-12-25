import { expect, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ru-RU", colorScheme: "light" });

test("Lumingo shows the selected screen after a cold jump and restores it on Back", async ({ page }) => {
  await page.goto("/creative/lumingo/en");
  const show = page.locator(".show.live");
  await expect(show).toHaveAttribute("data-scene", "0");
  await show.evaluate((el) => {
    const { scene } = el as HTMLElement & { scene: { to: (n: number) => number } };
    scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * scene.to(5), behavior: "instant" });
  });
  const image = show.locator(".fr > img.on");
  const ready = async () => {
    await expect(show).toHaveAttribute("data-scene", "5");
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(image).toHaveAttribute("src", /lumingo-5-m-en\.webp$/);
  };
  await ready();
  await page.goto("/creative/en");
  await page.goBack();
  await ready();
});
