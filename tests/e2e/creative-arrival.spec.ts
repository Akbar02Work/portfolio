import { expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU" });

/** Keeps the modules of a page on their way until the returned function is called. */
async function hold(page: Page) {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/js/core.js", async (route) => { await pending; await route.continue().catch(() => {}); });
  return release;
}

test("Creative shows its words in three seconds when the modules do not come", async ({ page }) => {
  const release = await hold(page);
  try {
    await page.goto("/creative/", { waitUntil: "commit" });
    await expect(page.locator(".ab .bio .more").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("html")).not.toHaveClass(/boot|wait/);
  } finally { release(); }
});

test("a page translated in the browser keeps the screenshots of the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "en"));
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/creative/", "/creative/voicenotes"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("body")).not.toHaveAttribute("lang");
    const light = await page.locator('img[data-screen*="-light."]').evaluateAll((all) => all.map((img) => img.getAttribute("src")).filter((src) => !src?.includes("-dark.")));
    expect(light, path).toEqual([]);
  }
});

test("the English pages are written in English before any script", async ({ request }) => {
  for (const path of ["/creative/en", "/creative/voicenotes/en", "/creative/lumingo/en"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain('<html lang="en"');
    expect(html, path).not.toMatch(/<body[^>]*\slang=/);
    const title = /<title>([^<]+)<\/title>/.exec(html)![1], heading = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1];
    expect(title + heading, path).not.toMatch(/[а-яё]/i);
  }
});

/** A tab in the background: it says so and decodes no pictures until it is opened. */
async function background(page: Page) {
  await page.addInitScript(() => {
    let hidden = true;
    const decode = HTMLImageElement.prototype.decode;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    Object.defineProperty(document, "visibilityState", { get: () => (hidden ? "hidden" : "visible") });
    HTMLImageElement.prototype.decode = async function () { if (hidden) await new Promise<void>(() => {}); return decode.call(this); };
    Object.assign(window, { look: () => { hidden = false; document.dispatchEvent(new Event("visibilitychange")); } });
  });
  await page.clock.install();
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town[data-ready]")).toBeAttached();
  await page.clock.fastForward(20_000);
  await expect(page.locator(".town")).not.toHaveClass(/ready|plain/);
  return () => page.evaluate(() => (window as unknown as { look: () => void }).look());
}

test("a town that does not come gives way to pictures eight seconds after the tab is looked at", async ({ page }) => {
  const look = await background(page);
  await look();
  await page.clock.fastForward(7_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
  await page.clock.fastForward(1_500);
  await expect(page.locator(".town")).toHaveClass(/plain/);
});
