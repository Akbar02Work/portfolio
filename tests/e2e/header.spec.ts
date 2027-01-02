import { expect, test, type Page } from "./fixtures";

test("the header fits both languages and scales with the cover on large desktops", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/ru", "/creative/en", "/creative/"]) {
    await page.goto(path);
    await page.evaluate((l) => localStorage.setItem("locale", l), path === "/ru" || path === "/creative/" ? "ru" : "en");
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 920, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect.poll(() => page.evaluate(() => {
        const header = document.querySelector(".nav, .site-navbar-row")!;
        const outside = [...header.querySelectorAll("a, button")].map((el) => el.getBoundingClientRect()).some((r) => r.width && (r.left < 0 || r.right > innerWidth));
        return { sideways: document.documentElement.scrollWidth > innerWidth, outside };
      }), { message: `${path} at ${width}px` }).toEqual({ sideways: false, outside: false });
    }

    if (path === "/ru" || path === "/creative/") {
      const cover = () => page.evaluate(() => {
        const header = document.querySelector(".nav, .site-navbar-row")!;
        const logo = document.querySelector(".aka, .site-navbar-row > a")!.getBoundingClientRect();
        const portrait = document.querySelector("main picture img")!.getBoundingClientRect();
        const outside = [...header.querySelectorAll("a, button")].map((el) => el.getBoundingClientRect()).some((r) => r.width && (r.left < 0 || r.right > innerWidth));
        return { span: innerWidth - 2 * logo.left, portrait: portrait.width, sideways: document.documentElement.scrollWidth > innerWidth, outside };
      });
      await page.setViewportSize({ width: 1440, height: 900 });
      const laptop = await cover();
      await page.setViewportSize({ width: 2560, height: 1440 });
      const desktop = await cover();
      expect(desktop.sideways).toBe(false);
      expect(desktop.outside).toBe(false);
      expect(desktop.span).toBeGreaterThan(laptop.span);
      expect(desktop.portrait).toBeGreaterThan(laptop.portrait);
      await expect(page.locator("main a[download]").first()).toBeInViewport({ ratio: 1 });
      if (path === "/ru") {
        await page.setViewportSize({ width: 1710, height: 1050 });
        await expect(page.locator("section.marquee")).toBeInViewport({ ratio: 1 });
      }
    }
  }
});

test("Escape closes one layer of the phone menu and hands focus back to its opener", { tag: "@compat" }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Open menu" });
  const menu = page.getByRole("dialog", { name: "Menu" });
  const theme = menu.getByRole("button", { name: "Select theme" });
  for (const key of ["ArrowDown", "ArrowUp"]) {
    await trigger.press("Enter");
    await expect(menu.getByRole("link", { name: "Creative" })).toHaveAttribute("href", /creative\/en$/); // the only way there in the header of a phone
    await theme.press(key);
    await expect(menu.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(theme).toBeFocused();
    await expect(menu.getByRole("menu")).toBeHidden();

    if (key === "ArrowUp") {
      await menu.getByRole("button", { name: "Contact" }).press("Enter");
      const contacts = page.getByRole("dialog", { name: "Let’s talk" });
      await expect(contacts.getByRole("link", { name: "Copy Telegram link" })).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("the version switch leads both ways and keeps the language", { tag: "@compat" }, async ({ browser }) => {
  // The browser is English, the visitor reads Russian by address only: nothing is stored yet.
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto("/ru");
  await page.getByRole("group", { name: "Версия сайта" }).getByRole("link", { name: "Креатив" }).click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).not.toHaveClass(/door/); // the transition has let the page go
  await page.getByRole("group", { name: "Версия сайта" }).getByRole("link", { name: "Бизнес" }).click();
  await expect(page).toHaveURL(/\/ru$/);
  await context.close();

  // The other way round: a Russian browser that chose English inside Creative.
  const russian = await browser.newContext({ locale: "ru-RU", viewport: { width: 1280, height: 800 } });
  const other = await russian.newPage();
  await other.goto("/creative/voicenotes");
  await other.locator(".nav .lng").click();
  await expect(other.locator("html")).toHaveAttribute("lang", "en");
  await other.getByRole("group", { name: "Site version" }).getByRole("link", { name: "Business" }).click();
  await expect(other).toHaveURL(/:\d+\/projects\/voicenotes$/);
  await expect(other.locator("html")).toHaveAttribute("lang", "en");
  await russian.close();
});

const pickTheme = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Выбрать тему" }).click();
  await page.getByRole("group", { name: "Выбрать тему" }).getByRole("button", { name }).click();
};

test("the theme of Creative turns the app dark and is shared with Business", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await page.goto("/creative/voicenotes");
  const app = () => page.evaluate(() => getComputedStyle(document.querySelector(".fr")!).backgroundColor);
  expect(await app()).toBe("rgb(255, 249, 243)");
  await pickTheme(page, "Тёмная");
  await expect.poll(app).toBe("rgb(26, 18, 23)");
  await expect(page.locator("img[data-screen]").first()).toHaveAttribute("src", /ru\/screen-06-dark\.webp$/);
  await page.goto("/ru");
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("Creative follows the system until a theme is chosen, and again when asked to", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/creative/");
  const html = page.locator("html"), dark = () => html.evaluate((el) => (el as HTMLElement).dataset.theme === "dark");
  expect(await dark()).toBe(true);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(dark).toBe(false);
  await pickTheme(page, "Тёмная");
  await expect.poll(dark).toBe(true);
  await pickTheme(page, "Системная");
  await expect.poll(dark).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem("theme-mode"))).toBe("system");
  await page.reload();
  expect(await dark()).toBe(false);
});

/** Pairs of a text and the ground under it whose contrast is below WCAG AA for body text. */
const weak = (page: Page, pairs: string[][]) => page.evaluate((pairs) => {
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const light = (color: string) => {
    probe.fillStyle = color; probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...probe.getImageData(0, 0, 1, 1).data].map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const css = (selector: string) => getComputedStyle(document.querySelector(selector)!);
  return pairs.map(([text, ground = text]) => {
    // the cover of the first page is painted with a variable, not with a background colour
    const x = light(css(text).color), y = light(ground === ".hero" ? css("html").getPropertyValue("--hero") : css(ground).backgroundColor);
    return { text, ratio: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) };
  }).filter(({ ratio }) => ratio < 4.5);
}, pairs);

for (const [path, pairs] of [
  ["", [[".job", ".hero"], [".vn .cap p", ".vn"], [".vn .btn"], [".lu .cap p", ".lu"], [".lu .btn"], [".cards>li:nth-child(1) p", ".cards>li:nth-child(1)"], [".cards>li:nth-child(2) p", ".cards>li:nth-child(2)"], [".cards>li:nth-child(3) p", ".cards>li:nth-child(3)"], [".bio p", ".ab"], [".q", ".ab"], ...[1, 2, 3, 4, 5].map((i) => [`footer .rows li:nth-child(${i}) .hd`, `footer .rows li:nth-child(${i})`])]],
  ["voicenotes", [[".say.main", ".story"], [".who h1", ".story"], [".e1 h2", ".story"], [".e2 p", ".story"], [".gh"], [".steps h2", ".cream"], [".steps p", ".cream"], [".pl.a .t", ".hf.a"], [".pl.b .t", ".hf.b"], [".fc"], [".tint h2", ".paint"], [".tint p", ".paint"], [".wm", ".fin"], [".in h2", ".in"], [".tell p", ".in"], [".nx .lb", ".nx"], [".ftr"]]],
  ["lumingo", [[".card h2", ".card"], [".card p", ".card"], [".sum b", ".mins"], [".verdict span", ".mins"], [".where h2", ".where"], [".where p", ".where"], [".btn.go"], [".floors h2", ".inner"], [".floors p", ".inner"], [".floors li.on"], [".floors li:not(.on) button", ".inner"], [".ftr"]]],
] as [string, string[][]][]) {
  test(`the dark theme keeps the text readable on /creative/${path}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await page.goto(`/creative/${path}`);
    await expect(page.locator("footer").last()).toBeAttached();
    expect(await weak(page, pairs)).toEqual([]);
    for (const swatch of await page.locator(".sws button").all()) { // Voice Notes repaints itself in nine accents
      await swatch.evaluate((el: HTMLElement) => el.click());
      expect(await weak(page, pairs), (await swatch.getAttribute("aria-label"))!).toEqual([]);
    }
  });
}

test.describe("the phone menu of Creative", () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: "ru-RU" });
  const openMenu = async (page: Page, path = "") => {
    await page.goto(`/creative/${path}`);
    await page.getByRole("button", { name: "Открыть меню" }).click();
    const menu = page.getByRole("dialog", { name: "Меню" });
    await expect(menu).toBeVisible();
    return menu;
  };

  test("holds the projects, About, the contacts, the language, the theme and the other version", async ({ page }) => {
    const menu = await openMenu(page);
    await expect(menu.getByRole("link", { name: "Бизнес" })).toHaveAttribute("href", "../ru");
    await expect(menu.getByRole("link", { name: "Lumingo" })).toHaveCount(0); // folded: neither seen nor read aloud
    await menu.getByRole("button", { name: "Проекты" }).click();
    await expect(menu.getByRole("link", { name: "AI Voice Notes" })).toBeVisible();
    for (const [width, height] of [[320, 568], [390, 844]]) { // unfolded it fits the smallest phone as well
      await page.setViewportSize({ width, height });
      await expect.poll(() => menu.evaluate((el) => {
        const list = el.querySelector("ul")!, out = [...el.querySelectorAll("li:not([inert]) b, .tools button")].some((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.left < 0 || r.right > innerWidth); });
        return { sideways: list.scrollWidth > list.clientWidth, out, tools: el.querySelector(".tools")!.getBoundingClientRect().bottom <= innerHeight + 1 };
      }), { message: `${width}x${height}` }).toEqual({ sideways: false, out: false, tools: true });
    }
    await menu.getByRole("button", { name: "Тёмная" }).click();
    await expect(menu.getByRole("button", { name: "Тёмная" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await menu.getByRole("link", { name: "Lumingo" }).click();
    await expect(page).toHaveURL(/\/creative\/lumingo$/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("closes by its cross and by Escape and gives the page back", async ({ page }) => {
    const menu = await openMenu(page, "voicenotes"), trigger = page.locator(".nav .burger");
    await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
    await menu.getByRole("button", { name: "Закрыть меню" }).click();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  });

  test("About leads to its section from the home page and from a project", async ({ page }) => {
    // The 3 s fallback of early.js must not end the start of the page on a slow machine.
    await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = ((fn: TimerHandler, ms?: number, ...rest: unknown[]) => (ms === 3000 ? 0 : later(fn, ms, ...rest))) as typeof setTimeout; });
    const away = () => page.evaluate(() => Math.abs(document.querySelector("#about")!.getBoundingClientRect().top));
    for (const path of ["", "voicenotes"]) {
      const menu = await openMenu(page, path);
      await menu.getByRole("link", { name: "Обо мне" }).click();
      await expect(page).toHaveURL(/\/creative\/#about$/);
      if (path) { // the new page opens there at once, without a ride through its scenes
        await expect(page.locator("html")).not.toHaveClass(/boot/);
        expect(await away()).toBeLessThan(2);
      }
      await expect.poll(away).toBeLessThan(2);
      await expect(page.getByRole("dialog", { name: "Меню" })).toBeHidden();
    }
  });

  test("the language bubble greets over the menu and reloads the page in English", async ({ page }) => {
    const menu = await openMenu(page, "voicenotes");
    await menu.getByRole("button", { name: "Switch to English" }).click();
    await expect(menu.locator(".hello-box")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Open menu" }).click();
    const english = page.getByRole("dialog", { name: "Menu" });
    await english.getByRole("button", { name: "Projects" }).click();
    await expect(english.getByRole("link", { name: "Lumingo" })).toHaveAttribute("href", "lumingo/en");
    await expect(english.getByRole("link", { name: "Business" })).toHaveAttribute("href", /^\.\.\/(?!ru)/);
  });
});
