import { expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU", viewport: { width: 390, height: 844 } });
const pages = ["", "voicenotes", "lumingo"] as const;

async function readable(page: Page, selector: string, count: number) {
  const elements = page.locator(selector);
  await expect(elements).toHaveCount(count);
  for (const element of await elements.all()) {
    await expect(element).toBeVisible();
    expect(await element.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= -1 && r.right <= innerWidth + 1 && el.checkVisibility({ checkOpacity: true });
    }), selector).toBe(true);
  }
}

async function staticContent(page: Page, path: string) {
  if (path === "lumingo") {
    await readable(page, ".town h1, .town h2", 6);
    await readable(page, ".example", 1);
    await readable(page, ".floors li p", 5);
    await readable(page, ".demo li p", 6);
  } else if (path === "voicenotes") {
    await readable(page, ".story h1, .story h2", 6);
    await readable(page, ".story a[href*='github.com']", 1);
    await readable(page, ".tell li p", 4);
  } else {
    await readable(page, ".word", 1);
    await readable(page, ".bio .more", 4);
    await readable(page, ".cap .btn", 2);
    await readable(page, "footer a[href^='mailto:'], footer a[href^='tel:']", 2);
  }
  if (path) await readable(page, ".nx>a[aria-label]", 1);
}

test.describe("native Creative navigation", () => {
  test.use({ javaScriptEnabled: false });

  test("all three pages remain readable without JS", async ({ page }) => {
    for (const path of pages) {
      await page.goto("/creative/" + path);
      await expect(page.locator("html")).toHaveAttribute("lang", "ru");
      await staticContent(page, path);
      await page.locator(".quick summary").click();
      const contact = page.locator(".quick [data-contact]");
      await expect(contact).toBeVisible();
      expect(await contact.evaluate((a: HTMLAnchorElement) => new URL(a.href).pathname + a.hash)).toBe("/creative/#contact");
    }
    await page.locator(".nx>a[aria-label]").click();
    await expect(page).toHaveURL(/voicenotes$/);
    await page.locator(".quick summary").click();
    await page.locator(".quick [data-contact]").click();
    await expect(page.locator("footer [href^='mailto:']")).toBeInViewport();
  });
});

test("missing menu retains real project links and access to contacts", { tag: "@compat" }, async ({ page }) => {
  await page.route("**/js/menu.js", (route) => route.abort());
  await page.goto("/creative/en");
  await page.locator(".quick summary").click();
  await page.locator('.quick a[href="voicenotes/en"]').click();
  await expect(page).toHaveURL(/\/creative\/voicenotes\/en$/);
  await page.locator(".quick summary").click();
  await page.locator(".quick [data-contact]").click();
  await expect(page.locator("dialog.ct[open] [href^='mailto:']")).toBeVisible();
});

test("storage denial preserves language changes and the interactive lesson", async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ["sessionStorage", "localStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("blocked", "SecurityError"); } });
    }
  });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/lumingo");
  for (const lang of ["en", "ru"]) {
    await page.locator(".nav .lng").click();
    await expect(page.locator(`.nav .lng[data-on="${lang}"]`)).toBeVisible();
    await expect(page.locator(".town[data-ready]")).toBeAttached();
  }
});

test("legacy voicenotes URL keeps parameters and resolves relative links in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const base = "/creative/voicenotes", en = base + "/en";
  const suffix = "?ref=a%2Bb&n=2#about";
  await page.goto(base + "?lang=en&" + suffix.slice(1));
  for (const [index, [lang, dest]] of [["en", en], ["ru", base], ["en", en]].entries()) {
    await expect(page.locator(`.nav .lng[data-on="${lang}"]`)).toBeVisible();
    expect(new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash).toBe(dest + suffix);
    expect(await page.locator(".nav .aka").evaluate((a: HTMLAnchorElement) => new URL(a.href).pathname)).toBe(lang === "en" ? "/creative/en" : "/creative/");
    expect(await page.evaluate(() => new URL("img/portrait.webp", document.baseURI).pathname)).toBe("/creative/img/portrait.webp");
    if (index < 2) await page.locator(".nav .lng").click();
  }
});
