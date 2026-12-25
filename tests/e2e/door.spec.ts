import { expect, test, type Page } from "./fixtures";

const start = async (page: Page, path: string, locale = "ru") => {
  await page.goto(path);
  await page.evaluate((l) => { localStorage.setItem("locale", l); sessionStorage.clear(); }, locale);
  await page.goto("about:blank"); await page.goto(path);
};
const SWITCH = "[data-version-switch] a:visible, .nav .vs a:visible";

test("the switch opens the same page of the other version, in the same language", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [locale, prefix, suffix] of [["en", "", "/en"], ["ru", "/ru", ""]] as const) {
    // English has addresses of its own in Creative; Russian keeps the plain ones.
    for (const [business, creative] of [[`${prefix}/projects/voicenotes`, `/creative/voicenotes${suffix}`], [`${prefix}/projects/lumingo`, `/creative/lumingo${suffix}`]]) {
      await start(page, business, locale);
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === creative);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === business);
    }
  }
});

test("with reduced motion the door opens at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ru");
  await page.locator("[data-version-switch] a:visible").click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).not.toHaveClass(/door/);
});
