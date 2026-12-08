import { expect, test } from "@playwright/test";

test("blocks Creative on mobile and skips the desktop experience", async ({ page }) => {
  const requestedScripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") requestedScripts.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/creative/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Обломись." }),
  ).toBeVisible();
  await expect(page.locator(".site")).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(requestedScripts.some((url) => url.includes("DesktopExperience-"))).toBe(false);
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
