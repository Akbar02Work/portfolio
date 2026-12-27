import { expect, resizeAndSettle, test } from "./fixtures";

const PAGES = [
  { path: "", ru: "Акбар Азизов — интерактивное портфолио", en: "Akbar Azizov — Interactive Portfolio" },
  { path: "voicenotes", ru: "AI Voice Notes — от записи до заметки", en: "AI Voice Notes — From Audio to Notes" },
  { path: "lumingo", ru: "Lumingo — урок английского в кафе", en: "Lumingo — A Russian Lesson at a Café" },
];

for (const locale of ["ru", "en"] as const) {
  // One language on a phone, the other on a computer: both layouts and both languages, without the full matrix.
  const viewport = locale === "ru" ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  test.describe(`Creative ${locale} ${viewport.width}`, () => {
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

        await page.goto(`/creative/${path}${locale === "en" ? (path ? "/en" : "en") : ""}`);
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
          const lang = await import(new URL("lang.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
          return { missing: lang.missing(), sideways: document.documentElement.scrollWidth - innerWidth };
        })).toEqual({ missing: [], sideways: 0 });
        // The alphabets of a font share one weight range, or the browser draws one of them with a system font.
        expect(await page.evaluate(() => {
          const weights = new Map<string, Set<string>>();
          for (const { family, weight } of document.fonts) weights.set(family, (weights.get(family) ?? new Set()).add(weight));
          return [...weights].filter(([, ranges]) => ranges.size > 1).map(([family]) => family);
        })).toEqual([]);
        expect(problems).toEqual([]);
      });
    }
  });
}

test("Creative language switch keeps the page and reaches the CV", async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Переключить на русский" }).first().click();
  await expect(page).toHaveTitle("AI Voice Notes — от записи до заметки");
  await expect(page).toHaveURL(/\/creative\/voicenotes$/);

  await page.goto("/creative/");
  const href = await page.locator("a.cv").getAttribute("href");
  expect(href).toContain("_RU.pdf");
  expect((await request.get(new URL(href!, page.url()).pathname)).headers()["content-type"]).toContain("application/pdf");
});

test("Creative home: About opens under its curtain and the last button returns to the top", async ({ page }) => {
  await page.goto("/creative/en");
  await page.locator('.nav a[href="#about"]').click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector("#about")!.getBoundingClientRect().top))).toBeLessThan(2);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.getByRole("button", { name: "To top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("Creative bio opens and closes in place", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 670 });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".ab").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  const phrases = page.locator(".q"), more = page.locator(".bio .more");
  const place = (i: number) => phrases.nth(i).evaluate((q) => [Math.round(scrollY), Math.round(q.getBoundingClientRect().top)]);
  for (const [i, open] of [[1, true], [0, true], [1, false], [0, false]] as const) {
    const before = await place(i);
    await phrases.nth(i).evaluate((q: HTMLElement) => q.click());
    await expect(phrases.nth(i)).toHaveAttribute("aria-expanded", String(open));
    await expect(more.nth(i)).toBeVisible({ visible: open });
    expect(await place(i)).toEqual(before);
  }
  await phrases.nth(2).press("Enter");
  await expect(more.nth(2)).toBeVisible();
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

test("Creative home keeps the CV, the project links and the contacts reachable on small screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/creative/");
    await expect(page.locator(".pane .cv")).toBeInViewport({ ratio: 0.99 });
    for (const [scene, control] of [[".vn", ".vn .cap .btn"], [".lu", ".lu .cap .btn"], ["footer", "footer .rows"]]) {
      await page.locator(scene).evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
      await expect(page.locator(control), `${width}x${height} ${control}`).toBeInViewport({ ratio: 0.99 });
    }
  }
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
  // A locator retry during the hover transition can scroll the pinned story to its next scene.
  // Press the visible control again without moving the viewport.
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

test("Creative voice started again while its button fades stops when the page moves on", async ({ page }) => {
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await page.goto("/creative/voicenotes/en");
  const hear = page.locator(".hear"), jump = (n: number) => page.evaluate((s) => scrollTo({ top: innerHeight * s, behavior: "instant" }), n);
  await jump(0.09);
  await expect(hear).toHaveAttribute("data-s", "end"); // the introduction is over
  await expect(hear).toBeVisible();
  await hear.press("Enter");
  await expect(hear).toHaveAttribute("data-s", "on");
  await jump(3);
  await expect(hear).toHaveAttribute("data-s", "end");
});

test("Voice Notes keeps the phone logo on English links with query parameters without WebGL", { tag: "@compat" }, async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (f, self, args) => args[0] === "webgl2" ? null : Reflect.apply(f, self, args),
    });
  });
  await page.goto("/creative/voicenotes/en?ref=portfolio");
  await page.evaluate(() => scrollTo({ top: innerHeight * 7.42, behavior: "instant" }));
  await expect(page.locator(".ph")).toHaveClass(/turned/);
  expect(await page.locator(".bk use").evaluate((el: SVGUseElement) => el.getBBox().width)).toBeGreaterThan(0);
});

test("Business opens the old version from the logo and Creative from the switch, and its project pages are reachable", async ({ page }) => {
  await page.goto("/");
  const logo = page.locator("nav").getByRole("link").first();
  for (let i = 0; i < 3; i++) await logo.click();
  await expect(page).toHaveURL(/\/old\/$/);
  await page.goBack();
  await page.locator("[data-version-switch] a:visible").click();
  await expect(page).toHaveURL(/\/creative\/en$/);
  for (const [i, slug] of ["voicenotes", "lumingo"].entries()) {
    await expect(page.locator(".pin .cap a.btn").nth(i)).toHaveAttribute("href", `${slug}/en`);
  }
});

test("Creative applies motion preferences without reloading", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 7.42, behavior: "instant" }));
  const phone = page.locator(".ph");
  await expect(phone).toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(phone).not.toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(phone).toHaveClass(/turned/);
});

test("Creative contacts: the phone number copies, the rest of its stripe calls, and reopening starts afresh", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { document.documentElement.dataset.copied = text; } } });
    addEventListener("click", (e) => { const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="tel:"]'); if (link) { e.preventDefault(); document.documentElement.dataset.called = link.href; } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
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

  const dialog = page.locator("dialog.ct");
  await dialog.locator(".cp").first().press("Enter");
  await expect(dialog.locator(".copied .ok.success")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.evaluate(() => document.querySelector<HTMLElement>(".nav [data-contact], [data-contact]")!.click());
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".copied,.done")).toHaveCount(0);
});

