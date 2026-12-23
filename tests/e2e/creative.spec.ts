import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "", ru: "Akbar, Android-разработчик", en: "Akbar, Android engineer" },
  { path: "voicenotes.html", ru: "AI Voice Notes, проект Акбара Азизова", en: "AI Voice Notes, a project by Akbar Azizov" },
  { path: "lumingo.html", ru: "Lumingo, проект Акбара Азизова", en: "Lumingo, a project by Akbar Azizov" },
];

for (const locale of ["ru", "en"] as const) {
  for (const [device, viewport] of [["desktop", { width: 1280, height: 800 }], ["mobile", { width: 390, height: 844 }]] as const) {
    test.describe(`Creative ${locale} ${device}`, () => {
      test.use({ locale: locale === "ru" ? "ru-RU" : "en-US", viewport });

      for (const { path, ...titles } of PAGES) {
        test(`/creative/${path} opens whole, translated and without errors`, async ({ page }) => {
          const problems: string[] = [];
          page.on("request", (r) => {
            const path = new URL(r.url()).pathname;
            if (/\/voicenotes\/(ru\/)?screen-/.test(path) && path.includes("/ru/") !== (locale === "ru")) problems.push(path);
            if (/\/creative\/img\/lumingo-\d/.test(path) && path.endsWith("-en.webp") !== (locale === "en")) problems.push(path);
          });
          page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
          page.on("pageerror", (e) => problems.push(e.message));
          page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

          await page.goto(`/creative/${path}`);
          await expect(page).toHaveTitle(titles[locale]);
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await expect(page.locator("h1").first()).toBeAttached();
          const screens = page.locator("img[data-screen]");
          expect(await screens.count()).toBeGreaterThan(0);
          expect(await screens.evaluateAll((images, en) => images.every((img) =>
            img.hasAttribute("src") && (img.getAttribute("src") === img.getAttribute("data-screen")) === en
          ), locale === "en")).toBe(true);
          expect(await page.evaluate(async () => {
            const height = document.documentElement.scrollHeight;
            for (let y = 0; y < height; y += innerHeight) {
              scrollTo({ top: y, behavior: "instant" });
              await new Promise((r) => { setTimeout(r, 60); });
            }
            const lang = await import(new URL("js/lang.js", location.href).href);
            return { missing: lang.missing(), sideways: document.documentElement.scrollWidth - innerWidth };
          })).toEqual({ missing: [], sideways: 0 });
          expect(problems).toEqual([]);
        });
      }
    });
  }
}

test.describe("Creative without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the original screenshots still load on all three pages", async ({ page }) => {
    for (const { path } of PAGES) {
      await page.goto(`/creative/${path}`);
      const screens = page.locator("img[data-screen]");
      expect(await screens.count()).toBeGreaterThan(0);
      expect(await screens.evaluateAll((images) => images.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
    }
  });
});

test("Creative Lumingo caption and project link clear the cards on wide screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1024, 1920, 2560]) {
    await page.setViewportSize({ width, height: Math.round(width * 9 / 16) });
    await page.locator(".lu").evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    await expect(page.locator(".lu .todo")).toHaveClass(/\bon\b/);
    expect(await page.locator(".lu").evaluate((el) => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      return rect(".cap > div").right < rect(".cards > li").left && rect(".todo").right < rect(".cap a").left;
    })).toBe(true);
  }
});

test("Creative Voice Notes keeps the phone in sync through colour changes, resize and reverse scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes.html");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(7.9);
  const swatch = page.locator('[data-tint="3"]');
  await swatch.click();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 390, height: 844 });
  await seek(4.5);
  await expect(page.locator(".find.on mark").first()).toBeVisible();
  await expect(page.locator(".ph")).not.toHaveCSS("transform", "none");
  await seek(0);
  await expect(page.locator(".say.main")).toBeVisible();
  await expect(page.locator(".list.on")).toBeAttached();
});

test("Creative Voice Notes hides the screen while the phone shows its back", async ({ page }) => {
  await page.goto("/creative/voicenotes.html");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(3.06);
  await expect(page.locator(".ph")).toHaveClass(/\bturned\b/);
  await expect(page.locator(".ph .gl")).toHaveCSS("opacity", "0");
  await seek(3.4);
  await expect(page.locator(".ph .gl")).toHaveCSS("opacity", "1");
});

test("Creative language switch keeps the page and reaches the CV", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes.html");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Переключить на русский" }).first().click();
  await expect(page).toHaveTitle("AI Voice Notes, проект Акбара Азизова");
  await expect(page).toHaveURL(/\/creative\/voicenotes\.html$/);

  await page.goto("/creative/");
  const href = await page.locator("a.cv").getAttribute("href");
  expect(href).toContain("_RU.pdf");
  expect((await request.get(new URL(href!, page.url()).pathname)).headers()["content-type"]).toContain("application/pdf");
});

test("Business opens Creative, and its project pages are reachable", async ({ page }) => {
  await page.goto("/");
  const logo = page.locator("nav").getByRole("link").first();
  for (let i = 0; i < 3; i++) await logo.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link", { name: /^Signal Lab/ })).toHaveAttribute("href", /\/signal-lab\/\?intro=1$/);
  await expect(dialog.getByRole("link", { name: /^Old/ })).toHaveAttribute("href", "/old/");
  await dialog.getByRole("link", { name: /^Creative/ }).click();
  await expect(page).toHaveURL(/\/creative\/$/);
  for (const [i, file] of ["voicenotes.html", "lumingo.html"].entries()) {
    await expect(page.locator(".pin .cap a.btn").nth(i)).toHaveAttribute("href", file);
  }
});
