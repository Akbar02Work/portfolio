import { expect, test } from "./fixtures";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "ru-RU", colorScheme: "light" });

test("Creative loads the current fan theme on approach and reuses the portrait in the menu", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (req) => files.push(new URL(req.url()).pathname));
  const screens = () => files.filter((p) => p.includes("/voicenotes/") && p.includes("screen-"));
  await page.goto("/creative/");
  await expect(page.locator(".vn")).toHaveAttribute("data-ready", "");
  await page.locator(".nav .burger").click();
  await expect(page.locator(".m-about img")).toHaveJSProperty("complete", true);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.menu")).toBeHidden();
  expect(files.filter((p) => p.includes("/portrait"))).toHaveLength(1);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(screens()).toEqual([]);
  await page.locator(".vn").evaluate((el) => scrollTo({ top: el.offsetTop + innerHeight, behavior: "instant" }));
  const fan = page.locator(".fan img[data-screen]");
  await expect.poll(() => fan.evaluateAll((images) => images.length > 0 && images.every((el) =>
    el instanceof HTMLImageElement && el.naturalWidth > 0 && el.currentSrc.endsWith("-dark.webp")
  ))).toBe(true);
  expect(new Set(screens()).size).toBe(4);
  expect(screens().every((url) => url.includes("/ru/") && url.endsWith("-dark.webp"))).toBe(true);
});

test("Lumingo prioritises the selected screen after a cold jump and restores it on Back", async ({ page }) => {
  const files: string[] = [];
  page.on("request", (req) => files.push(new URL(req.url()).pathname));
  const screens = () => files.filter((p) => /lumingo-\d-m/.test(p));
  await page.goto("/creative/lumingo/en");
  const show = page.locator(".show.live");
  await expect(show).toHaveAttribute("data-scene", "0");
  expect(screens()).toEqual([]);
  expect(files.filter((p) => p.includes("/first-"))).toEqual(["/creative/img/town/ru/first-tall.webp"]);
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
  expect(screens().every((p) => /lumingo-[456]-m-en\.webp$/.test(p))).toBe(true);
  await page.goto("/creative/en");
  await page.goBack();
  await ready();
});
