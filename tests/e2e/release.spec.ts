import { blockStorage, expect, test } from "./fixtures";
import { projectsCatalog } from "../../src/data/projectCatalog";
import { SITE_URL } from "../../src/data/siteMetadata";
import { messages } from "../../src/i18n/messages";

const ru = messages.ru;

test("serves localized static 404 pages with noindex and working home links", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(blockStorage);
  for (const [route, locale, label, home] of [
    ["/missing-release-page", "en", "Return home", "/"],
    ["/ru/projects/missing-release-page", "ru", "На главную", "/ru"],
  ] as const) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(page).toHaveTitle(messages[locale].seo.pageNotFound);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    const link = page.getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", home);
    await link.click();
    await expect(page).toHaveURL(home);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("retired links, trailing slashes and old Creative HTML addresses lead directly to existing pages", async ({ request }) => {
  for (const [from, to, status] of [
    ["/signal-lab", "/creative/", 307],
    ["/signal-lab/", "/creative/", 307],
    ["/old/easter", "/old/", 307],
    ["/old/easter/", "/old/", 307],
    ["/creative/en/", "/creative/en", 307],
    ["/creative/lumingo/en/", "/creative/lumingo/en", 307],
    ["/creative/voicenotes/en/", "/creative/voicenotes/en", 307],
    ["/creative/index.html", "/creative/", 308],
    ["/creative/lumingo.html", "/creative/lumingo", 308],
    ["/creative/voicenotes.html", "/creative/voicenotes", 308],
    ["/creative/en.html", "/creative/en", 308],
    ["/creative/lumingo.en.html", "/creative/lumingo/en", 308],
    ["/creative/voicenotes.en.html", "/creative/voicenotes/en", 308],
  ] as const) {
    const res = await request.get(from + "?ref=old", { maxRedirects: 0 });
    expect(res.status(), from).toBe(status);
    expect(res.headers().location, from).toBe(to + "?ref=old");
    expect((await request.get(to, { maxRedirects: 0 })).status(), to).toBe(200);
  }
});

test("serves prerendered EN/RU metadata, keeps the archive noindex, and rejects missing resources", async ({ request }) => {
  for (const project of projectsCatalog) {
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
  const graph = (html: string) => JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? "null")?.["@graph"];
  expect(graph(english)).toContainEqual(expect.objectContaining({ "@type": "ProfilePage", mainEntity: { "@id": SITE_URL + "/#person" } }));
  const guide = await request.get("/llms.txt");
  expect(guide.status()).toBe(200);
  expect(await guide.text()).toContain(`](${SITE_URL}/projects/lumingo)`);
  expect(english).toContain('<html lang="en">');
  expect(english).toContain(`og:image" content="${SITE_URL}/og-image.png"`);
  expect(english).toContain(`hreflang="ru" href="${SITE_URL}/ru"`);
  expect(await (await request.get("/ru")).text()).toContain(`og:image" content="${SITE_URL}/og-image-ru.png"`);
  expect((await request.get("/og-image-ru.png")).status()).toBe(200);

  for (const route of ["/old/", "/old/projects/voicenotes"]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(await response.text()).toContain('name="robots" content="noindex, nofollow"');
  }

  for (const route of [
    "/missing",
    "/ru/missing",
    "/projects/lumingo/android-01.svg",
    "/projects/nonexistent-project-xyz",
    "/old/projects",
    "/assets/missing.js",
    "/creative/js/missing.js",
  ]) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(404);
  }

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`<loc>${SITE_URL}/ru</loc>`);
  expect(sitemap).toContain(`<loc>${SITE_URL}/ru/projects/voicenotes</loc>`);
  for (const project of projectsCatalog) {
    const path = "/creative/" + project.slug;
    expect(sitemap).toContain(`<loc>${SITE_URL}${path}</loc>`);
    expect(sitemap).toContain(`<loc>${SITE_URL}${path}/en</loc>`);
  }
  expect(sitemap).toContain(`<loc>${SITE_URL}/creative/</loc>`);
  expect(sitemap).toContain(`<loc>${SITE_URL}/creative/en</loc>`);
  const app = { "@type": "SoftwareApplication", "@id": SITE_URL + "/projects/lumingo#app", name: "Lumingo" };
  for (const path of ["/projects/lumingo", "/creative/lumingo/en"]) {
    expect(graph(await (await request.get(path)).text())).toContainEqual(expect.objectContaining(app));
  }
  expect(sitemap).not.toContain(`${SITE_URL}/signal-lab/`);
  expect(sitemap).not.toContain(`${SITE_URL}/old/`);
  for (const project of projectsCatalog) expect(sitemap).toContain(`/projects/${project.slug}`);
});

test("the project addresses open their cases in Business with their own link previews", async ({ request }) => {
  for (const [path, picture] of [
    ["/projects/lumingo", "og-lumingo.png"], ["/ru/projects/lumingo", "og-lumingo-ru.png"],
    ["/projects/voicenotes", "og-voicenotes.png"], ["/ru/projects/voicenotes", "og-voicenotes-ru.png"],
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html).toContain(`og:image" content="${SITE_URL}/${picture}"`);
    const project = projectsCatalog.find(({ slug }) => path.endsWith("/" + slug))!;
    const headings = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) ?? [];
    expect(headings, path).toHaveLength(1);
    expect(headings[0], path).toContain(project.title);
    expect((await request.get(`/${picture}`)).status()).toBe(200);
  }
});

test("a link to Creative carries the picture and the title of its page and language", async ({ request }) => {
  for (const [path, picture, title] of [
    ["/creative/", "og-image-ru.png", "интерактивное портфолио"], ["/creative/en", "og-image.png", "Interactive Portfolio"],
    ["/creative/voicenotes", "og-voicenotes-ru.png", "AI Voice Notes"], ["/creative/voicenotes/en", "og-voicenotes.png", "AI Voice Notes"],
    ["/creative/lumingo", "og-lumingo-ru.png", "Lumingo"], ["/creative/lumingo/en", "og-lumingo.png", "Lumingo"],
  ]) {
    const html = await (await request.get(path)).text(), tag = (name: string) => new RegExp(`property="${name}" content="([^"]+)"`).exec(html)?.[1] ?? "";
    const english = path.endsWith("/en");
    expect(html).toContain(`<html lang="${english ? "en" : "ru"}">`);
    expect(html).toContain(`rel="canonical" href="${SITE_URL}${path}"`);
    const ruPath = path.replace(/\/en$/, "").replace(/^\/creative$/, "/creative/");
    expect(html).toContain('name="robots" content="index, follow"');
    expect(html).toContain(`hreflang="ru" href="${SITE_URL}${ruPath}"`);
    expect(html).toContain(`hreflang="en" href="${SITE_URL}${ruPath.replace(/\/$/, "")}/en"`);
    expect(tag("og:url")).toBe(SITE_URL + path);
    if (english) {
      const legacy = ruPath + "?lang=en";
      expect(await (await request.get(legacy)).text()).toBe(html);
    }
    expect(tag("og:image"), path).toBe(`${SITE_URL}/creative/${picture}`);
    expect(tag("og:title"), path).toContain(title);
    expect(/[а-яё]/i.test(tag("og:description")), path).toBe(!english);
    expect((await request.get(`/creative/${picture}`)).status()).toBe(200);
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

test("Creative and the door name their release, and the browser keeps those files for a year", async ({ request, baseURL }) => {
  const kept = new Set<string>();
  for (const path of ["/creative/", "/creative/en", "/creative/voicenotes", "/creative/voicenotes/en", "/creative/lumingo", "/creative/lumingo/en", "/", "/ru"]) {
    const html = await (await request.get(path)).text(), base = new URL(/<base href="([^"]+)"/.exec(html)?.[1] ?? "", baseURL + path);
    const files = [...html.matchAll(/<(?:script|link)\b[^>]*?\s(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => new URL(m[1], base).pathname).filter((file) => file !== "/scripts/theme-init.js");
    expect(files.length, path).toBeGreaterThan(3);
    for (const file of files) expect(file, path).toMatch(/^\/assets\//);
    for (const file of files) kept.add(file);
  }
  expect(new Set([...kept].map((file) => /creative-[0-9a-f]{10}/.exec(file)?.[0]).filter(Boolean)).size).toBe(1);
  for (const file of kept) {
    const response = await request.get(file);
    expect(response.status(), file).toBe(200);
    expect(response.headers()["cache-control"], file).toContain("immutable");
  }
});
