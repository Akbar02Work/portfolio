import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "", ru: "Akbar, Android-разработчик", en: "Akbar, Android engineer" },
  { path: "voicenotes", ru: "AI Voice Notes, проект Акбара Азизова", en: "AI Voice Notes, a project by Akbar Azizov" },
  { path: "lumingo", ru: "Lumingo, проект Акбара Азизова", en: "Lumingo, a project by Akbar Azizov" },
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
    await expect(page.locator(".lu .todo button").first()).toHaveAttribute("aria-pressed", "true");
    expect(await page.locator(".lu").evaluate((el) => {
      const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
      return rect(".cap > div").right < rect(".cards > li").left && rect(".todo").right < rect(".cap a").left;
    })).toBe(true);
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
  await page.setViewportSize({ width: 390, height: 844 });
  await seek(4.5);
  await expect(page.locator(".find.on mark").first()).toBeVisible();
  await expect(page.locator(".ph")).not.toHaveCSS("transform", "none");
  await seek(0);
  await expect(page.locator(".say.main")).toBeVisible();
  await expect(page.locator(".list.on")).toBeAttached();
});

test("Creative Voice Notes hides the screen while the phone shows its back", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(3.06);
  await expect(page.locator(".ph")).toHaveClass(/\bturned\b/);
  await expect(page.locator(".ph .gl")).toHaveCSS("opacity", "0");
  await seek(3.4);
  await expect(page.locator(".ph .gl")).toHaveCSS("opacity", "1");
});

test("Creative voice fades out on scroll instead of breaking off", async ({ page }) => {
  await page.addInitScript(() => { // a silent stand-in for the player: the test needs no codecs and no sound card
    const log: number[] = [], playing = new WeakSet<object>(), media = HTMLMediaElement.prototype;
    Object.defineProperty(media, "paused", { get() { return !playing.has(this); } });
    media.play = function () { playing.add(this); return Promise.resolve(); };
    media.pause = function () { if (playing.delete(this)) log.push(this.volume); };
    Object.assign(window, { stoppedAt: log });
  });
  await page.goto("/creative/voicenotes");
  await expect(page.locator(".hear")).toHaveAttribute("data-s", "on");
  const stops = () => page.evaluate(() => (window as unknown as { stoppedAt: number[] }).stoppedAt);
  await page.evaluate(() => scrollTo({ top: innerHeight * 0.6, behavior: "instant" }));
  await expect(page.locator(".hear")).toHaveAttribute("data-s", "end");
  expect(await stops()).toEqual([]); // still speaking, only quieter
  await expect.poll(stops, { timeout: 6000 }).toHaveLength(1);
  expect((await stops())[0]).toBeLessThan(0.01);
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

test("Creative greeting keeps the Russian letterforms on the English page", async ({ page }) => {
  await page.goto("/creative/");
  await page.locator(".nav .lng").click();
  await expect(page.locator(".hello-box")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
});

test("Creative covers: platform tiles match the button, the word clears the list", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[1024, 700], [1280, 800], [1440, 820], [1920, 1080], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height });
    for (const cover of [1, 2]) {
      await page.locator(".tabs button").nth(cover).click();
      const found = await page.evaluate((n) => {
        const pane = document.querySelectorAll(".pane")[n], word = document.querySelectorAll<HTMLElement>(".word")[n], list = pane.querySelector<HTMLElement>(".r")!;
        const box = (el: Element) => el.getBoundingClientRect(), tiles = [...pane.querySelectorAll(".tiles [data-i]")].map(box), button = box(pane.querySelector(".dock .btn")!);
        return {
          row: Math.abs(tiles.at(-1)!.right - tiles[0].left - button.width), heights: tiles.every((t) => Math.abs(t.height - button.height) < 1), widths: Math.max(...tiles.map((t) => t.width)) - Math.min(...tiles.map((t) => t.width)),
          gap: list.offsetHeight ? box(list).top - (box(word).top + parseFloat(word.style.fontSize) * 0.88) : 99,
        };
      }, cover);
      expect(found.row).toBeLessThan(1);
      expect(found.widths).toBeLessThan(1);
      expect(found.heights).toBe(true);
      expect(found.gap).toBeGreaterThan(8);
    }
  }
});

test("Creative covers: nothing of the previous name stays on screen", async ({ page }) => {
  await page.goto("/creative/");
  for (const cover of [2, 1, 2, 0]) {
    await page.locator(".tabs button").nth(cover).click();
    await expect.poll(() => page.locator(".word").evaluateAll((all) => all.map((w) => [...w.children].filter((l) => getComputedStyle(l).visibility === "visible").length > 0))).toEqual([0, 1, 2].map((n) => n === cover));
  }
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

test("Creative cover: Lumi and her bubble stay off the list", async ({ page }) => {
  await page.setViewportSize({ width: 1264, height: 739 });
  await page.goto("/creative/");
  await page.locator(".tabs button").nth(2).click();
  await page.waitForTimeout(6800); // she runs in, greets twice and sits down
  for (let i = 0; i < 4; i++) {
    await page.locator(".lumi").click();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => {
      const right = (s: string) => document.querySelector(s)!.getBoundingClientRect().right, list = document.querySelectorAll(".pane")[2].querySelector(".r")!.getBoundingClientRect().left;
      return Math.min(list - right(".lumi"), list - right(".lumi .hi"));
    })).toBeGreaterThan(8);
  }
});

test("Creative contacts: stripes fill the board, open under the pointer and never cover the hint", async ({ page }) => {
  await page.goto("/creative/");
  const rows = page.locator("footer .board li");
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.mouse.move(5, 5);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect.poll(() => rows.evaluateAll((all) => all.every((li) => {
      const word = li.querySelector(".wd")!.getBoundingClientRect(), hint = li.querySelector(".v")!.getBoundingClientRect();
      return Math.abs(li.getBoundingClientRect().left) < 1 && word.right <= hint.left && hint.right <= innerWidth;
    }))).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  const shown = () => rows.evaluateAll((all) => { const end = all[0].parentElement!.getBoundingClientRect().bottom, top = all.map((li) => li.getBoundingClientRect().top); return top.map((y, i) => Math.round((top[i + 1] ?? end) - y)); });
  await expect.poll(async () => { const h = await shown(); return Math.max(...h) - Math.min(...h); }).toBeLessThan(2);
  await rows.nth(1).hover({ position: { x: 600, y: 30 } });
  await expect.poll(async () => { const h = await shown(); return h[1] / h[0]; }).toBeGreaterThan(2.1);
});

for (const [locale, letters] of [["ru-RU", 31], ["en-US", 26]] as const) {
  test(`Creative keyboard in ${locale} has every key in place`, async ({ browser }) => {
    const page = await browser.newPage({ locale });
    await page.goto("/creative/voicenotes");
    const board = page.locator(".app.find .kb");
    await expect(board.locator("div:nth-child(-n+3) b")).toHaveCount(letters);
    const odd = await board.evaluate((kb) => [...kb.querySelectorAll<HTMLElement>("b,u")].filter((key) => { // nothing empty, clipped away or out of its row
      const s = getComputedStyle(key), row = key.parentElement as HTMLElement;
      return !(key.textContent || key.querySelector("svg")) || s.clipPath !== "none" || s.position !== "static" || key.offsetWidth < 8 || key.offsetLeft + key.offsetWidth > row.offsetLeft + row.offsetWidth + 1;
    }).map((key) => key.outerHTML));
    expect(odd).toEqual([]);
    const width = (s: string) => board.locator(s).evaluate((el: HTMLElement) => el.offsetWidth);
    expect(await width(".sp")).toBeLessThan(await board.evaluate((el: HTMLElement) => el.offsetWidth) * 0.6);
    await page.close();
  });
}

test("Creative contacts look the same on every page", async ({ page }) => {
  const looks: unknown[] = [];
  for (const path of ["", "lumingo", "voicenotes"]) {
    await page.goto(`/creative/${path}`);
    await page.locator(".nav .btn").click();
    await expect(page.locator("dialog.ct[open] .board li")).toHaveCount(5);
    await expect(page.locator("dialog.ct .board")).toHaveAttribute("style", /--tall/); // laid out
    looks.push(await page.locator("dialog.ct .board").evaluate((board) => [...board.querySelectorAll("*")].map((el) => { // a page style must not leak into the shared list
      const s = getComputedStyle(el);
      return [el.tagName, el.className, s.backgroundColor, s.color, s.position, s.display, s.padding, s.margin, s.fontFamily, s.fontSize, s.fontWeight, s.letterSpacing, s.lineHeight, s.textDecorationLine, s.borderRadius, s.zIndex].join("|");
    })));
  }
  expect(looks[1]).toEqual(looks[0]);
  expect(looks[2]).toEqual(looks[0]);
});

test("Creative home: About opens under its curtain and the last button returns to the top", async ({ page }) => {
  await page.goto("/creative/");
  await page.locator('.nav a[href="#about"]').click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector("#about")!.getBoundingClientRect().top))).toBeLessThan(2);
  await expect(page.locator(".veil")).toHaveCount(0);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.getByRole("button", { name: "To top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("Creative home draws its phones with the 3D body", async ({ page }) => {
  await page.goto("/creative/");
  await expect(page.locator(".phone.solid")).toHaveCount(4);
  await expect(page.locator(".phone .turned")).toHaveCount(0);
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
  for (const [i, slug] of ["voicenotes", "lumingo"].entries()) {
    await expect(page.locator(".pin .cap a.btn").nth(i)).toHaveAttribute("href", slug);
  }
});

test("Creative lets the browser scroll and applies motion preferences without reloading", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  expect(await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaY: 72, cancelable: true })))).toBe(true);
  await page.evaluate(() => scrollTo({ top: innerHeight * 3.06, behavior: "instant" }));
  const phone = page.locator(".ph");
  await expect(phone).toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(phone).not.toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(phone).toHaveClass(/turned/);
});

test("Creative skips the story by keyboard and focuses the description", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/creative/voicenotes");
  await page.getByRole("link", { name: "Skip to details" }).press("Enter");
  await expect(page.locator("#inside")).toBeFocused();
  await expect(page.locator("#inside")).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(page.locator(".tell button").first()).toBeFocused();
});

test("Creative contacts reset the copy confirmation when reopened", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } }));
  await page.goto("/creative/");
  const open = page.locator(".nav .btn"), dialog = page.locator("dialog.ct");
  await open.click();
  await dialog.locator(".main").first().press("Enter");
  await expect(dialog.locator(".copied .ok.success")).toHaveText("Copied");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await open.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".copied,.done")).toHaveCount(0);
});

for (const width of [390, 1280]) {
  test(`Creative colour picker at ${width}px`, async ({ page }, testInfo) => {
    testInfo.snapshotSuffix = ""; // The swatches use CSS and SVG only, with no system fonts.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/creative/voicenotes");
    await page.evaluate(() => scrollTo({ top: innerHeight * 7.9, behavior: "instant" }));
    await page.locator('[data-tint="3"]').click();
    await page.mouse.move(0, 0);
    await expect(page.locator(".sws")).toHaveScreenshot(`creative-palette-${width}.png`, { maxDiffPixelRatio: 0.01 });
  });
}
