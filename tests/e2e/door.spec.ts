import { blockStorage, expect, test } from "./fixtures";

const SWITCH = "[data-version-switch] a:visible, .nav .vs a:visible";

test("the switch opens the same page of the other version, in the same language", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // The target repeats some script URLs in modulepreload hints and shares the door with this page.
  // Several ways of reaching for one link must schedule each new file just once.
  await page.goto("/");
  const link = page.locator(SWITCH);
  await link.focus();
  await link.hover();
  const hints = page.locator('head link[rel="prefetch"]');
  await expect.poll(() => hints.count()).toBeGreaterThan(0);
  const added = await hints.evaluateAll((list: HTMLLinkElement[]) => {
    const current = new Set([...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>(
      'script[src], link[rel="stylesheet"], link[rel="modulepreload"], link[rel="preload"]'
    )].map((el) => el instanceof HTMLScriptElement ? el.src : el.href));
    return list.map((el) => ({ url: el.href, newFile: new URL(el.href).origin === location.origin && !current.has(el.href) }));
  });
  expect(added.every((hint) => hint.newFile)).toBe(true);
  expect(new Set(added.map((hint) => hint.url)).size).toBe(added.length);

  for (const [locale, prefix, suffix] of [["en", "", "/en"], ["ru", "/ru", ""]] as const) {
    // English has addresses of its own in Creative; Russian keeps the plain ones.
    for (const [business, creative] of [[prefix || "/", suffix ? "/creative/en" : "/creative/"], [`${prefix}/projects/voicenotes`, `/creative/voicenotes${suffix}`], [`${prefix}/projects/lumingo`, `/creative/lumingo${suffix}`]]) {
      await page.goto(business);
      await page.evaluate((l) => localStorage.setItem("locale", l), locale);
      await page.goto(business);
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === creative);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).not.toHaveClass(/door/); // reduced motion: it opens at once
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === business);
    }
  }

  // The plain Creative address must still open in Russian in an English browser.
  await page.addInitScript(blockStorage);
  await page.goto("/ru");
  await page.locator(SWITCH).click();
  await expect(page.locator('.nav .lng[data-on="ru"]')).toBeVisible();
});
