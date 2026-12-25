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
  expect(files.filter((p) => p.includes("/portrait"))).toEqual(["/creative/img/portrait-780.avif"]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(screens()).toEqual([]);
  expect(files.some((path) => /\/(golos|unbounded)-/.test(path))).toBe(false);
  await page.locator(".vn").evaluate((el) => scrollTo({ top: el.offsetTop + innerHeight, behavior: "instant" }));
  const fan = page.locator(".fan img[data-screen]");
  await expect.poll(() => fan.evaluateAll((images) => images.length > 0 && images.every((el) =>
    el instanceof HTMLImageElement && el.naturalWidth > 0 && el.currentSrc.endsWith("-dark.avif")
  ))).toBe(true);
  expect(new Set(screens()).size).toBe(4);
  await expect(page.locator(".fan .pg img").first()).toHaveJSProperty("fetchPriority", "high");
  expect(screens().every((url) => url.includes("/ru/") && url.endsWith("-dark.avif"))).toBe(true);
});

test("Voice Notes waits for the first scroll to load the processing screen", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (req) => requests.push(new URL(req.url()).pathname));
  await page.goto("/creative/voicenotes");
  const story = page.locator(".story[data-ready]");
  await expect(story).toBeVisible();
  expect(requests.some((path) => path.endsWith("/en.js") || path.includes("screen-06"))).toBe(false);
  await story.evaluate((el) => scrollTo({ top: el.offsetTop + innerHeight, behavior: "instant" }));
  await expect.poll(() => story.locator(".fr > img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(requests.filter((path) => path.includes("screen-06"))).toEqual(["/projects/voicenotes/ru/screen-06-light.webp"]);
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
  await expect(show.locator(".lumi img.on")).toHaveAttribute("data-mood", "wink");
  expect(files.filter((p) => /lumi-(rest|cool|support)\.webp$/.test(p))).toEqual([]);
  await expect(image).toHaveJSProperty("fetchPriority", "high");
  expect(screens().every((p) => /lumingo-[456]-m-en\.webp$/.test(p))).toBe(true);
  await page.goto("/creative/en");
  await page.goBack();
  await ready();
});

test("reaching for a project fetches what its page is drawn with", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/creative/voicenotes/en");
  const wanted = await page.evaluate(async () => {
    const html = new DOMParser().parseFromString(await (await fetch("/creative/lumingo/en")).text(), "text/html");
    return [...html.querySelectorAll("link:is([rel=stylesheet],[rel=modulepreload]),script[src]")].map((el) => new URL(el.getAttribute("src") ?? el.getAttribute("href")!, new URL("/creative/", location.href)).pathname);
  });
  await page.locator(".nx>a[aria-label]").dispatchEvent("pointerover");
  const fetched = () => page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>("link[rel=prefetch]")].map((l) => new URL(l.href).pathname));
  await expect.poll(fetched).toEqual(expect.arrayContaining(wanted));
  for (const path of await fetched()) expect((await page.request.get(path)).status(), path).toBe(200);
});
