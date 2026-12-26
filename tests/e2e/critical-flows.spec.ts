import { expect, test } from "./fixtures";
import { HOME_DESCRIPTION, HOME_TITLE, SITE_URL } from "../../src/data/siteMetadata";
import { messages } from "../../src/i18n/messages";

const ru = messages.ru;

test("follows the editorial project detail flow with consistent route metadata", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  await page
    .locator('a[href="/projects/voicenotes"]')
    .filter({ hasText: "Open case study" })
    .click();
  await expect(page).toHaveURL(/\/projects\/voicenotes$/);
  await expect(page).toHaveTitle("AI Voice Notes | Akbar Azizov");

  const detailFlow = page.locator("[data-project-detail]");
  await expect(detailFlow.getByRole("heading", { level: 1, name: "AI Voice Notes" })).toBeVisible();
  await expect(detailFlow.getByRole("heading", { level: 2, name: "Overview" })).toBeVisible();

  const canonical = page.locator('link[rel="canonical"]');
  const description = page.locator('meta[name="description"]');
  const ogTitle = page.locator('meta[property="og:title"]');
  const ogImage = page.locator('meta[property="og:image"]');
  await expect(canonical).toHaveCount(1);
  await expect(canonical).toHaveAttribute("href", `${SITE_URL}/projects/voicenotes`);
  await expect(description).toHaveCount(1);
  await expect(ogTitle).toHaveCount(1);
  await expect(ogTitle).toHaveAttribute("content", "AI Voice Notes | Akbar Azizov");
  await expect(ogImage).toHaveCount(1);
  await expect(ogImage).toHaveAttribute("content", `${SITE_URL}/og-voicenotes.png`);

  await page.getByRole("link", { name: "Back to projects", exact: true }).click();
  await expect(page).toHaveTitle(HOME_TITLE);
  await expect(canonical).toHaveAttribute("href", `${SITE_URL}/`);
  await expect(description).toHaveAttribute("content", HOME_DESCRIPTION);
  await expect(ogTitle).toHaveAttribute("content", HOME_TITLE);
});

test("persists theme across reload", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: /select theme/i }).click();
  await page.getByRole("menuitem", { name: /dark/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("theme-mode"))).toBe("dark");

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("a Russian browser opens Russian until English is chosen in the switch", async ({ browser }) => {
  const context = await browser.newContext({ locale: "ru-RU" });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/projects/voicenotes?platform=android");
  await expect(page).toHaveURL(/\/ru\/projects\/voicenotes\?platform=android$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 2, name: ru.project.overview })).toBeVisible();

  await page.getByRole("group", { name: ru.nav.language }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/projects\/voicenotes\?platform=android$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await context.close();
});

test("hero contact dialog opens, reveals and copies the phone, and returns focus", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  const trigger = page.locator("#home").getByRole("button", { name: "Contact" });
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Let's talk" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: /telegram/i })).toHaveAttribute("href", "https://t.me/Akbar02Work");
  await expect(dialog).not.toContainText("694");

  await dialog.getByRole("button", { name: "Show and copy phone number" }).click();
  const phoneLink = dialog.getByRole("link", { name: /Phone .* — call/ });
  await expect(phoneLink).toContainText("+998 90 694 67 69");
  await expect(phoneLink).toHaveAttribute("href", "tel:+998906946769");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("+998906946769");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("mobile gallery loads adjacent screenshots, then fetches more as needed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  const requests = new Set<string>();
  page.on("request", (request) => requests.add(new URL(request.url()).pathname));
  await page.goto("/");
  await expect(page.locator("#projects img").first()).toHaveAttribute("src", /dark.*poster/);
  expect([...requests].some((url) => url.includes("light-9x19-poster"))).toBe(false);
  await page.locator('a[href="/projects/voicenotes"]').filter({ hasText: "Open case study" }).click();
  const screens = () => [...requests].filter((url) => url.endsWith(".avif"));
  await expect.poll(screens).toHaveLength(2);
  expect([...requests].some((url) => url.endsWith(".mp4"))).toBe(false);
  await page.getByRole("button", { name: messages.en.project.nextScreen }).click();
  await expect.poll(screens).toContain("/projects/voicenotes/screen-02-dark.avif");
});

test("the Lumingo gallery keeps the screen when the device changes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 830 });
  await page.goto("/projects/lumingo");
  const active = page.locator('figure[aria-pressed="true"]');
  await expect(page.getByRole("tab", { name: "Computer" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "iOS, Soon" })).toBeDisabled();
  await page.getByRole("button", { name: messages.en.project.nextScreen }).click();
  for (const device of ["Phone", "Computer"] as const) {
    const tab = page.getByRole("tab", { name: device });
    await tab.click();
    const panel = page.getByRole("tabpanel", { name: device });
    await expect(panel).toBeVisible();
    await expect(tab).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);
    await expect(active.locator("img")).toHaveAttribute("src", `/creative/img/lumingo-2${device === "Phone" ? "-m" : ""}-en.webp`);
    await expect.poll(() => active.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});
