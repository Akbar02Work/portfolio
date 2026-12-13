import { expect, test } from "@playwright/test";

test("blocks Creative on mobile and skips the desktop experience", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    requests.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Обломись." }),
  ).toBeVisible();
  await expect(page.locator(".site")).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(requests.some((url) => url.includes("DesktopExperience-"))).toBe(false);
});

test("renders the Creative experience on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/creative/");

  await expect(
    page.getByRole("heading", { level: 1, name: /akbar builds signal/i }),
  ).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".site")).toBeVisible();
  await expect(page.locator(".work-card").first().getByRole("heading")).toHaveText(
    "AI Voice Notes",
  );
  await expect(page.getByRole("heading", { name: "Lumingo" })).toHaveCount(0);
});

test("Creative section links support deep links and browser history", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/");
  await page.locator('.nav a[href="#about"]').click();
  await expect(page).toHaveURL(/#about$/);
  await page.locator('.nav a[href="#contact"]').click();
  await expect(page).toHaveURL(/#contact$/);
  await page.goBack();
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator("#about")).toBeInViewport();
  await expect(page.locator("canvas")).toHaveCount(0);
});
