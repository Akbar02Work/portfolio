import { expect, test, type Page } from "./fixtures";

test("Creative menu commits About once across resize and withdraws it on explicit Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");
  const burger = page.locator(".nav .burger"), about = page.locator(".m-about a");
  await page.locator('.nav a[href="#about"]').evaluate((el) => {
    let calls = 0;
    el.addEventListener("click", () => { document.documentElement.dataset.calls = String(++calls); });
  });
  await burger.click();
  await about.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
  await expect(page.locator("html")).not.toHaveAttribute("data-calls");
  await burger.click();
  await about.click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator("html")).toHaveAttribute("data-calls", "1");
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  await expect(page.locator(".nav .aka")).toBeFocused();
});

test("Creative contacts return focus after Enter, Space and a menu handoff", async ({ page }) => {
  await page.goto("/creative/");
  const dialog = page.locator("dialog.ct"), trigger = page.locator(".nav [data-contact]");
  for (const key of ["Enter", "Space"]) {
    await trigger.press(key);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const burger = page.locator(".nav .burger");
  await burger.click();
  await page.locator(".m-contact button").click();
  await expect(page.locator("dialog.menu")).toBeHidden();
  await expect(dialog.locator(".x")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
});

for (const locale of ["ru", "en"]) {
  test(`Creative transcript matches the spoken example, even without scripts, ${locale}`, async ({ page, browser }) => {
    await page.addInitScript((lang) => localStorage.setItem("locale", lang), locale);
    const path = "/creative/voicenotes" + (locale === "en" ? "/en" : "");
    await page.goto(path);
    const sample = await page.evaluate(async () => {
      const { STORY } = await import(new URL("app.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
      const kept = (STORY.words as string[][]).filter((w) => w[2] === "k").map((w) => w[3] ?? w[0]);
      return [STORY.raw, kept.join(" ")];
    });
    const check = async (target: Page) => {
      await target.locator(".transcript summary").click();
      await expect(target.locator(".transcript p:visible")).toHaveText(sample);
      await expect(target.locator(".transcript div:visible")).toHaveAttribute("lang", locale);
      await expect(target.locator(".say.main, .dk").first()).toHaveAttribute("aria-hidden", "true");
    };
    await check(page);
    await page.keyboard.press("Escape");
    await expect(page.locator(".transcript")).not.toHaveAttribute("open");
    await expect(page.locator(".nav .lng")).toHaveAccessibleName(/RU EN/);
    const fallback = await browser.newPage({ javaScriptEnabled: false });
    try {
      await fallback.goto(new URL(path, page.url()).href);
      await check(fallback);
    } finally { await fallback.close(); }
  });
}

test("Creative cancels a held model when another touch lands elsewhere", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 8, behavior: "instant" }));
  const grab = page.locator(".free .grab");
  const { x, y, width, height } = (await grab.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  const captured = () => grab.evaluate((el) => el.hasPointerCapture(1));
  expect(await captured()).toBe(true);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", {
    pointerId: 7, pointerType: "touch", isPrimary: false, bubbles: true,
  })));
  expect(await captured()).toBe(false);
  await page.mouse.up();
});
