import { expect, test, type Page } from "@playwright/test";

/** Puts the page at `s` screens of the walk through the town. */
const at = (page: Page, s: number) => page.evaluate((v) => {
  const town = document.querySelector<HTMLElement>(".town")!;
  scrollTo({ top: (v / 9.2) * (town.offsetHeight - innerHeight), behavior: "instant" });
}, s);
const open = async (page: Page) => { await page.goto("/creative/lumingo"); await expect(page.locator(".town")).toHaveClass(/ready|plain/); };
const order = async (page: Page, words: string[]) => {
  await expect(page.locator(".tray")).toBeInViewport({ ratio: 1 }); // the pocket slides in; a click before that would scroll the page away from the cafe
  for (const w of words) await page.locator(`.chip[data-w=${w}]`).click();
};

for (const locale of ["ru-RU", "en-US"]) {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    test.describe(`Lumingo town ${locale} ${viewport.width}`, () => {
      test.use({ locale, viewport });
      test("opens whole, translated and without errors", async ({ page }) => {
        const problems: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
        page.on("pageerror", (e) => problems.push(e.message));
        await open(page);
        const englishLesson = locale === "ru-RU";
        await expect(page.locator(".intro h1")).toHaveText(englishLesson ? "Закажите кофе на английском" : "Order a coffee in Russian");
        await expect(page.locator(".tray .chip")).toHaveText(englishLesson
          ? ["a coffee", "Hello!", "please", "Can I get"]
          : ["кофе", "Привет!", "пожалуйста", "Можно"]);
        await expect(page.locator(".chip").first()).toHaveAttribute("lang", englishLesson ? "en" : "ru");
        for (const s of [0, 1.6, 2.9, 4, 5.2, 6.7, 8.2, 9.2]) { await at(page, s); await page.waitForTimeout(120); }
        expect(await page.evaluate(async () => {
          const lang = await import(new URL("js/lang.js", location.href).href);
          return { missing: lang.missing(), sideways: document.documentElement.scrollWidth - innerWidth };
        })).toEqual({ missing: [], sideways: 0 });
        expect(problems).toEqual([]);
      });
    });
  }
}

test("Lumingo town: words are picked up on the way and given back on the way home", async ({ page }) => {
  await open(page);
  for (const [s, n] of [[0, 0], [1.8, 1], [3, 2], [4.2, 3], [5.4, 4], [1.8, 1]]) { await at(page, s); await expect(page.locator(".chip.got")).toHaveCount(n); }
});

test("Lumingo town: a wrong order gets a hint and goes back, a right one brings the coffee", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7);
  await order(page, ["cafe", "hola", "favor", "quisiera"]);
  await expect(page.locator(".order")).not.toHaveClass(/done/);
  await expect(page.locator(".line .chip")).toHaveCount(0);
  await order(page, ["hola", "favor", "quisiera", "cafe"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  await expect(page.locator(".chip:enabled")).toHaveCount(0);
});

test("Lumingo town: the minutes of a day decide if the bridge is enough", async ({ page }) => {
  await open(page); await at(page, 8.6);
  const sum = async (m: string) => { await page.locator("#m").fill(m); return [await page.locator(".sum b").textContent(), await page.locator(".verdict").textContent()]; };
  const short = await sum("25"), tight = await sum("40"), enough = await sum("50");
  expect([short[0], tight[0], enough[0]]).toEqual(["98", "157", "196"]);
  expect(new Set([short[1], tight[1], enough[1]]).size).toBe(3);
});

test("Lumingo town works without WebGL and without motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, self, args) => (args[0] === "webgl2" ? null : Reflect.apply(f, self, args)) }); });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await open(page); await expect(page.locator(".town")).toHaveClass(/plain/);
  await at(page, 1.7);
  await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});
