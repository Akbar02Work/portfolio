import { expect, test, type Page } from "./fixtures";

/** The scrollbar of both versions: public/door/rail.js. */
const PAGES = [["/", "hair"], ["/projects/voicenotes", "hair"], ["/projects/lumingo", "hair"], ["/creative/", "string"], ["/creative/voicenotes", "string"], ["/creative/lumingo", "string"]] as const;

const rail = (page: Page) => page.locator(".rail");
const name = (page: Page) => page.locator(".rail-name > b:not(.rail-gone), [data-rail=hair] .rail-name");
const top = (page: Page) => page.evaluate(() => Math.round(scrollY));
const end = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
const jump = (page: Page, share: number) => page.evaluate((k) => scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * k, behavior: "instant" }), share);
const open = async (page: Page, path: string) => {
  await page.goto(path);
  await rail(page).waitFor({ state: "attached" });
  await page.mouse.move(400, 300);
};
/** The mouse goes to the right edge of the window. */
const reach = async (page: Page, y = 400) => { const w = page.viewportSize()!.width; await page.mouse.move(w - 12, y); await page.mouse.move(w - 6, y); };
/** How far the line stands from the right edge of the window: it stretches to the hand by 40 px at most. */
const edge = (page: Page) => page.evaluate(() => { const r = document.querySelector(".rail-line path, i.rail-line")!.getBoundingClientRect(); return innerWidth - r.right; });
const grip = async (page: Page) => { const r = (await page.locator(".rail-hit").boundingBox())!; return { x: r.x + r.width - 6, y: r.y + r.height / 2 }; };

for (const [path, kind] of PAGES) {
  test(`the bar lies over the page and takes no room: ${path}`, async ({ page }) => {
    await open(page, path);
    expect(await page.evaluate(() => [document.documentElement.dataset.rail, getComputedStyle(document.documentElement).scrollbarWidth, innerWidth - document.documentElement.clientWidth, document.documentElement.scrollWidth - innerWidth])).toEqual([kind, "none", 0, 0]);
    await expect(rail(page)).not.toHaveClass(/\bon\b/); // quiet until someone scrolls
    await page.mouse.wheel(0, 300);
    await expect(rail(page)).toHaveClass(/\bon\b/);
    await expect(rail(page)).not.toHaveClass(/open/); // the name is not thrown at a reader
    await expect(rail(page)).not.toHaveClass(/\bon\b/, { timeout: 8000 });
  });

  test(`the thumb follows the hand and the page: ${path}`, async ({ page }) => {
    await open(page, path);
    await reach(page);
    await expect(rail(page)).toHaveClass(/near/);
    const from = await grip(page);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 30, from.y + 150, { steps: 6 });
    await expect.poll(async () => Math.abs((await grip(page)).y - from.y - 150)).toBeLessThan(3);
    expect(await top(page)).toBeGreaterThan(200);
    await expect(rail(page)).toHaveClass(/grab/);
    await expect(rail(page)).toHaveCSS("opacity", "1");
    for (const wait of [0, 1200]) { // held still it stays in the hand
      await page.waitForTimeout(wait);
      const gap = await edge(page);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(12);
    }
    await expect(rail(page)).toHaveClass(/grab/);
    await page.mouse.move(from.x, 2000, { steps: 4 });
    await expect.poll(async () => await end(page) - await top(page)).toBeLessThan(2);
    await page.mouse.up();
    await page.mouse.move(400, 300);
    await expect(rail(page)).not.toHaveClass(/near|grab|open/);
  });
}

test("the bar tells the chapters of Business in both languages", async ({ page }) => {
  for (const [path, first, last] of [["/", "<Home/>", "<Contact/>"], ["/ru", "<Главная/>", "<Контакты/>"], ["/ru/projects/voicenotes", "<AI Voice Notes/>", "<Контакты/>"]] as const) {
    await page.addInitScript((l) => localStorage.setItem("locale", l), path.startsWith("/ru") ? "ru" : "en");
    await open(page, path);
    await reach(page);
    await expect(name(page)).toHaveText(first);
    await page.mouse.wheel(0, 1);
    await expect.poll(async () => { await jump(page, 1); return name(page).textContent(); }).toBe(last);
  }
});

for (const [path, chapters] of [
  ["/creative/?lang=ru", ["Akbar", "AI Voice Notes", "Lumingo", "Обо мне", "На связи"]],
  ["/creative/voicenotes?lang=ru", ["Запись", "Заметка", "Поиск", "Чат", "Обработка", "Цвет", "AI Voice Notes", "Что внутри", "Следующий проект"]],
  ["/creative/lumingo?lang=en", ["The town", "The words", "The café", "The bridge", "The app", "Where it runs", "What’s inside", "Next project"]],
] as const) {
  test(`the bar tells the chapters of Creative, a long scene by its steps: ${path}`, async ({ page }) => {
    test.slow(); // the whole of the heaviest pages, frame by frame
    await open(page, path);
    await reach(page);
    await page.mouse.wheel(0, 1);
    const seen: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const word = await page.evaluate(async (k) => {
        scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * k, behavior: "instant" });
        for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame); // the page has moved, the bar has drawn it
        return document.querySelector(".rail-name > b:last-child")!.textContent!;
      }, i / 40);
      if (seen.at(-1) !== word) seen.push(word);
    }
    expect(seen).toEqual(chapters);
  });
}

test("at the top of the page the name stands under the header", async ({ page }) => {
  for (const path of ["/", "/creative/", "/creative/lumingo"]) {
    await open(page, path);
    await reach(page);
    await expect(rail(page)).toHaveClass(/open/);
    await expect.poll(async () => (await page.locator(".rail-name").boundingBox())!.y).toBeGreaterThanOrEqual(65.5);
  }
});

test("a press on the edge leads there", async ({ page }) => {
  await open(page, "/");
  await reach(page, 700);
  await page.mouse.click(page.viewportSize()!.width - 3, 700);
  await expect.poll(async () => await top(page) / await end(page)).toBeGreaterThan(0.85);
});

test("the string takes the ink of every scene and of the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "/creative/");
  const inks = () => page.evaluate(() => [...document.querySelectorAll("#rail-ink stop:nth-child(odd)")].map((s) => getComputedStyle(s).stopColor));
  const light = "rgb(254, 247, 232)", dark = "rgb(36, 16, 26)";
  await expect.poll(inks).toEqual([dark, light, dark, light, light]);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(inks).toEqual(Array(5).fill("rgb(234, 223, 205)"));
});

test("an open dialog hides the bar and the page does not jump", async ({ page }) => {
  await open(page, "/");
  await page.mouse.wheel(0, 200);
  await expect(rail(page)).toHaveClass(/\bon\b/);
  const width = await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().width);
  await page.getByRole("button", { name: "Contact" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(rail(page)).toBeHidden();
  expect(await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().width)).toBe(width);
});

test("without the script the bar of the browser stays", async ({ page }) => {
  await page.route("**/door/door.js", (route) => route.abort()); // the release keeps the rail in it
  for (const path of ["/", "/creative/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe("thin");
    await expect(rail(page)).toHaveCount(0);
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  /** A finger, moved by hand: [x, y, how long it stays there]. */
  const finger = async (page: Page, points: [number, number, number][]) => {
    const cdp = await page.context().newCDPSession(page);
    for (const [i, [x, y, wait]] of points.entries()) {
      await cdp.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: [{ x, y }] });
      await page.waitForTimeout(wait);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const swipe = (page: Page, x: number) => finger(page, [[x, 600, 16], ...Array.from({ length: 10 }, (_, i): [number, number, number] => [x, 580 - i * 30, 16])]);

  for (const path of ["/", "/creative/"]) {
    test(`a finger scrolls the page also over the line, holding the line grabs it: ${path}`, async ({ page }) => {
      await page.goto(path);
      await swipe(page, 200);
      await expect(rail(page)).toHaveClass(/\bon\b/);
      await expect(rail(page)).toHaveClass(/touch/);
      const before = await top(page);
      expect(before).toBeGreaterThan(100);
      // the header and its menu button stay free
      expect((await rail(page).boundingBox())!.y).toBeGreaterThanOrEqual(62);

      const at = await grip(page);
      await finger(page, [[at.x, at.y, 16], [at.x, at.y - 20, 16], [at.x, at.y - 50, 16], [at.x, at.y - 90, 60]]);
      expect(await rail(page).getAttribute("class")).not.toContain("grab");
      expect(await top(page)).toBeGreaterThan(before); // up with the finger, down the page: an ordinary swipe

      await swipe(page, 200);
      const hold = await grip(page), start = await top(page);
      await finger(page, [[hold.x, hold.y, 400], [hold.x, hold.y + 60, 60], [hold.x, hold.y + 160, 120]]);
      expect(await top(page)).toBeGreaterThan(start + 400);
      await expect(rail(page)).not.toHaveClass(/grab|open/);
    });
  }

  for (const path of ["/ru", "/creative/"]) {
    test(`the line can be caught while the page still glides: ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForFunction(() => document.documentElement.scrollHeight - innerHeight > 4000);
      await jump(page, 0.18);
      const cdp = await page.context().newCDPSession(page);
      // Chromium infers fling velocity from event timestamps. A busy runner can
      // otherwise turn a fast swipe into a stop before touchEnd.
      const endTime = Date.now() / 1000;
      for (let i = 0; i <= 7; i++) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: i === 0 ? "touchStart" : i === 7 ? "touchEnd" : "touchMove",
          touchPoints: i === 7 ? [] : [{ x: 200, y: 600 - i * 40 }],
          timestamp: endTime - (7 - i) * 0.016,
        });
      }
      await page.waitForFunction((y) => scrollY > y + 1, await top(page), { timeout: 3000 });
      const hold = await grip(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [hold] });
      try {
        await expect(rail(page)).toHaveClass(/rail-grab/);
        const start = await top(page);
        expect(start).toBeGreaterThan(400);
        const drag = (y: number) => cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: hold.x, y }] });
        await drag(hold.y - 150);
        await expect.poll(() => top(page)).toBeLessThan(start - 400);
        await drag(1);
        await expect.poll(() => top(page)).toBe(0);
      } finally {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
      await expect(rail(page)).not.toHaveClass(/rail-grab/);
    });
  }

  test("a tap on the line goes through to the link under it", async ({ page }) => {
    await page.goto("/creative/");
    await swipe(page, 200);
    await page.evaluate(() => {
      const r = document.querySelector(".rail-hit")!.getBoundingClientRect(), b = document.createElement("button");
      b.id = "under"; b.style.cssText = `position:fixed;z-index:1;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; b.onclick = () => { b.dataset.hit = "yes"; }; document.body.append(b);
    });
    const at = await grip(page);
    await page.touchscreen.tap(at.x, at.y);
    await expect(page.locator("#under")).toHaveAttribute("data-hit", "yes");
  });
});

test("with reduced motion the string stays straight and the page jumps at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/creative/");
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(50);
  const xs = await page.locator(".rail-line path").evaluate((p) => [...p.getAttribute("d")!.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1])));
  expect(new Set(xs)).toEqual(new Set([54]));
  await reach(page, 700);
  await page.mouse.click(page.viewportSize()!.width - 3, 700);
  expect(await top(page) / await end(page)).toBeGreaterThan(0.8);
});
