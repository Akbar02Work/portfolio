import { expect, resizeAndSettle, test, type Page } from "./fixtures";

/** Puts the page at `s` screens of the walk through the town. */
const at = (page: Page, s: number) => page.evaluate((v) => {
  const town = document.querySelector<HTMLElement>(".town")!;
  scrollTo({ top: (v / 9.2) * (town.offsetHeight - innerHeight), behavior: "instant" });
}, s);
const ready = (page: Page) => expect(page.locator(".town")).toHaveClass(/ready|plain/);
const open = async (page: Page) => { await page.goto("/creative/lumingo"); await ready(page); };
/** The lesson is the same without the 3D town and without motion, where a click never waits for a slow renderer. */
const plain = async (page: Page) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, self, args) => (args[0] === "webgl2" ? null : Reflect.apply(f, self, args)) }); });
};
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

test("Lumingo town accepts each language's coffee orders and keeps a correct prefix after a mistake", async ({ page }) => {
  await plain(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.removeItem("lumingo-town"));
  await open(page); await at(page, 6.7);
  await order(page, ["hola", "cafe", "quisiera", "favor"]);
  await expect(page.locator(".tell")).toHaveText("Good start. “Можно” comes next.");
  await expect(page.locator(".line .chip")).toHaveText(["Здравствуйте!"]);
  await order(page, ["quisiera", "favor", "cafe"]); // Russian allows more than one order
  await expect(page.locator(".order")).toHaveClass(/done/);

  const permutations = (words: string[]): string[][] => words.length === 0 ? [[]] :
    words.flatMap((w) => permutations(words.filter((other) => other !== w)).map((tail) => [w, ...tail]));
  const basic = ["hola", "quisiera", "cafe", "favor"];
  for (const lang of ["en", "ru"]) {
    const accepted = lang === "en" ? [basic, ["hola", "favor", "quisiera", "cafe"], ["hola", "quisiera", "favor", "cafe"]] : [basic];
    const wrong = permutations(basic).filter((words) => !accepted.some((v) => v.join() === words.join()));
    for (const phrase of accepted) {
      await page.goto("/creative/lumingo?lang=" + lang); await ready(page); await at(page, 6.7);
      const card = page.locator(".order.open");
      await expect(card.locator(".tray .chip:enabled")).toHaveCount(4);
      if (phrase === basic) {
        // Take the words back by hand before the automatic correction. No timer to race.
        const mistakes = await card.evaluate((el, attempts) => attempts.map((words) => {
          for (const word of words) el.querySelector<HTMLButtonElement>(`.tray .chip[data-w=${word}]`)!.click();
          const valid = el.classList.contains("done"), line = el.querySelectorAll<HTMLButtonElement>(".line .chip");
          for (const chip of line) chip.click();
          return valid || line.length !== 4 ? words.join(" ") : null;
        }).filter(Boolean), wrong);
        expect(mistakes, lang).toEqual([]);
      }
      await order(page, phrase);
      await expect(page.locator(".order"), `${lang}: ${phrase}`).toHaveClass(/done/);
    }
  }
});

test("Lumingo town remembers its guest: the coffee, the bridge and the next task", async ({ page }) => {
  await plain(page);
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
  await page.locator(".again").press("Enter");
  await expect(page.locator(".order")).not.toHaveClass(/done/);
  await expect(page.locator(".tray .chip:enabled")).toHaveCount(4);
  await expect(page.locator(".tray .chip").first()).toBeFocused();
});

/** Puts the pinned scene `n` of "Take a look inside the app" on the screen (1–6). */
const scene = async (page: Page, n: number) => {
  await page.locator(".show.live").waitFor({ state: "attached" });
  await page.evaluate((k) => { const el = document.querySelector<HTMLElement>(".show")!, room = el.offsetHeight - innerHeight, { scene } = el as unknown as { scene: { to: (n: number) => number } }; scrollTo({ top: el.offsetTop + room * scene.to(k), behavior: "instant" }); }, n);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", String(n));
  await expect(page.locator(".show .demo li").nth(n - 1)).toHaveCSS("opacity", "1"); // its words have come in
};

test("Lumingo app: every scene fits on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem("locale", "ru")); // the longer words
  await open(page);
  for (let n = 1; n <= 6; n++) {
    await scene(page, n);
    await expect(page.locator(".show .fr > img.on")).toHaveAttribute("src", new RegExp(`lumingo-${n}-m\\.webp$`));
    await expect(page.locator(".show .demo li").nth(n - 1)).toBeInViewport({ ratio: 0.99 });
  }
});

test("Lumingo house: a floor opens by its name or its room, one at a time", async ({ page }) => {
  await open(page);
  const names = page.locator(".floors button"), rooms = page.locator(".room");
  await expect(names).toHaveCount(5); await expect(rooms).toHaveCount(5);
  await names.nth(3).click();
  await expect(rooms.nth(3)).toHaveClass(/on/);
  await rooms.nth(1).click();
  await expect(names.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".floors [aria-expanded=true]")).toHaveCount(1);
  await expect(page.locator(".room.on")).toHaveCount(1);
});

test("Lumingo town: the minutes of a day decide if the bridge is enough", async ({ page }) => {
  await plain(page);
  await open(page); await at(page, 8.6);
  const range = page.locator("#m");
  const minutes = Array.from({ length: 11 }, (_, i) => 10 + 5 * i);
  for (const m of [...minutes, ...minutes.slice(0, -1).reverse()]) {
    await range.fill(String(m));
    const hours = Math.round(m * 365 / 70); // six days per week
    const verdict = m >= 35 ? "Your hours add up to B1" : `${180 - hours} hours short. Study 35 minutes a day and you will make it`;
    await expect(page.locator(".sum b")).toHaveText(String(hours));
    await expect(page.locator(".verdict")).toHaveText(verdict);
    await expect(range).toHaveAttribute("aria-valuetext", `${m} minutes a day, ${hours} hours in a year. ${verdict}`);
  }
});

test("Lumingo town works without WebGL and without motion", { tag: "@compat" }, async ({ page }) => {
  await plain(page);
  const meshes: string[] = [];
  page.on("request", (req) => { if (/\/town-(work|build)\.js$/.test(req.url())) meshes.push(req.url()); });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await open(page); await expect(page.locator(".town")).toHaveClass(/plain/);
  await at(page, 1.7);
  await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
  await expect.poll(() => page.locator(".still").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  expect(meshes).toEqual([]);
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
  release();
  await page.waitForTimeout(200); // the place is written down 120 ms after the last scroll (public/door/place.js)
  await resizeAndSettle(page, 390, 844);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", "3");
  await expect(page.locator(".fr > img.on")).toHaveAttribute("src", /lumingo-3-m(-en)?\.webp$/);
  await resizeAndSettle(page, 1280, 800);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "3");
  await scene(page, 2);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "2");
});

test("Lumingo keeps a capped 3D town but switches to pictures if scrolling later stalls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.clock.install();
  await open(page);
  const town = page.locator(".town");
  await expect(town).toHaveClass(/ready/);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  // Drive the same walk at a stable 30 Hz, then at 10 Hz regardless of the test GPU.
  const walk = async (interval: number) => {
    for (let i = 0; i < 44; i++) {
      await page.evaluate(() => {
        scrollBy({ top: 12, behavior: "instant" });
        dispatchEvent(new Event("scroll"));
      });
      await page.clock.fastForward(interval);
    }
  };
  await walk(33);
  await expect(town).toHaveClass(/ready/);
  await walk(100);
  await expect(town).toHaveClass(/plain/);
  await expect(town.locator(".still")).toBeVisible();
});

test("Lumingo restores the town once and the laptop at the current step", async ({ page }) => {
  await open(page);
  const town = page.locator(".town"), lap = page.locator(".lap");
  const lose = async (selector: string) => {
    const ext = await page.locator(selector).evaluateHandle((cv: HTMLCanvasElement) =>
      cv.getContext("webgl2")!.getExtension("WEBGL_lose_context")!);
    await ext.evaluate((e) => e.loseContext());
    return () => ext.evaluate((e) => e.restoreContext());
  };
  await expect(town).toHaveClass(/ready/);
  await at(page, 1.65);
  const resume = await lose(".town canvas");
  await expect(town.locator(".still")).toHaveAttribute("data-scene", "hola");
  await resume();
  await expect(town).toHaveClass(/ready/);
  await expect(town.locator(".still")).toHaveCount(0);
  const again = await lose(".town canvas");
  await expect(town).toHaveClass(/plain/);
  await again();
  await at(page, 2.9);
  await expect(town.locator(".still")).toHaveAttribute("data-scene", "quisiera");
  await scene(page, 2);
  await expect(lap).toHaveAttribute("data-view", "2");
  const restore = await lose(".lap");
  await expect(page.locator(".show .spare")).toBeInViewport();
  await scene(page, 3);
  await expect(page.locator(".show .spare")).toHaveAttribute("src", /lumingo-3-m(-en)?\.webp$/);
  await restore();
  await expect(lap).toHaveAttribute("data-view", "3");
  await expect(lap).toBeVisible();
  await expect(page.locator(".show .spare")).toBeHidden();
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
    await at(page, 6.7);
    // By keyboard: the focus follows each word into the order.
    for (const id of ["hola", "quisiera", "cafe", "favor"]) {
      const word = page.locator(`.tray .chip[data-w=${id}]`);
      await expect(word).toBeEnabled();
      await word.press("Enter");
      if (id !== "favor") await expect(page.locator(`.line .chip[data-w=${id}]`)).toBeFocused();
    }
    await expect(page.locator(".order")).toHaveClass(/done/);
    await expect(page.locator(".ask h2")).toBeFocused();
  });
}
