import { expect, resizeAndSettle, test } from "./fixtures";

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
            const lang = await import(new URL("lang.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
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

  test("every text and the way to the next project can be read", async ({ page }) => {
    for (const [path, texts] of [
      ["voicenotes", [".e1 h2", ".e2 p", ".steps li:nth-child(1) p", ".steps li:nth-child(3) p", ".tell li:nth-child(1) p", ".tell li:nth-child(4) p"]],
      ["lumingo", [".intro h1", ".demo li:nth-child(1) h3", ".demo li:nth-child(6) p"]],
      ["", [".vn .cap p", ".lu .cap p", "footer .rows li:nth-child(5)"]],
    ] as const) {
      await page.goto(`/creative/${path}`);
      for (const text of texts) {
        await expect(page.locator(text).first(), `${path} ${text}`).toBeVisible();
        await expect(page.locator(text).first(), `${path} ${text}`).toHaveCSS("opacity", "1");
      }
      if (path) await expect(page.locator(".run")).toBeHidden(); // Lumi would only cover the words
    }
  });
});

test("Creative Lumingo caption and project link clear the cards on wide screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1024, 1920, 2560]) {
    await page.setViewportSize({ width, height: Math.round(width * 9 / 16) });
    await page.waitForTimeout(700); // the page first returns to the place it had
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
  await resizeAndSettle(page, 390, 844);
  await expect(swatch).toHaveAttribute("aria-pressed", "true");
  await seek(4.5);
  await expect(page.locator(".find.on mark").first()).toBeVisible();
  await expect(page.locator(".ph")).not.toHaveCSS("transform", "none");
  await seek(0);
  await expect(page.locator(".say.main")).toBeVisible();
  await expect(page.locator(".list.on")).toBeAttached();
});

test("Creative Voice Notes hides the screen while the phone shows its back on the way to the new paint", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  const seek = (screens: number) => page.evaluate((n) => scrollTo({ top: innerHeight * n, behavior: "instant" }), screens);
  await seek(7.42);
  await expect(page.locator(".ph")).toHaveClass(/\bturned\b/);
  await expect(page.locator(".ph .gl")).toHaveCSS("opacity", "0");
  await seek(7.8);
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
  await page.locator(".hear").click();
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

test("Creative cover: only Akbar, with the portrait and the CV in every window", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".hero .word")).toHaveText("Akbar");
  await expect(page.locator(".hero button")).toHaveCount(0);
  for (const [width, height] of [[1024, 700], [1280, 800], [1920, 1080], [2560, 1300], [390, 844], [360, 640], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const part of [".hero .big", ".hero .job", ".hero .cv"]) await expect(page.locator(part), `${width}x${height} ${part}`).toBeInViewport({ ratio: 0.99 });
    expect(await page.evaluate(() => { const box = (s: string) => document.querySelector(s)!.getBoundingClientRect(), a = box(".hero .who"), b = box(".hero .cv"); return a.right <= b.left || a.bottom <= b.top; })).toBe(true);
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

test("Creative contacts: stripes fill the board, open under the pointer and never cover the hint", async ({ page }) => {
  await page.goto("/creative/");
  const rows = page.locator("footer .board li");
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(700); // the page first returns to the place it had
    await page.mouse.move(5, 5);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect.poll(() => rows.evaluateAll((all) => all.every((li) => {
      const word = li.querySelector(".wd")!.getBoundingClientRect(), hint = li.querySelector(".v")!.getBoundingClientRect();
      return Math.abs(li.getBoundingClientRect().left) < 1 && word.right <= hint.left && hint.right <= innerWidth;
    }))).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(700);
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
  await expect(page.locator(".fan .solid")).toHaveCount(0);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.getByRole("button", { name: "To top" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("Creative home only builds 3D bodies when the phones are needed", async ({ page }) => {
  await page.goto("/creative/");
  await expect(page.locator(".phone.solid")).toHaveCount(0);
  await page.locator(".vn").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator(".phone.solid")).toHaveCount(3);
  await expect(page.locator(".phone .turned")).toHaveCount(0);
});

test("Creative home keeps the controls reachable on short and narrow screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[320, 568], [384, 740], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/creative/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".pane .cv")).toBeInViewport({ ratio: 0.99 });
    await page.locator(".lu").evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    const cards = page.locator(".cards > li"), heading = { position: { x: 24, y: 12 } };
    await expect(cards.nth(2)).toHaveClass(/\btop\b/);
    const [pile, dock] = await Promise.all([cards.nth(2).boundingBox(), page.locator(".lu .cap .btn").boundingBox()]);
    if (width < 540) expect(pile!.y + pile!.height).toBeLessThan(dock!.y);
    expect(pile!.y + pile!.height).toBeLessThanOrEqual(height);
    const initial = await page.locator(".todo b").textContent();
    await cards.first().click(heading); // the headings of the lower cards stay in sight and bring them up
    await expect(cards.first()).toHaveClass(/\btop\b/);
    await page.locator(".why button").nth(1).click();
    await expect(page.locator(".hrs b")).toHaveText("157");
    await cards.nth(1).click(heading);
    await expect(cards.nth(1)).toHaveClass(/\btop\b/);
    await cards.nth(2).click(heading);
    await expect(cards.nth(2)).toHaveClass(/\btop\b/);
    await expect(page.locator(".todo b")).not.toHaveText(initial!);
    await page.locator(".todo button").last().click();
    await expect(page.locator(".todo button").last()).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".lu .cap .btn")).toBeInViewport({ ratio: 0.99 });
    await page.locator("footer").evaluate((el) => el.scrollIntoView({ block: "end", behavior: "instant" }));
    await expect(page.locator("footer .rows")).toBeInViewport({ ratio: 0.99 });
    await expect(page.locator("footer .up")).toBeInViewport({ ratio: 0.99 });
  }
});

test("Creative home on a phone: the words about each product stay readable while the phones and the cards pass behind them", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "ru")); // the longer words
  await page.goto("/creative/");
  for (const [width, height] of [[402, 706], [390, 664], [375, 553], [320, 568], [768, 1024], [844, 390], [568, 320]]) {
    await resizeAndSettle(page, width, height);
    for (const scene of [".vn", ".lu"]) for (const at of [0.45, 1]) {
      await page.locator(scene).evaluate((el, k) => scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * k, behavior: "instant" }), at);
      await expect(page.locator(`${scene} .cap p`)).toBeInViewport({ ratio: 1 });
      // the name is still on its way and the stickers are still falling when the scene opens
      await expect.poll(() => page.locator(scene).evaluate((el) => {
        const cap = el.querySelector(".cap")!, words = cap.querySelector("p")!.getBoundingClientRect(), shade = getComputedStyle(cap, "::before");
        return {
          soon: [...cap.querySelectorAll(".tiles i")].every((i) => i.getBoundingClientRect().top >= words.bottom - 1),
          name: !el.matches(".lu") || el.querySelector("h2")!.getBoundingClientRect().bottom <= words.top + 1,
          shade: shade.backgroundImage.includes(getComputedStyle(el).backgroundColor) === (innerWidth < 540 || innerHeight > 550), sideways: document.documentElement.scrollWidth - innerWidth,
        };
      }), { message: `${scene} ${width}x${height} at ${at}` }).toEqual({ soon: true, name: true, shade: true, sideways: 0 });
    }
  }
});

test("Creative bio opens and closes without moving the page", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 670 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/creative/");
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".ab").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    const place = (i: number) => page.locator(".q").nth(i).evaluate((q) => [Math.round(scrollY), Math.round(q.getBoundingClientRect().top)]);
    for (const i of [1, 1, 1, 0, 1, 0, 2, 2]) {
      const before = await place(i);
      await page.locator(".q").nth(i).evaluate((q: HTMLElement) => q.click());
      await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
      expect(await place(i)).toEqual(before);
    }
  }
});

test("Creative cover on a phone: two lines about me on the left, the CV on the right", async ({ page }) => {
  for (const locale of ["ru", "en"]) for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 670 });
    await page.goto("/creative/");
    await page.evaluate((l) => localStorage.setItem("locale", l), locale);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".pane .cv")).toHaveCSS("transform", "none");
    const [job, cv, lines] = await Promise.all([page.locator(".job").boundingBox(), page.locator(".cv .face").boundingBox(), page.locator(".job span").evaluateAll((all) => all.map((s) => { const r = document.createRange(); r.selectNodeContents(s); const b = r.getBoundingClientRect(); return [b.top, b.right]; }))]);
    expect(lines[1][0]).toBeGreaterThan(lines[0][0] + 10);
    expect(Math.max(...lines.map((l) => l[1]))).toBeLessThan(cv!.x);
    expect(cv!.x + cv!.width).toBeLessThanOrEqual(width - 12);
    expect(Math.abs(cv!.y + cv!.height - job!.y - job!.height)).toBeLessThan(3);
    // The sheet is as tall as the text beside it and only sways on a press.
    const sheet = page.locator(".cv .sheet"), [paper, text] = await Promise.all([sheet.boundingBox(), page.locator(".pane .big").boundingBox()]);
    expect(Math.abs(paper!.y - text!.y)).toBeLessThan(10);
    if (locale === "en" || width !== 390) continue;
    const tilt = () => sheet.evaluate((el) => Math.sign(new DOMMatrix(getComputedStyle(el).transform).b));
    expect(await tilt()).toBe(-1);
    await page.locator(".cv").evaluate((a: HTMLElement) => { a.addEventListener("click", (e) => e.preventDefault(), { once: true }); a.click(); });
    await expect.poll(tilt).toBe(1);
    expect(Math.abs((await sheet.boundingBox())!.y - text!.y)).toBeLessThan(16);
    await expect.poll(tilt).toBe(-1);
  }
});

test("Creative Lumingo: greetings on a phone fit between the bar and the name", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 670 });
  await page.goto("/creative/");
  await page.evaluate(() => document.fonts.ready);
  for (const at of [0.18, 0.3, 0.4, 0.55, 0.65]) {
    await page.locator(".lu").evaluate((el, v) => { const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * v, behavior: "instant" }); }, at);
    const bubble = page.locator(".cat .hi");
    await expect(bubble).toHaveClass(/\bon\b/);
    await expect(bubble).toHaveCSS("transform", "none");
    const box = (await bubble.boundingBox())!;
    expect(box.y).toBeGreaterThan(54);
    const letters = await page.locator(".lu h2").evaluate((h2) => { // the upper edge of the capital letter
      const size = parseFloat(getComputedStyle(h2).fontSize), c = document.createElement("canvas").getContext("2d")!;
      c.font = `900 ${size}px Unbounded`;
      const m = c.measureText("L");
      return h2.getBoundingClientRect().top + (size - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
    });
    expect(box.y + box.height).toBeLessThanOrEqual(letters + 1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
});

test("Creative Voice Notes: the sound ring closes round the icon", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 670 });
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 6.7, behavior: "instant" }));
  await expect(page.locator(".place .pl.b .wo.bl").first()).toHaveCSS("opacity", "1");
  await page.locator(".place .pl.b").focus();
  await page.keyboard.press("Enter");
  if (!await page.locator(".place.sky").count()) await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => { // the middle of everything drawn against the middle of the cloud
    const c = document.querySelector<HTMLCanvasElement>(".place canvas")!, k = c.width / c.clientWidth, d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let x0 = Infinity, x1 = 0, y0 = Infinity, y1 = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) { const n = (i - 3) / 4, x = n % c.width, y = Math.floor(n / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const o = document.querySelector(".place .cloud")!.getBoundingClientRect(), p = c.getBoundingClientRect();
    return Math.hypot((x0 + x1) / 2 / k + p.left - o.left - o.width / 2, (y0 + y1) / 2 / k + p.top - o.top - o.height / 2);
  })).toBeLessThan(9);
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

test("Creative lets the browser scroll and applies motion preferences without reloading", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  expect(await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaY: 72, cancelable: true })))).toBe(true);
  await page.evaluate(() => scrollTo({ top: innerHeight * 7.42, behavior: "instant" }));
  const phone = page.locator(".ph");
  await expect(phone).toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(phone).not.toHaveClass(/turned/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(phone).toHaveClass(/turned/);
});

test("Creative Voice Notes: every scene on a phone fills the height with even margins", async ({ page }) => {
  for (const [width, height] of [[320, 568], [360, 780], [375, 812], [430, 932], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/creative/voicenotes");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".story")).toHaveAttribute("data-page", /./);
    for (const [at, text] of [[2.55, ".e2"], [3.6, ".steps li:nth-child(1)"], [4.65, ".steps li:nth-child(2)"], [5.8, ".steps li:nth-child(3)"], [6.9, ".place .fs"], [8.1, ".tint"]] as const) {
      await page.evaluate((v) => scrollTo({ top: innerHeight * v, behavior: "instant" }), at);
      await expect.poll(() => page.evaluate((s) => { // the free height above the phone against the free height under the text
        const phone = document.querySelector(".ph")!.getBoundingClientRect(), end = Math.max(...[...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect().bottom));
        const above = phone.top - 52, under = innerHeight - end;
        return above > 0 && under > 0 && Math.max(above, under) < innerHeight * 0.13;
      }, text), { message: `${width}x${height}, ${text}` }).toBe(true);
    }
  }
});

test("Creative Voice Notes: the phone turns by hand, sideways for good, up and down only while it is held, and never fast", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // This test measures the HTML phone's transform. Use its CSS body so software WebGL cannot stall the frame samples.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply: (original, canvas, args) => args[0] === "webgl2" ? null : Reflect.apply(original, canvas, args),
    });
  });
  await page.goto("/creative/voicenotes");
  await expect(page.locator(".story")).toHaveAttribute("data-page", /./);
  await page.evaluate(() => scrollTo({ top: innerHeight * 8.1, behavior: "instant" }));
  await expect(page.locator(".rig")).toHaveClass(/free/);
  await expect(page.locator(".grab")).toHaveCSS("touch-action", "pan-y pinch-zoom");
  await page.evaluate(() => {
    const phone = document.querySelector(".ph")!, log: number[][] = []; let last: number | null = null, sum = 0;
    const look = (t: number) => {
      const m = new DOMMatrix(getComputedStyle(phone).transform), yaw = Math.atan2(-m.m13, m.m11) * 180 / Math.PI;
      if (last !== null) sum += yaw - last - Math.round((yaw - last) / 360) * 360;
      last = yaw; log.push([t, sum]); requestAnimationFrame(look);
    };
    requestAnimationFrame(look); Object.assign(window, { turnLog: log });
  });
  const turned = () => page.evaluate(() => (window as unknown as { turnLog: number[][] }).turnLog.at(-1)![1]);
  const { x, y, width, height } = (await page.locator(".grab").boundingBox())!;
  await page.mouse.move(x + width * 0.3, y + height / 2);
  await expect.poll(async () => { const a = await turned(); await page.waitForTimeout(200); return Math.abs(await turned() - a); }).toBeLessThan(0.2);
  const rest = await turned();
  await page.mouse.down();
  await page.mouse.move(x + width * 0.3, y + height * 0.9, { steps: 5 });
  await page.waitForTimeout(300);
  expect(Math.abs(await turned() - rest)).toBeLessThan(25); // only the mouse tilt goes away
  const tipped = () => page.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector(".ph")!).transform); return Math.abs(Math.atan2(m.m23, Math.hypot(m.m21, m.m22)) * 180 / Math.PI); });
  await expect.poll(tipped).toBeGreaterThan(20);
  expect(await tipped()).toBeLessThanOrEqual(45);
  const start = await turned();
  await page.mouse.move(x + width * 0.9, y + height * 0.9, { steps: 3 });
  await expect.poll(async () => await turned() - start).toBeGreaterThan(50);
  await page.mouse.up();
  const fastest = await page.evaluate(() => { const l = (window as unknown as { turnLog: number[][] }).turnLog; return Math.max(...l.slice(8).map(([t, a], i) => Math.abs(a - l[i][1]) / (t - l[i][0]) * 1000)); });
  expect(fastest).toBeLessThan(260);
  await expect.poll(tipped, { timeout: 12_000 }).toBeLessThan(8); // let go, it stands up again; a slow machine draws it in slow motion
  await page.evaluate(() => scrollTo({ top: innerHeight * 5.8, behavior: "instant" }));
  await expect(page.locator(".rig")).not.toHaveClass(/free/);
});

test("Creative Voice Notes: the open layers never reach the title on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 326, height: 700 });
  await page.goto("/creative/voicenotes");
  await page.locator(".in .pile").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const least = await page.evaluate(async () => {
    const title = document.querySelector(".in h2")!, layers = [...document.querySelectorAll(".lay > *")], names = document.querySelectorAll<HTMLElement>(".tell button");
    let gap = Infinity; const begin = performance.now();
    for (let i = 0; performance.now() - begin < 4000;) {
      if (performance.now() - begin > (i + 1) * 800 && i < 4) names[++i % 4].click();
      gap = Math.min(gap, Math.min(...layers.map((l) => l.getBoundingClientRect().top)) - title.getBoundingClientRect().bottom);
      await new Promise(requestAnimationFrame);
    }
    return gap;
  });
  expect(least).toBeGreaterThan(16);
});

test("Creative header hides what scrolls under it, from the very top of the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 703 });
  const back = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector(".nav")!, "::before"); return { top: c.top, opacity: c.opacity, solid: !/rgba|\/|transparent/.test(c.backgroundColor) }; });
  for (const [path, stops] of [["", [0.3, 1.5]], ["voicenotes", [10.1]], ["lumingo", [1.6, 6.7]]] as const) {
    await page.goto(`/creative/${path}`);
    await expect.poll(async () => (await back()).opacity).toBe("0"); // nothing to hide yet
    const spare = await page.evaluate(() => document.querySelector(".nav")!.getBoundingClientRect().bottom - Math.max(...[...document.querySelectorAll(".nav button")].map((b) => b.getBoundingClientRect().bottom)));
    expect(spare).toBeGreaterThanOrEqual(8); // the bar melts below the buttons, not behind them
    for (const at of stops) {
      await page.evaluate((v) => scrollTo({ top: innerHeight * v, behavior: "instant" }), at);
      await expect.poll(back).toEqual({ top: "0px", opacity: "1", solid: true });
    }
  }
});

test("Creative footer stays on one line on the narrowest phones", async ({ page }) => {
  for (const width of [320, 326, 360]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/creative/voicenotes");
    const [credit, up] = await page.locator("footer .base > *").evaluateAll((all) => all.map((el) => { const r = document.createRange(); r.selectNodeContents(el); const box = el.getBoundingClientRect(); return { lines: r.getClientRects().length, left: box.left, right: box.right }; }));
    expect(credit.lines).toBe(1); expect(up.lines).toBe(1);
    expect(credit.right).toBeLessThan(up.left); expect(up.right).toBeLessThanOrEqual(width);
  }
});

test("Creative Voice Notes: on a phone the title of the inside comes first, then the layers, then the list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/voicenotes");
  await expect(page.locator(".wip")).toHaveCount(0);
  const [title, layers, list] = await page.evaluate(() => [".in h2", ".in .pile", ".in ul"].map((s) => { const r = document.querySelector(s)!.getBoundingClientRect(); return [r.top, r.bottom]; }));
  expect(title[1]).toBeLessThanOrEqual(layers[0]);
  expect(layers[1]).toBeLessThanOrEqual(list[0]);
});

test("Creative on an iPhone: the lines that colour Safari's bars follow the scene, the footer and the contacts", async ({ page }) => {
  await page.addInitScript(() => { const real = CSS.supports.bind(CSS); CSS.supports = ((...a: [string, string]) => a[0] === "-webkit-touch-callout" || real(...a)) as typeof CSS.supports; });
  await page.setViewportSize({ width: 390, height: 744 });
  const lines = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".edge")].map((e) => [e.getBoundingClientRect().top === 0 ? "top" : "bottom", getComputedStyle(e).backgroundColor, e.offsetHeight]).sort((a, b) => (a[0] < b[0] ? 1 : -1)));
  const both = (top: string, bottom = top) => [["top", top, 8], ["bottom", bottom, 8]];
  const pink = "rgb(197, 44, 94)", dark = "rgb(18, 22, 46)";
  await page.goto("/creative/voicenotes");
  await expect(page.locator(".story")).toHaveAttribute("data-page", /./);
  await expect.poll(lines).toEqual(both(pink));
  for (const [at, colour] of [[4.65, "rgb(254, 247, 240)"], [8.1, pink]] as const) {
    await page.evaluate((v) => scrollTo({ top: innerHeight * v, behavior: "instant" }), at);
    await expect.poll(lines).toEqual(both(colour));
  }
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await expect.poll(async () => (await lines())[1]).toEqual(["bottom", dark, 8]);
  await page.locator(".nav .burger").click();
  await expect.poll(lines).toEqual(both("rgb(251, 243, 226)"));
  await page.locator(".m-contact button").click();
  await expect.poll(lines).toEqual(both(dark));
  await expect(page.locator("dialog[open] .edge")).toHaveCount(2);
});

test("Creative footers hold only the credit and a soft ride to the top", async ({ page }) => {
  for (const path of ["", "voicenotes", "lumingo"]) {
    await page.goto(`/creative/${path}`);
    await expect(page.locator(".skip")).toHaveCount(0);
    await expect(page.locator("footer .base > *")).toHaveText(["Designed & built by Akbar", "To top"]);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    // The page notes the way itself: on a slow renderer the ride can end between two questions from here.
    const way = await page.evaluateHandle(() => { const from = scrollY, between: number[] = []; addEventListener("scroll", () => { if (scrollY > 0 && scrollY < from - 50) between.push(scrollY); }); return between; });
    await page.getByRole("button", { name: "To top" }).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    expect(await way.evaluate((between) => between.length)).toBeGreaterThan(0); // it rides, not jumps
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

for (const width of [390, 1280]) {
  test(`Creative contacts at ${width}px: the phone number copies, the rest of its stripe calls`, async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => { document.documentElement.dataset.copied = text; } } });
      addEventListener("click", (e) => { const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="tel:"]'); if (link) { e.preventDefault(); document.documentElement.dataset.called = link.href; } });
    });
    await page.setViewportSize({ width, height: 844 });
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
}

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
