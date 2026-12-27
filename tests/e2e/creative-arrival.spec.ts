import { expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU" });

/** Keep a module in flight until the returned function is called. */
async function hold(page: Page, name = "core") {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route(`**/js/${name}.js`, async (route) => { await pending; await route.continue().catch(() => {}); });
  return release;
}

test("the Creative menu and story work in either load order", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.locator(".nav[data-menu] .burger");
  const swatch = page.locator('.story button[data-tint="3"]');
  for (const slow of ["voice", "menu"]) {
    const release = await hold(page, slow);
    try {
      await page.goto("/creative/voicenotes", { waitUntil: "commit" });
      if (slow === "voice") {
        await expect(trigger).toBeVisible();
        await trigger.click();
        await expect(page.locator(".m-contact")).toBeVisible();
      } else {
        await expect(swatch).toHaveAttribute("aria-pressed", /true|false/);
      }
    } finally { release(); }
    if (slow === "voice") await expect(swatch).toBeAttached();
    else await expect(trigger).toBeVisible();
  }
});

const boxes = (page: Page, selectors: readonly string[]) => page.evaluate((list) => list.map((s) => {
  const { x, y, width, height } = document.querySelector(s)!.getBoundingClientRect();
  return [x, y, width, height].map(Math.round);
}), selectors);

test("the first frame of every page already has the layout of its scene", async ({ page }) => {
  test.slow(); // three pages
  // early.js gives up on the modules after three seconds. Here they are only late, however slow the machine is.
  await page.addInitScript(() => {
    const later = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) => later(run, ms === 3000 ? 600_000 : ms, ...rest)) as typeof setTimeout;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [address, scene, parts] of [
    ["/creative/en", ".hero", [".hero", ".hero .man"]],
    ["/creative/voicenotes/en", ".story", [".story .st", ".story .who h1"]],
    ["/creative/lumingo/en", ".town", [".town .st", ".town .intro h1"]],
  ] as const) {
    const release = await hold(page);
    try {
      await page.goto(address, { waitUntil: "commit" });
      await expect(page.locator(".nx, .ftr, footer").first()).toBeAttached(); // the whole markup is here, no module has run
      await page.waitForFunction(() => document.styleSheets.length > 1 && document.fonts.size > 0);
      await page.evaluate((list) => Promise.all(list.map((s) => { const el = document.querySelector(s)!; return document.fonts.load(getComputedStyle(el).font, el.textContent!); })), parts);
      await expect(page.locator("html")).toHaveClass(/boot/);
      await expect(page.locator(scene)).not.toHaveAttribute("data-ready");
      const before = await boxes(page, parts);
      release();
      await expect(page.locator(scene)).toHaveAttribute("data-ready", "");
      await expect(page.locator("html")).not.toHaveClass(/boot/);
      const after = await boxes(page, parts);
      before.forEach((box, i) => box.forEach((v, j) => expect(Math.abs(v - after[i][j]), `${address} ${parts[i]} ${"x y width height".split(" ")[j]}`).toBeLessThanOrEqual(2)));
    } finally { release(); await page.unroute("**/js/core.js"); }
  }
});

test("Creative shows its words in three seconds when the modules do not come", async ({ page }) => {
  const release = await hold(page);
  try {
    await page.goto("/creative/", { waitUntil: "commit" });
    await expect(page.locator(".ab .bio .more").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("html")).not.toHaveClass(/boot|wait/);
  } finally { release(); }
});

test("Creative URLs keep their language and dark screenshots despite a different saved language", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "en"));
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/creative/", "/creative/voicenotes", "/creative/voicenotes/en"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", path.endsWith("/en") ? "en" : "ru");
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

test("the name remains visible while the display font is pending", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/fonts/sofia-xc-*.woff2", async (route) => { await pending; await route.continue(); });
  try {
    await page.goto("/creative/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".ab[data-ready]")).toBeAttached();
    await expect(page.locator(".word")).toBeVisible();
    await expect(page.locator(".word span")).toHaveCount(0);
  } finally { release(); }
  await expect(page.locator(".word span")).toHaveCount(5);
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

test("a town that does not come gives way to pictures eight seconds after the tab is looked at", async ({ page }) => {
  // The background tab decodes no pictures until it becomes visible.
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
  await page.evaluate(() => (window as unknown as { look: () => void }).look());
  await page.clock.fastForward(7_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
  await page.clock.fastForward(1_500);
  await expect(page.locator(".town")).toHaveClass(/plain/);
});
