import { expect, test } from "./fixtures";
import { SITE_URL } from "../../src/data/siteMetadata";
import { messages } from "../../src/i18n/messages";

const ru = messages.ru;

test("the project list, case study and first screen are readable without JavaScript", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await page.goto("/");
    const link = page.locator('a[href="/projects/lumingo"]').filter({ hasText: "Open case study" });
    await link.scrollIntoViewIfNeeded();
    expect(await link.evaluate((el) => el.checkVisibility({ checkOpacity: true }))).toBe(true);
    await link.click();
    await expect(page.getByRole("heading", { name: "Lumingo", level: 1 })).toBeVisible();
    // A static preview must not offer a device choice or a slide action that cannot run.
    await expect(page.getByRole("tablist")).toHaveCount(0);
    await expect(page.locator("#project-screens").getByRole("button")).toHaveCount(0);
    const screen = page.locator("#project-screens img");
    await expect(screen).toHaveCount(1);
    expect(await screen.evaluate((img: HTMLImageElement) => img.naturalWidth > 0 && img.currentSrc.includes("-m-en."))).toBe(true);
  } finally { await page.close(); }
});

test("a failed case study download offers a way to restore the interactive page", async ({ page }) => {
  const module = "**/assets/ProjectDetail-*.js";
  await page.route(module, (route) => route.abort());
  await page.goto("/projects/lumingo");
  const reload = page.getByRole("button", { name: messages.en.error.reload });
  await expect(reload).toBeVisible();
  await page.unroute(module);
  await reload.click();
  await expect(page.getByRole("heading", { name: "Lumingo", level: 1 })).toBeVisible();
  await expect(page.getByRole("tablist")).toBeVisible();
});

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
  await expect(page).toHaveTitle(messages.en.seo.homeTitle);
  await expect(canonical).toHaveAttribute("href", `${SITE_URL}/`);
  await expect(description).toHaveAttribute("content", messages.en.seo.homeDescription);
  await expect(ogTitle).toHaveAttribute("content", messages.en.seo.homeTitle);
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

  // Browser language picks Russian on the first page, keeping path and query.
  await page.goto("/projects/voicenotes?platform=android");
  await expect(page).toHaveURL(/\/ru\/projects\/voicenotes\?platform=android$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 2, name: ru.project.overview })).toBeVisible();

  // An explicit choice of English sticks on later visits.
  await page.getByRole("group", { name: ru.nav.language }).getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/projects\/voicenotes\?platform=android$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await context.close();
});

test("language switch keeps the page and remembers the choice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  // An English browser stays on English URLs.
  await page.goto("/projects/voicenotes?platform=android");
  await expect(page).toHaveURL(/\/projects\/voicenotes\?platform=android$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // A press that leaves the switch before it becomes a drag does not hold the next one.
  const languages = page.getByRole("group", { name: "Language" });
  await expect(languages.getByRole("link", { name: "Русский" })).toHaveAttribute("href", "/ru/projects/voicenotes?platform=android");
  const box = (await languages.getByRole("link", { name: "English" }).boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 80);
  await page.mouse.up();
  await expect(languages).not.toHaveClass(/cursor-grabbing/);

  await languages.getByRole("link", { name: "Русский" }).click();
  await expect(page).toHaveURL(/\/ru\/projects\/voicenotes\?platform=android$/);

  // The explicit choice is honoured on the next visit to an English URL.
  await page.goto("/");
  await expect(page).toHaveURL(/\/ru$/);
});

test("hero contact dialog opens, reveals and copies the phone, and returns focus", async ({ page, context }) => {
  await page.setViewportSize({ width: 1024, height: 520 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");

  const trigger = page.locator("#home").getByRole("button", { name: "Contact" });
  await trigger.click();

  const dialog = page.getByRole("dialog", { name: "Let’s talk" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("link", { name: /telegram/i })).toHaveAttribute("href", "https://t.me/Akbar02Work");
  await expect(dialog).not.toContainText("694");

  await dialog.getByRole("button", { name: "Show and copy phone number" }).click();
  const phoneLink = dialog.getByRole("link", { name: /Phone .* — call/ });
  await expect(phoneLink).toContainText("+998 90 694 67 69");
  await expect(phoneLink).toHaveAttribute("href", "tel:+998906946769");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("+998906946769");
  await expect(dialog.getByRole("status")).toBeVisible();
  await dialog.getByRole("link", { name: /github/i }).scrollIntoViewIfNeeded();
  await expect.poll(() => dialog.getByRole("link", { name: /github/i }).evaluate((link) => {
    const rect = link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the page behind the contact dialog stays put when the scrollbar takes up space", async ({ playwright, baseURL }) => {
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
  try {
    const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 } });
    for (const path of ["/", "/projects/lumingo"]) {
      await page.goto(path);
      // Style the scrollbar to make it classic on macOS as well.
      await page.addStyleTag({ content: "html { scrollbar-width: auto !important; scrollbar-color: auto !important } ::-webkit-scrollbar { width: 15px !important }" });
      await expect.poll(() => page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(15);
      const edges = () => page.locator("main, .site-navbar-row").evaluateAll((all) => all.map((el) => { const { left, right } = el.getBoundingClientRect(); return [left, right]; }));
      const before = await edges();
      await page.locator(".site-navbar").getByRole("button", { name: "Contact" }).click();
      await expect(page.getByRole("dialog", { name: "Let’s talk" })).toBeVisible();
      expect(await edges(), path).toEqual(before);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await edges(), path).toEqual(before);
    }
  } finally {
    await browser.close();
  }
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
  const screens = () => [...requests].filter((url) => /^\/projects\/.*\.avif$/.test(url));
  await expect.poll(screens).toHaveLength(2);
  expect([...requests].some((url) => url.endsWith(".mp4"))).toBe(false);
  await page.getByRole("button", { name: messages.en.project.nextScreen }).click();
  await expect.poll(screens).toContain("/projects/voicenotes/screen-02-dark.avif");

  // The last screen was beside the film. It is now out of view and needs no light copy.
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(screens).toContain("/projects/voicenotes/screen-02-light.avif");
  expect(screens()).not.toContain("/projects/voicenotes/screen-08-light.avif");
});

test("the Lumingo gallery keeps the screen when the device changes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 830 });
  await page.goto("/projects/lumingo");
  const shown = page.locator('figure[aria-pressed="true"] img');
  await expect(page.getByRole("tab", { name: "Phone" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "iOS, Soon" })).toBeDisabled();
  await page.getByRole("button", { name: messages.en.project.nextScreen }).click();
  await expect(shown).toHaveAttribute("src", "/creative/img/lumingo-2-m-en.webp");
  await page.getByRole("tab", { name: "Computer" }).click();
  await expect(shown).toHaveAttribute("src", "/creative/img/lumingo-2-en.webp");
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  // Enter after an arrow key must not activate a screen that has slid out of view.
  await page.getByRole("button", { name: "Show screen 2", pressed: true }).press("ArrowRight");
  await expect(page.getByRole("button", { name: "Show screen 3", pressed: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(shown).toHaveAttribute("src", "/creative/img/lumingo-3-en.webp");
});

test("touch drag from the language link switches the mobile menu to Russian", async ({ browser, browserName }) => {
  test.skip(browserName !== "chromium", "Touch drag uses Chromium input events.");
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto("/");
    await page.locator("[data-mobile-menu-trigger]").tap();
    const box = (await page.getByRole("dialog").getByRole("link", { name: "English" }).boundingBox())!;
    const session = await page.context().newCDPSession(page);
    for (const dx of [0, -8, -16, -24, -32, -38]) {
      await session.send("Input.dispatchTouchEvent", {
        type: dx === 0 ? "touchStart" : "touchMove",
        touchPoints: [{ x: box.x + box.width / 2 + dx, y: box.y + box.height / 2 }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page).toHaveURL(/\/ru$/);
    await expect(page.getByRole("dialog")).toBeHidden();
  } finally {
    await page.close();
  }
});
