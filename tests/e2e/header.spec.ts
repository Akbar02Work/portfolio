import { expect, test, type Page } from "./fixtures";

test("the version switch leads both ways and keeps the language", { tag: "@compat" }, async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto("/ru");
  await page.getByRole("group", { name: "Версия сайта" }).getByRole("link", { name: "Креатив" }).click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.getByRole("group", { name: "Версия сайта" }).getByRole("link", { name: "Бизнес" }).click();
  await expect(page).toHaveURL(/\/ru$/);
  await context.close();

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
    await expect(menu.getByRole("link", { name: "Lumingo" })).toHaveCount(0);
    await menu.getByRole("button", { name: "Проекты" }).click();
    await expect(menu.getByRole("link", { name: "AI Voice Notes" })).toBeVisible();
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

  test("the language bubble greets over the menu and reloads the page in English", async ({ page }) => {
    const menu = await openMenu(page, "voicenotes");
    await menu.getByRole("button", { name: "Switch to English" }).click();
    await expect(menu.locator(".hello-box")).toHaveAttribute("lang", "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "Projects" })).toBeVisible();
  });
});
