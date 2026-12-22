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
          page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
          page.on("pageerror", (e) => problems.push(e.message));
          page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

          await page.goto(`/creative/${path}`);
          await expect(page).toHaveTitle(titles[locale]);
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await expect(page.locator("h1").first()).toBeAttached();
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
