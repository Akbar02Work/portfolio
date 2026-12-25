import { expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU" });

/** Keeps the modules of a page on their way until the returned function is called. */
async function hold(page: Page) {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/js/core.js", async (route) => { await pending; await route.continue().catch(() => {}); });
  return release;
}
const boxes = (page: Page, selectors: readonly string[]) => page.evaluate((list) => list.map((s) => {
  const { x, y, width, height } = document.querySelector(s)!.getBoundingClientRect();
  return [x, y, width, height].map(Math.round);
}), selectors);

for (const [path, scene, parts, plain] of [
  ["", ".hero", [".hero", ".hero .man"], ".ab .bio .more"],
  ["voicenotes", ".story", [".story .st", ".story .who h1"], ".story .e1 h2"],
  ["lumingo", ".town", [".town .st", ".town .intro h1"], ".town h2"],
] as const) {
  for (const [address, viewport] of [["/creative/" + path, { width: 1280, height: 800 }], ["/creative/" + (path ? path + "/en" : "en"), { width: 390, height: 844 }]] as const) {
    test(`${address} is painted as its scene from the first frame at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const release = await hold(page);
      try {
        await page.goto(address, { waitUntil: "commit" });
        await expect(page.locator(".nx, .ftr, footer").first()).toBeAttached(); // the whole markup is here, no module has run
        await page.waitForFunction(() => document.styleSheets.length > 1 && document.fonts.size > 0);
        await page.evaluate((list) => Promise.all(list.map((s) => { const el = document.querySelector(s)!; return document.fonts.load(getComputedStyle(el).font, el.textContent!); })), parts);
        await expect(page.locator("html")).toHaveClass(/boot/);
        await expect(page.locator(scene)).not.toHaveAttribute("data-ready");
        const before = await boxes(page, parts);
        release();
        await expect(page.locator(scene)).toHaveAttribute("data-ready", "");
        await expect(page.locator("html")).not.toHaveClass(/boot/);
        const after = await boxes(page, parts);
        before.forEach((box, i) => box.forEach((v, j) => expect(Math.abs(v - after[i][j]), `${parts[i]} ${"x y width height".split(" ")[j]}`).toBeLessThanOrEqual(2)));
      } finally { release(); }
    });
  }

  test(`Creative ${path || "home"} shows its words in three seconds when the modules do not come`, async ({ page }) => {
    const release = await hold(page);
    try {
      await page.goto("/creative/" + path, { waitUntil: "commit" });
      await expect(page.locator(plain).first()).toBeVisible({ timeout: 8000 });
      await expect(page.locator("html")).not.toHaveClass(/boot|wait/);
    } finally { release(); }
  });
}

test("a project comes up whole: only whole pictures move, and the scene starts after they have stopped", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    const opened: number[] = [], context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (args[0] === "webgl2") opened.push(performance.now());
      return context.apply(this, args as Parameters<typeof context>);
    } as typeof context;
    addEventListener("pagereveal", (e) => {
      const { viewTransition } = e as Event & { viewTransition?: ViewTransition };
      if (!viewTransition) return;
      const seen: { part: string; name: string; props: string[] }[] = [];
      viewTransition.ready.then(() => {
        for (const move of document.getAnimations()) {
          const effect = move.effect as KeyframeEffect;
          if (!effect.pseudoElement?.includes("view-transition")) continue;
          const props = new Set(effect.getKeyframes().flatMap((k) => Object.keys(k)));
          for (const own of ["offset", "computedOffset", "easing", "composite"]) props.delete(own);
          seen.push({ part: effect.pseudoElement, name: (move as CSSAnimation).animationName, props: [...props] });
        }
      }, () => {});
      viewTransition.finished.then(() => Object.assign(window, { arrivedAs: { seen, early: opened.length, opened } }));
    });
  });
  await page.goto("/creative/voicenotes");
  test.skip(!await page.evaluate(() => "onpagereveal" in window), "This browser opens the page without a transition.");
  await expect(page.locator(".story[data-ready]")).toBeAttached();
  await page.locator(".nx").scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await page.locator(".nx>a[aria-label]").click();
  await expect(page).toHaveURL(/\/creative\/lumingo$/);
  await page.waitForFunction(() => "arrivedAs" in window);
  const { seen, early } = await page.evaluate(() => (window as unknown as { arrivedAs: { seen: { part: string; name: string; props: string[] }[]; early: number } }).arrivedAs);
  expect(seen.map((m) => m.name)).toEqual(expect.arrayContaining(["project-in", "project-out"]));
  for (const { part, props } of seen.filter((m) => m.part.includes("(root)"))) expect(props, part).toEqual(["transform"]); // a size that changes is laid out on the busy thread
  expect(seen.map((m) => /\((.+)\)/.exec(m.part)![1]).filter((name) => name !== "root" && name !== "project-nav")).toEqual([]);
  expect(early).toBe(0);
  await expect(page.locator(".town")).toHaveClass(/ready|plain/);
});

test("a page translated in the browser keeps the screenshots of the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("locale", "en"));
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/creative/", "/creative/voicenotes"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("body")).not.toHaveAttribute("lang");
    const light = await page.locator('img[data-screen*="-light."]').evaluateAll((all) => all.map((img) => img.getAttribute("src")).filter((src) => !src?.includes("-dark.")));
    expect(light, path).toEqual([]);
  }
});

test("the English pages are written in English before any script", async ({ request }) => {
  for (const path of ["/creative/en", "/creative/voicenotes/en", "/creative/lumingo/en"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain('<html lang="en"');
    expect(html, path).not.toMatch(/<body[^>]*\slang=/);
    const title = /<title>([^<]+)<\/title>/.exec(html)![1], heading = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1];
    expect(title + heading, path).not.toMatch(/[а-яё]/i);
  }
});

test("a machine that was too slow for the town gets its pictures for the rest of the visit", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("town-pictures", "1"));
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town")).toHaveClass(/plain/);
  await expect(page.locator(".town .still")).toBeVisible();
  await expect(page.locator(".town canvas")).toBeHidden();
  await page.locator(".town").evaluate((el) => scrollTo({ top: (6.7 / 9.2) * ((el as HTMLElement).offsetHeight - innerHeight), behavior: "instant" }));
  await expect(page.locator(".town .still")).toHaveAttribute("data-scene", "luz");
  await expect(page.locator(".tray .chip").first()).toBeEnabled();
});

test("the town rests when nobody has touched the page for a minute and wakes with the first touch", async ({ page }) => {
  await page.addInitScript(() => {
    let frames = 0;
    const draw = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) { frames++; draw.apply(this, args); };
    Object.assign(window, { drawn: () => frames });
  });
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town")).toHaveClass(/ready/);
  const drawn = () => page.evaluate(() => (window as unknown as { drawn: () => number }).drawn());
  await page.clock.fastForward(61_000);
  await page.waitForTimeout(500);
  const still = await drawn();
  await page.waitForTimeout(700);
  expect(await drawn()).toBe(still);
  await page.mouse.move(500, 400);
  await expect.poll(drawn).toBeGreaterThan(still);
});

for (const path of ["/creative/", "/creative/en"]) test(`the name on the cover waits for its font and is never shown whole before it grows: ${path}`, async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/fonts/sofia*", async (route) => { await pending; await route.continue().catch(() => {}); });
  // The English text may come after the page has been read: the cover waits for it as well.
  await page.route("**/js/en.js", async (route) => { await new Promise((resolve) => setTimeout(resolve, 300)); await route.continue().catch(() => {}); });
  try {
    await page.goto(path, { waitUntil: "commit" });
    await expect(page.locator("footer[data-ready]")).toBeAttached(); // the modules have run, only the font is missing
    await expect.poll(() => page.evaluate(() => document.readyState)).not.toBe("loading");
    await expect(page.locator(".hero")).not.toHaveAttribute("data-ready");
    await expect(page.locator(".word")).toBeHidden();
    release();
    await expect(page.locator(".hero")).toHaveAttribute("data-ready", "");
    await expect(page.locator("html")).not.toHaveClass(/boot/);
    await expect(page.locator(".word span").first()).toBeVisible();
  } finally { release(); }
});

/** A tab in the background: it says so and decodes no pictures until it is opened. */
async function background(page: Page) {
  await page.addInitScript(() => {
    let hidden = true;
    const waiting: (() => void)[] = [], decode = HTMLImageElement.prototype.decode;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    Object.defineProperty(document, "visibilityState", { get: () => (hidden ? "hidden" : "visible") });
    HTMLImageElement.prototype.decode = async function () { if (hidden) await new Promise<void>((resolve) => { waiting.push(resolve); }); return decode.call(this); };
    Object.assign(window, { look: (decodes: boolean) => { hidden = false; document.dispatchEvent(new Event("visibilitychange")); if (decodes) for (const go of waiting.splice(0)) go(); } });
  });
  await page.clock.install();
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town[data-ready]")).toBeAttached();
  await page.clock.fastForward(20_000);
  await expect(page.locator(".town")).not.toHaveClass(/ready|plain/);
  return (decodes: boolean) => page.evaluate((d) => (window as unknown as { look: (d: boolean) => void }).look(d), decodes);
}

test("a town opened in a background tab comes alive when the tab is looked at", async ({ page }) => {
  const look = await background(page);
  await look(true);
  await expect(page.locator(".town")).toHaveClass(/ready/);
  await page.clock.fastForward(9_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
});

test("a town that does not come gives way to pictures eight seconds after the tab is looked at", async ({ page }) => {
  const look = await background(page);
  await look(false);
  await page.clock.fastForward(7_000);
  await expect(page.locator(".town")).not.toHaveClass(/plain/);
  await page.clock.fastForward(1_500);
  await expect(page.locator(".town")).toHaveClass(/plain/);
});
