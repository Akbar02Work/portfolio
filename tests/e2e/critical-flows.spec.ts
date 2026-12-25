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

  await page.getByRole("group", { name: "Language" }).getByRole("link", { name: "Русский" }).click();
  await expect(page).toHaveURL(/\/ru\/projects\/voicenotes\?platform=android$/);

  // The explicit choice is honoured on the next visit to an English URL.
  await page.goto("/");
  await expect(page).toHaveURL(/\/ru$/);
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

test("leaving the language switch before dragging does not block the next gesture", async ({ page }) => {
  await page.goto("/");
  const languages = page.getByRole("group", { name: "Language" });
  const english = languages.getByRole("link", { name: "English" });
  await english.hover();
  const box = (await english.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.down();
  await page.mouse.move(x, y + 80);
  await page.mouse.up();
  await expect(languages).not.toHaveClass(/cursor-grabbing/);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - box.width, y, { steps: 5 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/ru$/);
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

test("the promo stays centered and mounted across gallery breakpoints", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 830 });
  await page.goto("/projects/voicenotes");
  const video = page.locator("video");
  await video.waitFor();
  const original = await video.elementHandle();
  for (const width of [390, 720, 1280]) {
    await page.setViewportSize({ width, height: 830 });
    await expect.poll(() => video.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return Math.abs(rect.left + rect.width / 2 - window.innerWidth / 2);
    })).toBeLessThan(1);
    expect(await original.evaluate((el) => el.isConnected)).toBe(true);
  }
});

test("the Lumingo gallery keeps the screen and its centre when the device changes", async ({ page }) => {
  for (const [width, first, second] of [[1280, "Computer", "Phone"], [390, "Phone", "Computer"]] as const) {
    await page.setViewportSize({ width, height: 830 });
    await page.goto("/projects/lumingo");
    const active = page.locator('figure[aria-pressed="true"]');
    const off = () => active.evaluate((el) => { const r = el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2); });
    await expect(page.getByRole("tab", { name: first })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "iOS, Soon" })).toBeDisabled();
    await page.getByRole("button", { name: messages.en.project.nextScreen }).click();
    await expect.poll(off).toBeLessThan(1);
    for (const device of [second, first]) {
      const tab = page.getByRole("tab", { name: device });
      await tab.click();
      const panel = page.getByRole("tabpanel", { name: device });
      await expect(panel).toBeVisible();
      await expect(tab).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);
      await expect(active.locator("img")).toHaveAttribute("src", `/creative/img/lumingo-2${device === "Phone" ? "-m" : ""}-en.webp`);
      await expect.poll(off).toBeLessThan(1);
      await expect.poll(() => active.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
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

test("the heaviest headings keep their own weight", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const [bold, black] = await page.locator(".text-display-hero").first().evaluate((el: HTMLElement) => [700, 900].map((weight) => {
    el.style.fontWeight = String(weight);
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().width;
  }));
  expect(black).toBeGreaterThan(bold! + 5);
});

test("English pages leave the Cyrillic fonts out until the language switch is reached for", async ({ page }) => {
  const cyrillic: string[] = [];
  page.on("request", (request) => { if (/Geist\w*-cyrillic/.test(request.url())) cyrillic.push(request.url()); });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(cyrillic).toEqual([]);
  await page.getByRole("link", { name: "Русский" }).first().hover();
  await expect.poll(() => cyrillic.length).toBe(2);
});

test("the faces of a font family share one weight range, so no alphabet falls back to a system font", async ({ page }) => {
  for (const path of ["/", "/creative/", "/creative/lumingo", "/creative/voicenotes"]) {
    await page.goto(path);
    const uneven = await page.evaluate(() => {
      const weights = new Map<string, Set<string>>();
      for (const { family, weight } of document.fonts) weights.set(family, (weights.get(family) ?? new Set()).add(weight));
      return [...weights].filter(([, ranges]) => ranges.size > 1).map(([family]) => family);
    });
    expect(uneven, path).toEqual([]);
  }
});
