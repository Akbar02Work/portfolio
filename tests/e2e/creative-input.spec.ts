import { expect, test, type Page } from "./fixtures";

async function visibleFocus(page: Page, selector: string) {
  const active = page.locator(selector);
  await expect(active).toBeFocused();
  await expect.poll(() => active.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    let opacity = 1;
    for (let node: Element | null = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    return opacity > 0.9 && x >= 0 && x < innerWidth && y >= 0 && y < innerHeight && el.contains(document.elementFromPoint(x, y));
  }), { message: selector }).toBe(true);
}

for (const path of ["", "voicenotes"]) {
  test(`Creative keyboard route in both directions before and after Back on /${path}`, async ({ page }) => {
    const stops = path
      ? [".story .transcript summary", ".story .hear", ".story .gh", ".pl.a", ".pl.b", ...Array.from({ length: 9 }, (_, i) => `.sws button:nth-child(${i + 1})`), ".disc"]
      : Array.from({ length: 5 }, (_, i) => [`footer li:nth-child(${i + 1}) .main`, `footer li:nth-child(${i + 1}) .cp`]).flat();
    await page.goto(`/creative/${path}`);
    for (const back of [false, true]) {
      if (back) { await page.goto("/creative/lumingo"); await page.goBack(); }
      await expect(page.locator(path ? ".story" : "footer")).toHaveAttribute("data-ready", "");
      await page.locator(path ? ".nav .theme" : ".bio .q").last().focus();
      for (const stop of stops) {
        await page.keyboard.press("Tab");
        await visibleFocus(page, stop);
      }
      await page.keyboard.press("Tab");
      await expect(page.locator(stops.at(-1)!)).not.toBeFocused();
      for (const stop of stops.toReversed()) {
        await page.keyboard.press("Shift+Tab");
        await visibleFocus(page, stop);
      }
      await page.keyboard.press("Shift+Tab");
      await expect(page.locator(stops[0])).not.toBeFocused();
    }
  });
}

test("Creative menu commits About once across resize and withdraws it on explicit Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");
  const burger = page.locator(".nav .burger"), about = page.locator(".m-about a");
  await page.locator('.nav a[href="#about"]').evaluate((el) => {
    let calls = 0;
    el.addEventListener("click", () => { document.documentElement.dataset.calls = String(++calls); });
  });
  await burger.click();
  await about.click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
  await expect(page.locator("html")).not.toHaveAttribute("data-calls");
  await burger.click();
  await about.click();
  await page.waitForTimeout(70);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator("html")).toHaveAttribute("data-calls", "1");
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  await expect(page.locator(".nav .aka")).toBeFocused();
});

test("Creative contacts return focus after Enter, Space and a menu handoff", async ({ page }) => {
  await page.goto("/creative/");
  const dialog = page.locator("dialog.ct"), trigger = page.locator(".nav [data-contact]");
  for (const key of ["Enter", "Space"]) {
    await trigger.press(key);
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.addEventListener("overlaychange", () => {
      const root = document.documentElement;
      root.dataset.events = (root.dataset.events ?? "") + Number(root.hasAttribute("data-overlay"));
    });
  });
  const burger = page.locator(".nav .burger");
  await burger.click();
  await page.locator(".m-contact button").click();
  await expect(page.locator("dialog.menu")).toBeHidden();
  await expect(dialog.locator(".x")).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("data-events", "1");
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
  await expect(page.locator("html")).toHaveAttribute("data-events", "10");
});

for (const locale of ["ru", "en"]) {
  test(`Creative transcript matches the spoken example, even without scripts, ${locale}`, async ({ page, browser }) => {
    await page.addInitScript((lang) => localStorage.setItem("locale", lang), locale);
    const path = "/creative/voicenotes" + (locale === "en" ? "/en" : "");
    await page.goto(path);
    const sample = await page.evaluate(async () => {
      const { STORY } = await import(new URL("app.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
      const kept = (STORY.words as string[][]).filter((w) => w[2] === "k").map((w) => w[3] ?? w[0]);
      return [STORY.raw, kept.join(" ")];
    });
    const check = async (target: Page) => {
      await target.locator(".transcript summary").click();
      await expect(target.locator(".transcript p:visible")).toHaveText(sample);
      await expect(target.locator(".transcript div:visible")).toHaveAttribute("lang", locale);
      await expect(target.locator(".say.main, .dk").first()).toHaveAttribute("aria-hidden", "true");
    };
    await check(page);
    await page.keyboard.press("Escape");
    await expect(page.locator(".transcript")).not.toHaveAttribute("open");
    await expect(page.locator(".nav .lng")).toHaveAccessibleName(/RU EN/);
    const fallback = await browser.newPage({ javaScriptEnabled: false });
    try {
      await fallback.goto(new URL(path, page.url()).href);
      await check(fallback);
    } finally { await fallback.close(); }
  });
}

test("Creative pauses and resumes ring drawing through the entire menu handoff", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype, clear = proto.clearRect;
    let frames = 0;
    proto.clearRect = function (...args) {
      if (this.canvas.closest(".place")) document.documentElement.dataset.clears = String(++frames);
      clear.apply(this, args);
    };
  });
  const count = () => page.evaluate(() => Number(document.documentElement.dataset.clears || 0));
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 6.85, behavior: "instant" }));
  await expect.poll(count).toBeGreaterThan(2);
  await page.locator(".nav .burger").click();
  const stopped = await count();
  await page.locator(".m-contact button").click();
  await expect(page.locator("dialog.menu")).toBeHidden();
  expect(await count()).toBe(stopped);
  await page.keyboard.press("Escape");
  await expect.poll(count).toBeGreaterThan(stopped);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const quiet = await count();
  await page.waitForTimeout(300);
  expect(await count()).toBe(quiet);
});

test("Creative holds the current word and floor on focus and after a manual pause", async ({ page }) => {
  await page.goto("/creative/");
  await page.locator(".hero .auto").click();
  await page.locator(".nav .aka").focus();
  const word = page.locator(".vb");
  const frozen = await word.textContent();
  await page.waitForTimeout(3000);
  await expect(word).toHaveText(frozen!);
  await page.locator(".hero .auto").click();
  await expect(word).not.toHaveText(frozen!);
  await page.goto("/creative/lumingo");
  const plan = page.locator(".plan");
  await plan.scrollIntoViewIfNeeded();
  await page.locator(".floors button").first().focus({ preventScroll: true });
  await page.waitForTimeout(4900);
  await expect(page.locator(".room").first()).toHaveClass(/on/);
  await plan.locator(".auto").click();
  await page.locator(".nav .aka").focus({ preventScroll: true });
  await page.waitForTimeout(4900);
  await expect(page.locator(".room").first()).toHaveClass(/on/);
});

test("Creative cancels a held model when another touch lands elsewhere", async ({ page }) => {
  await page.goto("/creative/voicenotes");
  await page.evaluate(() => scrollTo({ top: innerHeight * 8, behavior: "instant" }));
  const grab = page.locator(".free .grab");
  const { x, y, width, height } = (await grab.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  const captured = () => grab.evaluate((el) => el.hasPointerCapture(1));
  expect(await captured()).toBe(true);
  await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", {
    pointerId: 7, pointerType: "touch", isPrimary: false, bubbles: true,
  })));
  expect(await captured()).toBe(false);
  await page.mouse.up();
});
