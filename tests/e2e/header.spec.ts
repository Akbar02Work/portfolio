import { expect, test, type Page } from "./fixtures";

type Box = { left: number; right: number; middle: number } | null;

/** Boxes of the controls that both versions share; null when a control is not on the screen. */
const shared = (page: Page) => page.evaluate(() => {
  const box = (el: Element | null | undefined): Box => {
    const r = el?.getBoundingClientRect();
    return r?.width ? { left: r.left, right: r.right, middle: r.top + r.height / 2 } : null;
  };
  const creative = document.querySelector(".nav"), links = document.querySelectorAll(".site-navbar ul:not([role]) > li");
  if (creative) return { about: box(creative.querySelector('a[href*="#about"]')), contact: box(creative.querySelector(".btn")), version: box(creative.querySelector(".vs")), last: box([...creative.querySelectorAll<HTMLElement>(".lng, .burger")].find((el) => el.offsetWidth)), theme: box(creative.querySelector(".theme")), projects: box(creative.querySelector(".more")), logo: box(creative.querySelector(".aka")) };
  const seen = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((el) => el.offsetWidth);
  return { projects: box(links[0]), about: box(links[1]), contact: box(links[2]), version: box(seen("[data-version-switch]")), last: box(seen(".site-navbar [data-mobile-menu-trigger]") ?? seen(".site-navbar [data-indicator-value]")?.parentElement), theme: box(seen(".site-navbar [aria-haspopup=menu]:not([data-nav-section])")), logo: box(seen(".site-navbar-row > a")) };
});

const SIZES = {
  computers: [[1920, 1080], [1440, 900], [1280, 800], [1100, 760], [1024, 768], [920, 700]],
  phones: [[800, 900], [430, 900], [390, 844], [375, 700], [360, 640], [320, 568]],
} as const;

for (const locale of ["ru", "en"] as const) for (const [kind, sizes] of Object.entries(SIZES)) {
  test(`the header keeps its controls in place between Business and Creative (${locale}, ${kind})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("locale", l), locale);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const found: Record<string, Awaited<ReturnType<typeof shared>>> = {};
      for (const path of [locale === "ru" ? "/ru" : "/", "/creative/", "/creative/voicenotes", "/creative/lumingo"]) {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        found[path] = await shared(page);
        const spill = await page.evaluate(() => {
          const header = document.querySelector(".nav, .site-navbar-row")!;
          const boxes = [...header.querySelectorAll<HTMLElement>(":scope > a, li:not([role]) > button, .nav > div > *, [data-version-switch], [data-mobile-menu-trigger], [aria-haspopup=menu]")]
            .map((el) => el.getBoundingClientRect()).filter((r) => r.width).sort((a, b) => a.left - b.left);
          return { wide: document.documentElement.scrollWidth > innerWidth, outside: boxes.some((r) => r.left < 0 || r.right > innerWidth), tight: boxes.some((r, i) => i > 0 && r.left < boxes[i - 1].right + 3.5) };
        });
        expect(spill, `${path} at ${width}px`).toEqual({ wide: false, outside: false, tight: false });
      }
      const [business, ...creative] = Object.values(found);
      for (const [i, page_] of creative.entries()) for (const key of ["logo", "projects", "about", "contact", "version", "last", "theme"] as const) {
        const a = business[key], b = page_[key], name = `${key}, Creative page ${i + 1}, ${width}px: ${JSON.stringify([a, b])}`;
        if (width > 900 || key === "version" || key === "last" || key === "logo") { expect(a, name).not.toBeNull(); expect(b, name).not.toBeNull(); }
        if (!a || !b) continue;
        for (const side of ["left", "right", "middle"] as const) expect.soft(Math.abs(a[side] - b[side]), name).toBeLessThanOrEqual(1);
      }
    }
  });
}

test("the version switch leads both ways and keeps the language", { tag: "@compat" }, async ({ browser }) => {
  // The browser is English, the visitor reads Russian by address only: nothing is stored yet.
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto("/ru");
  await page.getByRole("group", { name: "Версия сайта" }).getByRole("link", { name: "Креатив" }).click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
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

  await page.goto("/creative/lumingo");
  await expect(page.locator(".town")).toHaveClass(/ready|plain/);
  if (await page.evaluate(() => document.querySelector(".town")!.classList.contains("ready"))) {
    await expect(page.locator(".town .st")).toHaveClass(/dark/);
    await pickTheme(page, "Светлая");
    await expect(page.locator(".town .st")).not.toHaveClass(/dark/);
  }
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

test("the dark theme darkens every scene of the first page and keeps its text readable", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/creative/");
  const found = await page.evaluate(() => {
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const light = (color: string) => { probe.fillStyle = color; probe.fillRect(0, 0, 1, 1); const [r, g, b] = [...probe.getImageData(0, 0, 1, 1).data].map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const css = (selector: string, name: "color" | "backgroundColor") => light(getComputedStyle(document.querySelector(selector)!)[name]);
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const hero = light(getComputedStyle(document.documentElement).getPropertyValue("--hero"));
    const text = [[".job", ".hero"], [".face", ".face"], [".vn .cap p", ".vn"], [".vn .btn", ".vn .btn"], [".vn .pf", ".vn .pf"], [".lu .cap p", ".lu"], [".lu .btn", ".lu .btn"], [".cards>li:nth-child(1) p", ".cards>li:nth-child(1)"], [".cards>li:nth-child(2) p", ".cards>li:nth-child(2)"], [".cards em", ".cards em"], [".cards>li:nth-child(3) p", ".cards>li:nth-child(3)"], [".bio p", ".ab"], [".q", ".ab"], ...[1, 2, 3, 4, 5].map((i) => [`footer .rows li:nth-child(${i}) .hd`, `footer .rows li:nth-child(${i})`])];
    return {
      pages: [hero, ...[".vn", ".lu", ".ab", "footer"].map((s) => css(s, "backgroundColor"))],
      words: [ratio(css(".name", "color"), hero), ratio(css(".vn h2", "color"), css(".vn", "backgroundColor")), ratio(css("footer h2", "color"), css("footer", "backgroundColor"))],
      weak: text.map(([a, b]) => [a, ratio(css(a, "color"), b === ".hero" ? hero : css(b, "backgroundColor"))] as const).filter(([, r]) => r < 4.5),
    };
  });
  expect(Math.max(...found.pages)).toBeLessThan(0.03);
  expect(Math.min(...found.words)).toBeGreaterThan(3);
  expect(found.weak).toEqual([]);
});

test("the dark theme of AI Voice Notes keeps every scene dark and readable in all nine accents", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/creative/voicenotes");
  await expect(page.locator(".sws button")).toHaveCount(9);
  const found = await page.evaluate(() => {
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const light = (color: string) => { probe.fillStyle = color; probe.fillRect(0, 0, 1, 1); const [r, g, b] = [...probe.getImageData(0, 0, 1, 1).data].map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const css = (selector: string, name: "color" | "backgroundColor") => light(getComputedStyle(document.querySelector(selector)!)[name]);
    const ratio = (a: string, b: string) => { const x = css(a, "color"), y = css(b, "backgroundColor"); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    // the words of a scene and the page under them: the voice, the note, the two halves, the paint, the inside of the app
    const text = [[".say.main", ".story"], [".who h1", ".story"], [".e1 h2", ".story"], [".e2 p", ".story"], [".gh", ".gh"], [".go .pf", ".go .pf"], [".steps h2", ".cream"], [".steps p", ".cream"], [".pl.a .t", ".hf.a"], [".pl.b .t", ".hf.b"], [".fc", ".fc"], [".or .wo", ".or .wo"], [".tint h2", ".paint"], [".tint p", ".paint"], [".wm", ".fin"], [".in h2", ".in"], [".tell p", ".in"], [".nx .lb", ".nx"]];
    const signs = [[".hear", ".hear"], [".fc svg", ".fc svg"], [".pl.b .fc svg", ".pl.b .fc svg"], [".disc", ".disc"], [".lay.on", ".lay.on>div"], [".trace", ".story"]];
    return [...document.querySelectorAll<HTMLElement>(".sws button")].map((swatch) => {
      swatch.click();
      const weak = (pairs: string[][], least: number) => pairs.map(([a, b]) => [a, ratio(a, b)] as const).filter(([, r]) => r < least);
      return { name: swatch.getAttribute("aria-label"), page: [".story", ".cream", ".paint"].map((s) => css(s, "backgroundColor")), weak: [...weak(text, 4.5), ...weak(signs, 3)] };
    });
  });
  for (const { name, page: [voice, note, paint], weak } of found) {
    expect(weak, `${name}`).toEqual([]);
    expect(voice, `${name}: the voice sounds in the dark`).toBeLessThan(note);
    expect(note, `${name}: the painted page has more colour than the note`).toBeLessThan(paint);
    expect(paint, `${name}`).toBeLessThan(0.05);
  }
  await page.evaluate(() => scrollTo({ top: innerHeight * 3.6, behavior: "instant" })); // cream in the light theme, with dark links over it
  await expect.poll(() => page.evaluate(() => [document.querySelector<HTMLElement>(".story")!.dataset.under, document.documentElement.dataset.bar])).toEqual(["cream", "light"]);
});

test("the dark theme of Lumingo keeps the night after the town, readable on every page", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/creative/lumingo");
  const read = (pairs: string[][]) => page.evaluate((pairs) => {
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const light = (color: string) => { probe.fillStyle = color; probe.fillRect(0, 0, 1, 1); const [r, g, b] = [...probe.getImageData(0, 0, 1, 1).data].map((x) => { const v = x / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return pairs.map(([text, ground, least]) => {
      const x = light(getComputedStyle(document.querySelector(text)!).color), y = light(getComputedStyle(document.querySelector(ground)!).backgroundColor);
      return { text, ground: y, weak: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < Number(least) };
    });
  }, pairs);
  const still = await read([
    [".card h2", ".card", "4.5"], [".card p", ".card", "4.5"], [".sum b", ".mins", "4.5"], [".verdict span", ".mins", "4.5"], [".mins", ".mins", "4.5"],
    [".where h2", ".where", "4.5"], [".where p", ".where", "4.5"], [".btn.go", ".btn.go", "4.5"],
    [".floors h2", ".inner", "4.5"], [".floors p", ".inner", "4.5"], [".floors li.on", ".floors li.on", "4.5"], [".floors li:not(.on) button", ".inner", "4.5"], [".floors .on i", ".floors .on i", "4.5"],
  ]);
  expect(still.filter((s) => s.weak)).toEqual([]);
  for (const { text, ground } of still.filter((s) => /^\.(where|floors) h2/.test(s.text))) expect(ground, text).toBeLessThan(0.05);
  // the app: seven pages, each a deep shade of its own colour under light links
  const grounds = new Set<number>();
  for (let scene = 0; scene < 7; scene++) {
    await page.evaluate((scene) => { const show = document.querySelector<HTMLElement & { scene: { to(n: number): number } }>(".show")!; scrollTo({ top: show.getBoundingClientRect().top + scrollY + (show.offsetHeight - innerHeight) * show.scene.to(Math.min(scene, 6.35)), behavior: "instant" }); }, scene);
    await page.waitForTimeout(150);
    const words = scene ? [[`.show li:nth-child(${scene}) h3`, ".show", "4.5"], [`.show li:nth-child(${scene}) p`, ".show", "4.5"]] : [[".show h2", ".show", "4.5"]];
    const seen = await read(words);
    expect(seen.filter((s) => s.weak), `scene ${scene}`).toEqual([]);
    expect(seen[0].ground, `scene ${scene}`).toBeLessThan(0.05);
    grounds.add(seen[0].ground);
    await expect(page.locator("html"), `scene ${scene}`).toHaveAttribute("data-bar", "light");
  }
  expect(grounds.size).toBe(7);
});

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
    await menu.getByRole("button", { name: "Тёмная" }).click();
    await expect(menu.getByRole("button", { name: "Тёмная" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await menu.getByRole("link", { name: "Lumingo" }).click();
    await expect(page).toHaveURL(/\/creative\/lumingo$/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("fits every phone without a sideways scroll, folded and unfolded", async ({ page }) => {
    const menu = await openMenu(page);
    for (const [width, height] of [[390, 844], [320, 568], [740, 360], [820, 1180]]) for (const press of [0, 1]) {
      await page.setViewportSize({ width, height });
      if (press) await menu.getByRole("button", { name: "Проекты" }).click();
      await expect.poll(() => menu.evaluate((el) => {
        const bottom = el.querySelector(".tools")!.getBoundingClientRect().bottom, list = el.querySelector("ul")!;
        return { bottom: Math.abs(bottom - innerHeight) < 1, wide: list.scrollWidth > list.clientWidth, cut: [...el.querySelectorAll("li:not([inert]) b")].some((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }), small: [...el.querySelectorAll("li:not([inert])")].some((li) => li.getBoundingClientRect().height < 43.5) };
      }), { message: `${width}x${height}, ${press}` }).toEqual({ bottom: true, wide: false, cut: false, small: false });
      if (press) await menu.getByRole("button", { name: "Проекты" }).click();
    }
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

  test("the contacts rise over it and return to the page", async ({ page }) => {
    const menu = await openMenu(page), contacts = page.locator("dialog.ct");
    await menu.getByRole("button", { name: "Контакты" }).click();
    await expect(contacts).toBeVisible();
    await expect(menu).toBeHidden();
    expect(await contacts.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
    await page.keyboard.press("Escape");
    await expect(contacts).toBeHidden();
    await expect(page.locator(".nav .burger")).toBeFocused();
    await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
  });

  test("About leads to its section from the home page and from a project", async ({ page }) => {
    for (const path of ["", "voicenotes"]) {
      const menu = await openMenu(page, path);
      await menu.getByRole("link", { name: "Обо мне" }).click();
      await expect(page).toHaveURL(/\/creative\/#about$/);
      await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector("#about")!.getBoundingClientRect().top))).toBeLessThan(2);
      await expect(page.getByRole("dialog", { name: "Меню" })).toBeHidden();
    }
  });

  test("the language bubble greets over the menu and reloads the page in English", async ({ page }) => {
    const menu = await openMenu(page, "voicenotes");
    await menu.getByRole("button", { name: "Switch to English" }).click();
    await expect(menu.locator(".hello-box")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "Projects" })).toBeVisible();
  });
});
