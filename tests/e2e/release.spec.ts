import { glob, readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { projectsCatalog, publicProjectsCatalog } from "../../src/data/projectCatalog";
import { SITE_URL } from "../../src/data/siteMetadata";
import { messages } from "../../src/i18n/messages";

const ru = messages.ru;

test("serves localized static 404 pages with noindex and working home links", async ({ page }) => {
  for (const [route, locale, label, home] of [
    ["/missing-release-page", "en", "Return home", "/"],
    ["/ru/projects/missing-release-page", "ru", "На главную", "/ru"],
  ] as const) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page).toHaveTitle(messages[locale].seo.pageNotFound);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    const link = page.getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", home);
    await link.click();
    await expect(page).toHaveURL(`http://127.0.0.1:4173${home}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("serves prerendered EN/RU metadata, marks hidden versions noindex, and rejects missing resources", async ({ request }) => {
  for (const project of publicProjectsCatalog) {
    const response = await request.get(`/projects/${project.slug}`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${project.title} | Akbar Azizov</title>`);
    expect(html).toContain(`href="${SITE_URL}/projects/${project.slug}"`);
    expect(response.headers()["content-security-policy"]).toContain("script-src 'self'");
  }

  for (const [path, title] of [
    ["/ru", ru.seo.homeTitle],
    ["/ru/projects/voicenotes", ru.seo.projectTitle("AI Voice Notes")],
  ] as const) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html).toContain('<html lang="ru">');
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain(`hreflang="ru" href="${SITE_URL}${path}"`);
    expect(html).toContain('hreflang="x-default"');
  }

  const english = await (await request.get("/")).text();
  expect(english).toContain('<html lang="en">');
  expect(english).toContain(`og:image" content="${SITE_URL}/og-image.png"`);
  expect(english).toContain(`hreflang="ru" href="${SITE_URL}/ru"`);
  expect(await (await request.get("/ru")).text()).toContain(`og:image" content="${SITE_URL}/og-image-ru.png"`);
  expect((await request.get("/og-image-ru.png")).status()).toBe(200);

  for (const route of ["/creative/", "/creative/voicenotes", "/creative/lumingo", "/signal-lab/", "/old/", "/old/projects/voicenotes"]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(await response.text()).toContain('name="robots" content="noindex, nofollow"');
  }

  for (const route of [
    "/missing",
    "/ru/missing",
    "/projects/lumingo",
    "/projects/lumingo/android-01.svg",
    "/ru/projects/lumingo",
    "/projects/nonexistent-project-xyz",
    "/old/easter",
    "/old/projects",
    "/assets/missing.js",
    "/creative/js/missing.js",
    "/signal-lab/assets/missing.js",
  ]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(404);
  }

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${SITE_URL}/ru</loc>`);
  expect(sitemap).toContain(`<loc>${SITE_URL}/ru/projects/voicenotes</loc>`);
  expect(sitemap).not.toContain(`${SITE_URL}/creative/`);
  expect(sitemap).not.toContain(`${SITE_URL}/signal-lab/`);
  expect(sitemap).not.toContain(`${SITE_URL}/old/`);
  expect(sitemap).not.toContain("/projects/lumingo");
  for (const project of publicProjectsCatalog) expect(sitemap).toContain(`/projects/${project.slug}`);
});

test("redirects old Creative HTML addresses to clean URLs", async ({ request }) => {
  for (const [file, slug] of [["index", ""], ["lumingo", "lumingo"], ["voicenotes", "voicenotes"]]) {
    const response = await request.get(`/creative/${file}.html?ref=portfolio`, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(`/creative/${slug}?ref=portfolio`);
  }
});

test("serves the CV in the language of each home page", async ({ page, request }) => {
  for (const [path, locale] of [["/", "en"], ["/ru", "ru"]] as const) {
    await page.goto(path);
    const href = await page
      .getByRole("link", { name: messages[locale].hero.downloadCv })
      .getAttribute("href");
    expect(href, path).toContain(`_${locale.toUpperCase()}.pdf`);
    const response = await request.get(href!);
    expect(response.status(), href!).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
  }
});

test("built scripts omit unpublished case links and content", async () => {
  const drafts = projectsCatalog.filter(({ published }) => !published);
  for await (const file of glob("dist/{assets,signal-lab/assets}/*.js")) {
    const source = await readFile(file, "utf8");
    for (const draft of drafts) {
      expect(source.includes(`projects/${draft.slug}`), file).toBe(false);
      expect(source.includes(draft.overview), file).toBe(false);
    }
  }
});
