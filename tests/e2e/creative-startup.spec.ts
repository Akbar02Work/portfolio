import { blockStorage, expect, test, type Page } from "./fixtures";

test.use({ locale: "ru-RU", viewport: { width: 390, height: 844 } });
const pages = ["", "voicenotes", "lumingo"] as const;

async function readable(page: Page, selector: string, count: number) {
  const elements = page.locator(selector);
  await expect(elements).toHaveCount(count);
  for (const element of await elements.all()) {
    await expect(element).toBeVisible();
    expect(await element.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= -1 && r.right <= innerWidth + 1 && el.checkVisibility({ checkOpacity: true });
    }), selector).toBe(true);
  }
}

async function staticContent(page: Page, path: string) {
  if (path === "lumingo") {
    await readable(page, ".town h1, .town h2", 6);
    await readable(page, ".example", 1);
    expect(await page.locator(".intro").evaluate((intro) => getComputedStyle(intro, "::before").display)).toBe("none");
    await readable(page, ".floors li p", 5);
    await readable(page, ".demo li p", 4);
  } else if (path === "voicenotes") {
    await readable(page, ".story h1, .story h2", 6);
    await readable(page, ".place .fc", 6);
    const screen = await page.locator(".fr img").boundingBox();
    const title = await page.locator(".who h1").boundingBox();
    const next = await page.locator(".e1 h2").boundingBox();
    expect(screen!.y).toBeGreaterThan(title!.y + title!.height);
    expect(screen!.y + screen!.height).toBeLessThan(next!.y);
    await readable(page, ".story a[href*='github.com']", 1);
    await readable(page, ".tell li p", 4);
  } else {
    await readable(page, ".word", 1);
    await readable(page, ".bio .more", 4);
    await readable(page, ".cap .btn", 2);
    await readable(page, "footer a[href^='mailto:'], footer a[href^='tel:']", 2);
  }
  if (path) await readable(page, ".nx>a[aria-label]", 1);
}

test.describe("native Creative navigation", () => {
  test.use({ javaScriptEnabled: false });
  for (const english of [false, true]) {
    test(`all three pages remain readable without JS, English URL = ${english}`, async ({ page }) => {
      const home = "/creative/" + (english ? "en" : "");
      for (const path of pages) {
        await page.goto("/creative/" + path + (english ? (path ? "/en" : "en") : ""));
        await expect(page.locator("html")).toHaveAttribute("lang", english ? "en" : "ru");
        if (english) await expect(page.locator("body")).not.toHaveAttribute("lang");
        else await expect(page.locator("body")).toHaveAttribute("lang", "ru");
        await staticContent(page, path);
        await page.locator(".quick summary").click();
        const contact = page.locator(".quick [data-contact]");
        await expect(contact).toBeVisible();
        expect(await contact.evaluate((a: HTMLAnchorElement) => new URL(a.href).pathname + a.hash)).toBe(home + "#contact");
      }
      await page.locator(".nx>a[aria-label]").click();
      await expect(page).toHaveURL(english ? /voicenotes\/en$/ : /voicenotes$/);
      await page.locator(".quick summary").click();
      await page.locator(".quick [data-contact]").click();
      await expect(page.locator("footer [href^='mailto:']")).toBeInViewport();
    });
  }
});

/** What stays on the page when one of its modules does not come: [module, its section, the words in it, how many, a section that still works]. */
const MODULES = {
  "": [
    ["home", ".hero", ".word, .bio .more, footer a[href^='mailto:']", 6, ".nav[data-menu]"],
    ["body", ".vn", ".vn .cap .btn", 1, ".hero[data-ready]"],
  ],
  voicenotes: [
    ["body", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
    ["voice", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
    ["trace", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
    ["inside", ".in", ".tell li p", 4, ".story[data-ready]"],
    ["foot", ".nx", ".nx>a[aria-label]", 1, ".story[data-ready]"],
  ],
  lumingo: [
    ["lumingo", ".town", ".town h1, .town h2, .example", 7, ".show.live"],
    ["demo", ".show", ".demo li p", 4, ".town[data-ready]"],
    ["house", ".inner", ".floors li p", 5, ".show.live"],
  ],
} as const;

for (const path of pages) {
  test(`Creative ${path || "home"} stays readable without any one of its modules`, async ({ page }) => {
    test.slow(); // the page opens once for every module
    for (const entry of ["core", "lang"]) { // the page itself does not start
      await test.step(entry, async () => {
        await page.route(`**/js/${entry}.js`, (route) => route.abort());
        await page.goto("/creative/" + path);
        await staticContent(page, path);
        await page.locator(".quick summary").click();
        await expect(page.locator(".quick [data-contact]")).toBeVisible();
        await page.unroute(`**/js/${entry}.js`);
      });
    }
    for (const [entry, section, words, count, live] of MODULES[path]) { // one section fails, the rest works
      await test.step(entry, async () => {
        await page.route(`**/js/${entry}.js`, (route) => route.abort());
        await page.goto("/creative/" + (path ? path + "/" : "") + "en");
        await expect(page.locator(live)).toBeAttached();
        await expect(page.locator(section)).not.toHaveAttribute("data-ready");
        await readable(page, words, count);
        await page.locator(".nav .burger").click();
        await expect(page.locator(".m-contact")).toBeVisible();
        await page.unroute(`**/js/${entry}.js`);
      });
    }
  });
}

test("missing menu retains real project links and access to contacts", { tag: "@compat" }, async ({ page }) => {
  await page.route("**/js/menu.js", (route) => route.abort());
  await page.goto("/creative/en");
  await page.locator(".quick summary").click();
  await page.locator('.quick a[href="voicenotes/en"]').click();
  await expect(page).toHaveURL(/\/creative\/voicenotes\/en$/);
  await page.locator(".quick summary").click();
  await page.locator(".quick [data-contact]").click();
  await expect(page.locator("dialog.ct[open] [href^='mailto:']")).toBeVisible();
});

test("a failed first measure restores moved images and unregisters the scene", async ({ page }) => {
  await page.addInitScript(() => {
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches(".show.live")) throw Error("interrupted measurement");
      return rect.call(this);
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const failed = page.waitForEvent("console", (message) => message.text().includes("interrupted measurement"));
  await page.goto("/creative/lumingo");
  await failed;
  await page.setViewportSize({ width: 600, height: 900 });
  await page.locator(".show").scrollIntoViewIfNeeded();
  await readable(page, ".show:not(.live) .demo li img", 4);
  await expect(page.locator(".show .rig, .show canvas")).toHaveCount(0);
  await page.locator(".floors button").last().click();
  await expect(page.locator(".floors li").last().locator("p")).toBeVisible();
  expect(errors).toEqual([]);
});

test("invalid saved fields do not erase valid siblings or become styles", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("locale", "unsupported");
    localStorage.setItem("lumingo-town", JSON.stringify({ coffee: true, minutes: 45 }));
    sessionStorage.setItem("studio-hello", "unsupported");
    sessionStorage.setItem("studio-scroll", "Infinity");
    sessionStorage.setItem("studio-tint", JSON.stringify([5, "pink", "red"]));
    sessionStorage.setItem("place-go", JSON.stringify({ project: "unknown" }));
  });
  await page.goto("/creative/lumingo");
  await expect(page.locator(".town[data-ready] #m")).toHaveValue("45");
  await expect(page.locator(".hello-box, html[data-hello]")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.goto("/creative/voicenotes");
  await expect(page.locator('[data-tint="5"]')).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--c"))).toBe("#2b69ac");
  expect(await page.evaluate(() => scrollY)).toBe(0);

  // An unrelated three-letter language tag must not match the first two letters of "ru".
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "language", { value: "rup-RO" });
    Object.defineProperty(navigator, "languages", { value: ["rup-RO"] });
    localStorage.setItem("theme-mode", '"dark');
  });
  await page.emulateMedia({ colorScheme: "light" });
  // Creative serves the language of the URL even if the browser prefers another one.
  for (const [path, lang] of [["/", "en"], ["/creative/", "ru"], ["/creative/en", "en"]]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator("html.dark, html[data-theme=dark]")).toHaveCount(0);
    await expect(page.locator("html")).toHaveCSS("color-scheme", /only/); // or Safari on a dark iPhone repaints the light theme
  }
});

test("storage denial preserves language changes and the interactive lesson", async ({ page }) => {
  await page.addInitScript(blockStorage);
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/lumingo");
  for (const lang of ["en", "ru"]) {
    await page.locator(".nav .lng").click();
    await expect(page.locator(`.nav .lng[data-on="${lang}"]`)).toBeVisible();
    await expect(page.locator(".town[data-ready]")).toBeAttached();
  }
  await page.goto("/creative/lumingo/en");
  await page.locator(".nav .vs a").click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page).toHaveURL("/projects/lumingo");

  // A full store may still return the previous choice even though writes fail.
  const full = await page.context().newPage();
  await full.addInitScript(() => {
    localStorage.setItem("locale", "ru");
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "locale") throw new DOMException("full", "QuotaExceededError");
      set.call(this, key, value);
    };
  });
  await full.setViewportSize({ width: 1200, height: 800 });
  await full.goto("/creative/en");
  await full.locator(".nav .vs a").click();
  await expect(full).toHaveURL("/");
  await expect(full.locator("html")).toHaveAttribute("lang", "en");
  await full.close();
});

test("a late language module cannot reopen an expired greeting", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => sessionStorage.setItem("studio-hello", "en"));
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/js/lang.js", async (route) => { await pending; await route.continue(); });
  try {
    await page.goto("/creative/en", { waitUntil: "commit" });
    await expect(page.locator("html")).toHaveAttribute("data-hello", "en");
    await page.clock.fastForward(3500);
    await expect(page.locator("html[data-hello], .hello-box, html.wait")).toHaveCount(0);
    await expect(page.locator(".word")).toBeVisible();
  } finally { release(); }
  await expect(page.locator('.lng[data-on="en"]').first()).toBeAttached();
  await expect(page.locator(".hello-box")).toHaveCount(0);
});

test("a late English dictionary restores the saved scene after load, ahead of the URL fragment", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.addInitScript(() => sessionStorage.setItem("studio-scroll", "2"));
  await page.route("**/js/en.js", async (route) => { await pending; await route.continue(); });
  try {
    await page.goto("/creative/en#about");
  } finally { release(); }
  await expect(page.locator(".nav[data-menu]")).toBeAttached();
  await expect.poll(() => page.evaluate(() => [scrollY / innerHeight, history.scrollRestoration])).toEqual([2, "auto"]);
});

test("a legacy URL keeps parameters and resolves relative links in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const base = "/creative/voicenotes", en = base + "/en";
  const suffix = "?ref=a%2Bb&n=2#about";
  await page.goto(base + "?lang=en&" + suffix.slice(1));
  for (const [index, [lang, dest]] of [["en", en], ["ru", base], ["en", en]].entries()) {
    await expect(page.locator(`.nav .lng[data-on="${lang}"]`)).toBeVisible();
    expect(new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash).toBe(dest + suffix);
    expect(await page.locator(".nav .aka").evaluate((a: HTMLAnchorElement) => new URL(a.href).pathname)).toBe(lang === "en" ? "/creative/en" : "/creative/");
    expect(await page.evaluate(() => new URL("img/portrait.webp", document.baseURI).pathname)).toBe("/creative/img/portrait.webp");
    if (index < 2) await page.locator(".nav .lng").click();
  }
});
