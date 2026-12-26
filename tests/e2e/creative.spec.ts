import { expect, resizeAndSettle, test } from "./fixtures";

const PAGES = [
  { path: "", ru: "Akbar, Android-разработчик", en: "Akbar, Android engineer" },
  { path: "voicenotes", ru: "AI Voice Notes, проект Акбара Азизова", en: "AI Voice Notes, a project by Akbar Azizov" },
  { path: "lumingo", ru: "Lumingo, проект Акбара Азизова", en: "Lumingo, a project by Akbar Azizov" },
];

for (const [locale, viewport] of [
  ["en", { width: 1280, height: 800 }],
  ["ru", { width: 390, height: 844 }],
] as const) {
  test.describe(`Creative ${locale} ${viewport.width}px`, () => {
    test.use({ locale: locale === "ru" ? "ru-RU" : "en-US", viewport });

    test("all three pages open whole, translated and without errors", async ({ page }) => {
      const problems: string[] = [];
      page.on("request", (r) => {
        const pathname = new URL(r.url()).pathname;
        if (/\/voicenotes\/(ru\/)?screen-/.test(pathname) && pathname.includes("/ru/") !== (locale === "ru")) problems.push(pathname);
        if (/\/creative\/img\/lumingo-\d/.test(pathname) && pathname.endsWith("-en.webp") !== (locale === "en")) problems.push(pathname);
      });
      page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("response", (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });

      for (const { path, ...titles } of PAGES) {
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
          const lang = await import(new URL("lang.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
          return { missing: lang.missing(), sideways: document.documentElement.scrollWidth - innerWidth };
        })).toEqual({ missing: [], sideways: 0 });
      }
      expect(problems).toEqual([]);
    });
  });
}

test.describe("Creative without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("screenshots load and primary copy stays readable on all three pages", async ({ page }) => {
    for (const [path, selector] of [
      ["", ".vn .cap p"],
      ["voicenotes", ".e1 h2"],
      ["lumingo", ".intro h1"],
    ] as const) {
      await page.goto(`/creative/${path}`);
      const screens = page.locator("img[data-screen]");
      expect(await screens.count()).toBeGreaterThan(0);
      expect(await screens.evaluateAll((images) => images.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
      await expect(page.locator(selector).first()).toBeVisible();
    }
  });
});

test("Creative Voice Notes keeps the phone in sync through colour changes, resize and reverse scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(7.9);
  const swatch = page.locator('[data-tint="3"]');
  await swatch.click();
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await resizeAndSettle(page, 390, 844);
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await seek(4.5);
  await expect(page.locator(".find.on mark").first()).toBeVisible();
  await expect(page.locator(".ph")).not.toHaveCSS("transform", "none");
  await seek(0);
  await expect(page.locator(".say.main")).toBeVisible();
  await expect(page.locator(".list.on")).toBeAttached();
});

test("Creative language switch keeps the page and reaches the CV", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Переключить на русский" }).first().click();
  await expect(page).toHaveTitle("AI Voice Notes, проект Акбара Азизова");
  await expect(page).toHaveURL(/\/creative\/voicenotes$/);

  await page.goto("/creative/");
  const href = await page.locator("a.cv").getAttribute("href");
  expect(href).toContain("_RU.pdf");
  expect((await request.get(new URL(href!, page.url()).pathname)).headers()["content-type"]).toContain("application/pdf");
});

test("Creative Lumingo: the first task is ticked on arrival, the others by hand", async ({ page }) => {
  await page.goto("/creative/");
  const ticks = () => page.locator(".todo button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-pressed") === "true"));
  expect(await ticks()).toEqual([false, false, false]);
  await page.locator(".lu").evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
  await expect.poll(ticks).toEqual([true, false, false]);
  await page.locator(".todo button").nth(2).click();
  expect(await ticks()).toEqual([true, false, true]);
  await page.locator(".todo button").nth(0).click();
  expect(await ticks()).toEqual([false, false, true]);
  await page.locator(".why button").nth(2).click();
  expect(await ticks()).toEqual([true, false, false]);
});

test("Creative Voice Notes keeps both players silent until explicitly started", async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [], active = new Set<HTMLMediaElement>();
    Object.assign(window, { calls });
    const media = HTMLMediaElement.prototype;
    Object.defineProperty(media, "paused", { get() { return !active.has(this); } });
    media.play = function () {
      calls.push("play " + this.src.split("/").pop());
      active.add(this);
      return Promise.resolve();
    };
    media.pause = function () {
      if (active.delete(this)) calls.push("stop");
    };
  });
  const calls = () => page.evaluate(() => (window as Window & { calls?: string[] }).calls);
  const jump = (n: number) => page.evaluate((s) => scrollTo({ top: innerHeight * s, behavior: "instant" }), n);
  const hear = page.locator(".hear"), title = page.locator(".disc");
  await page.goto("/creative/voicenotes/en");
  await jump(7.9);
  await page.locator('[data-tint="3"]').click();
  await jump(0);
  await expect(hear).toBeVisible();
  expect(await calls()).toEqual([]);
  await hear.click();
  await expect(hear).toHaveAttribute("data-s", "on");
  await expect(hear).toBeInViewport();
  const { x, y, width, height } = (await hear.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(hear).toHaveAttribute("data-s", "play");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await calls()).toEqual(["play speech-en.mp4", "stop"]);
  await jump(9.1);
  await expect(title).toBeVisible();
  expect(await calls()).toEqual(["play speech-en.mp4", "stop"]);
  await title.click();
  await page.locator(".nav [data-contact]").click();
  await expect(page.locator("dialog.ct")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.ct")).toBeHidden();
  await jump(0);
  await expect(hear).toBeVisible();
  expect(await calls()).toEqual(["play speech-en.mp4", "stop", "play name.mp4", "stop"]);
});

test("Business opens Creative, and its project pages are reachable", async ({ page }) => {
  await page.goto("/");
  const logo = page.locator("nav").getByRole("link").first();
  for (let i = 0; i < 3; i++) await logo.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link")).toHaveCount(2);
  await expect(dialog.getByRole("link", { name: /^Old/ })).toHaveAttribute("href", "/old/");
  await dialog.getByRole("link", { name: /^Creative/ }).click();
  await expect(page).toHaveURL(/\/creative\/en$/);
  for (const [i, slug] of ["voicenotes", "lumingo"].entries()) {
    await expect(page.locator(".pin .cap a.btn").nth(i)).toHaveAttribute("href", `${slug}/en`);
  }
});

test("Creative contacts reset the copy confirmation when reopened", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } }));
  await page.goto("/creative/");
  const open = page.locator(".nav .btn"), dialog = page.locator("dialog.ct");
  await open.click();
  await dialog.locator(".cp").first().press("Enter");
  await expect(dialog.locator(".copied .ok.success")).toHaveText("Copied");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await open.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".copied,.done")).toHaveCount(0);
});

test("Creative contacts: the phone number copies, the rest of its stripe calls", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { document.documentElement.dataset.copied = text; } } });
    addEventListener("click", (e) => { const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="tel:"]'); if (link) { e.preventDefault(); document.documentElement.dataset.called = link.href; } });
  });
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto("/creative/");
  await page.evaluate(() => document.querySelector<HTMLElement>(".nav [data-contact], [data-contact]")!.click());
  const root = page.locator("html"), stripe = page.locator("dialog.ct li").nth(2);
  await stripe.getByText("+998 90 694 67 69").click();
  await expect(root).toHaveAttribute("data-copied", "+998906946769");
  await expect(stripe).toHaveClass(/copied/);
  await expect(root).not.toHaveAttribute("data-called");
  await expect(stripe).not.toHaveClass(/copied/);
  await stripe.locator(".wd").click();
  await expect(root).toHaveAttribute("data-called", "tel:+998906946769");
});
