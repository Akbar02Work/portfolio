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
  test(`Creative keyboard route in both directions on /${path}`, async ({ page }) => {
    const stops = path
      ? [".story .transcript summary", ".story .hear", ".story .gh", ".pl.a", ".pl.b", ...Array.from({ length: 9 }, (_, i) => `.sws button:nth-child(${i + 1})`), ".disc"]
      : Array.from({ length: 5 }, (_, i) => [`footer li:nth-child(${i + 1}) .main`, `footer li:nth-child(${i + 1}) .cp`]).flat();
    await page.goto(`/creative/${path}`);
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
  });
}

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
  const burger = page.locator(".nav .burger");
  await burger.click();
  await page.locator(".m-contact button").click();
  await expect(page.locator("dialog.menu")).toBeHidden();
  await expect(dialog.locator(".x")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(burger).toBeFocused();
});

test("Creative keeps keyboard focus when clipboard access fails", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
    document.execCommand = () => false;
  });
  await page.goto("/creative/en");
  await page.locator(".nav [data-contact]").press("Enter");
  const button = page.locator("dialog.ct .cp").last();
  await button.press("Enter");
  await expect(page.locator("dialog.ct [role=status]")).toContainText("https://github.com/");
  await expect(button).toBeFocused();
});

test("Creative transcript matches the spoken example, even without scripts", async ({ page, browser }) => {
  const fallback = await browser.newPage({ javaScriptEnabled: false });
  const check = async (target: Page, sample: string[], locale: string) => {
    await target.locator(".transcript summary").click();
    await expect(target.locator(".transcript p:visible")).toHaveText(sample);
    await expect(target.locator(".transcript div:visible")).toHaveAttribute("lang", locale);
    await expect(target.locator(".say.main, .dk").first()).toHaveAttribute("aria-hidden", "true");
  };
  try {
    for (const [locale, path] of [["ru", "/creative/voicenotes"], ["en", "/creative/voicenotes/en"]]) {
      await page.goto("/creative/voicenotes");
      await page.evaluate((lang) => localStorage.setItem("locale", lang), locale);
      await page.goto(path);
      const sample = await page.evaluate(async () => {
        const { STORY } = await import(new URL("app.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
        const kept = (STORY.words as string[][]).filter((w) => w[2] === "k").map((w) => w[3] ?? w[0]);
        return [STORY.raw, kept.join(" ")];
      });
      await check(page, sample, locale);
      await page.keyboard.press("Escape");
      await expect(page.locator(".transcript")).not.toHaveAttribute("open");
      await fallback.goto(new URL(path, page.url()).href);
      await check(fallback, sample, locale);
    }
  } finally { await fallback.close(); }
});
