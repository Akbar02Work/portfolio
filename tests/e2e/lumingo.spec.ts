import { expect, resizeAndSettle, test, type Page } from "./fixtures";

/** Puts the page at `s` screens of the walk through the town. */
const at = (page: Page, s: number) => page.evaluate((v) => {
  const town = document.querySelector<HTMLElement>(".town")!;
  scrollTo({ top: (v / 9.2) * (town.offsetHeight - innerHeight), behavior: "instant" });
}, s);
const ready = (page: Page) => expect(page.locator(".town")).toHaveClass(/ready|plain/);
const open = async (page: Page) => { await page.goto("/creative/lumingo"); await ready(page); };
const order = async (page: Page, words: string[]) => {
  await expect(page.locator(".tray")).toBeInViewport({ ratio: 1 }); // the pocket slides in; a click before that would scroll the page away from the cafe
  for (const w of words) {
    // a click on a word still in flight is retried by Playwright with a scroll, which leaves the cafe
    const chip = page.locator(`.order.open .tray .chip[data-w=${w}]`);
    await expect(chip).toBeEnabled();
    await expect.poll(() => chip.evaluate((el) => el.getAnimations().some((a) =>
      a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity,
    ))).toBe(false);
    await chip.click();
  }
};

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

test("Lumingo town: what was right at the start stays in the order, only the rest goes back", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7);
  await order(page, ["hola", "cafe", "quisiera", "favor"]);
  await expect(page.locator(".tell")).toHaveText("Good start. “Можно” comes next.");
  await expect(page.locator(".line .chip")).toHaveText(["Здравствуйте!"]);
  await order(page, ["quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

test("Lumingo town remembers its guest: the coffee, the bridge and the next task", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await expect(page.locator(".intro .next")).toBeHidden();
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  await at(page, 8.8); await page.locator("#m").fill("45");
  await at(page, 0); await page.reload(); await ready(page);
  await expect(page.locator(".intro h1")).toHaveText("Your coffee is on the table");
  await expect(page.locator(".intro .next")).toHaveAttribute("href", "https://www.lumingo.me/en");
  await expect(page.locator("#m")).toHaveValue("45");
  await at(page, 6.7);
  await expect(page.locator(".line .chip")).toHaveCount(4);
  // The saved chips exist before the card slides in. Clicking offscreen makes
  // Playwright scroll the sticky scene past the cafe and disables the tray.
  await expect(page.locator(".ask.on")).toHaveCSS("transform", "none");
  await expect(page.locator(".again")).toBeInViewport({ ratio: 1 });
  await page.locator(".again").click();
  await expect(page.locator(".order")).not.toHaveClass(/done/);
  await expect(page.locator(".tray .chip:enabled")).toHaveCount(4);
  await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

/** Puts the pinned scene `n` of "Take a look inside the app" on the screen, 0 is its title. */
const scene = async (page: Page, n: number) => {
  await page.locator(".show.live").waitFor({ state: "attached" });
  await page.evaluate((k) => { const el = document.querySelector<HTMLElement>(".show")!, room = el.offsetHeight - innerHeight, { scene } = el as unknown as { scene: { to: (n: number) => number } }; scrollTo({ top: el.offsetTop + room * scene.to(k), behavior: "instant" }); }, n);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", String(n));
  if (n) await expect(page.locator(".show .demo li").nth(n - 1)).toHaveCSS("opacity", "1"); // its words have come in
};

test("Lumingo town: the minutes of a day decide if the bridge is enough", async ({ page }) => {
  await open(page); await at(page, 8.6);
  const sum = async (m: string) => { await page.locator("#m").fill(m); return [await page.locator(".sum b").textContent(), (await page.locator(".verdict").textContent())!.trim()]; };
  const short = await sum("25"), closer = await sum("30"), enough = await sum("40"), more = await sum("50");
  expect([short[0], closer[0], enough[0], more[0]]).toEqual(["130", "156", "209", "261"]);
  expect([short[1], closer[1], enough[1], more[1]]).toEqual(["50 hours short. Study 35 minutes a day and you will make it", "24 hours short. Study 35 minutes a day and you will make it", "Your hours add up to B1", "Your hours add up to B1"]);
});

test("Lumingo town works without WebGL and without motion", { tag: "@compat" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, self, args) => (args[0] === "webgl2" ? null : Reflect.apply(f, self, args)) }); });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await open(page); await expect(page.locator(".town")).toHaveClass(/plain/);
  await at(page, 1.7);
  await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
  await expect.poll(() => page.locator(".still").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

test("Lumingo app isolates a failed texture and offers the app if both images fail", async ({ page }) => {
  await page.route(/lumingo-[12](-en)?\.webp$/, (route) => route.abort());
  await page.route(/lumingo-1-m(-en)?\.webp$/, (route) => route.abort());
  await open(page);
  await scene(page, 2);
  const spare = page.locator(".show .spare"), lap = page.locator(".lap");
  await expect(spare).toBeInViewport();
  await expect(spare).toHaveAttribute("src", /lumingo-2-m(-en)?\.webp$/);
  await expect.poll(() => spare.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(lap).toBeHidden();
  await expect(lap).not.toHaveAttribute("data-ready", "");
  await scene(page, 1);
  await expect(page.locator(".show .retry")).toBeInViewport();
  await expect(page.locator(".show .retry")).toHaveAttribute("href", (await page.locator(".where .go").getAttribute("href"))!);
  await scene(page, 3);
  await expect(lap).toHaveAttribute("data-view", "3");
  await expect(lap).toBeVisible();
  await expect(spare).toBeHidden();
  await expect(page.locator(".show .retry")).toBeHidden();
});

test("Lumingo app ignores a delayed screen and switches devices on the same step", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => { release = done; });
  await page.route(/lumingo-2(-en)?\.webp$/, async (route) => { await gate; await route.continue(); });
  await open(page);
  await scene(page, 2);
  await expect(page.locator(".show .spare")).toBeInViewport();
  await scene(page, 3);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "3");
  const loaded = page.waitForResponse(/lumingo-2(-en)?\.webp$/);
  release();
  await loaded;
  await resizeAndSettle(page, 390, 844);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", "3");
  await expect(page.locator(".fr > img.on")).toHaveAttribute("src", /lumingo-3-m(-en)?\.webp$/);
  await resizeAndSettle(page, 1280, 800);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "3");
  await scene(page, 2);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "2");
});

// An in-flight preload can miss the old release, or the worker can start after it was removed.
for (const missing of [["town.js"], ["town-work.js", "town-build.js"]]) {
  test(`a tab opened before a release keeps the lesson without ${missing.join(" and ")}`, async ({ page }) => {
    const gone = new Set<string>();
    await page.route(/\/assets\/creative-[0-9a-f]{10}\/js\/town[\w-]*\.js$/, (route) => {
      const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
      if (!missing.includes(name)) return route.continue();
      gone.add(name);
      return route.fulfill({ status: 404, contentType: "text/html", body: "Not found" });
    });
    await page.addInitScript(() => localStorage.setItem("locale", "ru"));
    await open(page);
    await expect(page.locator(".town")).toHaveClass(/plain/);
    expect([...gone].sort()).toEqual([...missing].sort());
    await at(page, 1.7);
    await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
    await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
    await expect(page.locator(".order")).toHaveClass(/done/);
  });
}
