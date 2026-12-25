import { expect, test, type Page } from "./fixtures";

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
    await readable(page, ".demo li p", 6);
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

for (const path of pages) {
  for (const entry of ["core", "lang"]) {
    test(`missing ${entry}.js keeps ${path || "home"} readable`, async ({ page }) => {
      await page.route(`**/js/${entry}.js`, (route) => route.abort());
      await page.goto("/creative/" + path);
      await staticContent(page, path);
      await page.locator(".quick summary").click();
      await expect(page.locator(".quick [data-contact]")).toBeVisible();
    });
  }
}

for (const [path, entry, fallback, selector, count, live] of [
  ["", "home", ".hero", ".word, .bio .more, footer a[href^='mailto:']", 6, ".nav[data-menu]"],
  ["", "body", ".vn", ".vn .cap .btn", 1, ".hero[data-ready]"],
  ["voicenotes", "body", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
  ["voicenotes", "voice", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
  ["voicenotes", "trace", ".story", ".story h1, .story h2", 6, ".in[data-ready]"],
  ["voicenotes", "inside", ".in", ".tell li p", 4, ".story[data-ready]"],
  ["voicenotes", "foot", ".nx", ".nx>a[aria-label]", 1, ".story[data-ready]"],
  ["lumingo", "lumingo", ".town", ".town h1, .town h2, .example", 7, ".show.live"],
  ["lumingo", "demo", ".show", ".demo li p", 6, ".town[data-ready]"],
  ["lumingo", "house", ".inner", ".floors li p", 5, ".show.live"],
] as const) {
  test(`isolates failed ${entry}.js on Creative ${path || "home"}`, async ({ page }) => {
    await page.route(`**/js/${entry}.js`, (route) => route.abort());
    await page.goto("/creative/" + (path ? path + "/" : "") + "en");
    await expect(page.locator(live)).toBeAttached();
    await expect(page.locator(fallback)).not.toHaveAttribute("data-ready");
    await readable(page, selector, count);
    await page.locator(".nav .burger").click();
    await expect(page.locator(".m-contact")).toBeVisible();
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
  await readable(page, ".show:not(.live) .demo li img", 6);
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
});

test("storage denial preserves language changes and the interactive lesson", async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ["sessionStorage", "localStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("blocked", "SecurityError"); } });
    }
  });
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/creative/lumingo");
  for (const lang of ["en", "ru"]) {
    await page.locator(".nav .lng").click();
    await expect(page.locator(`.nav .lng[data-on="${lang}"]`)).toBeVisible();
    await expect(page.locator(".town[data-ready]")).toBeAttached();
  }
});

test("late language imports in both directions cannot reopen an expired greeting", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/creative/?ref=studio#about");
  for (const lang of ["en", "ru"]) {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/js/lang.js", async (route) => { await pending; await route.continue(); }, { times: 1 });
    const commit = page.waitForEvent("framenavigated", (frame) => frame === page.mainFrame() && frame.url().includes("#about") && frame.url().includes("/en?") === (lang === "en"));
    await page.locator(".nav .lng").click();
    await commit;
    try {
      await expect(page.locator(`html[data-hello="${lang}"]`)).toBeAttached();
      await expect(page.locator("html[data-hello], .hello-box, html.wait")).toHaveCount(0, { timeout: 5000 });
      await expect(page.locator(".word")).toBeVisible();
    } finally { release(); }
    await expect(page.locator(`.lng[data-on="${lang}"]`).first()).toBeAttached();
    await expect(page.locator(".hello-box")).toHaveCount(0);
    expect(new URL(page.url()).search + new URL(page.url()).hash).toBe("?ref=studio#about");
  }
});

test("the name remains visible while the display font is pending", async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/fonts/sofia-xc-*.woff2", async (route) => { await pending; await route.continue(); });
  try {
    await page.goto("/creative/", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".ab[data-ready]")).toBeAttached();
    await expect(page.locator(".word")).toBeVisible();
    await expect(page.locator(".word span")).toHaveCount(0);
  } finally { release(); }
  await expect(page.locator(".word span")).toHaveCount(5);
});

for (const path of pages) {
  test(`legacy ${path || "home"} URL keeps parameters and resolves relative links in both languages`, async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const base = "/creative/" + path, en = base + (path ? "/en" : "en");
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
}

for (const language of ["ru", "en"]) {
  const part = language === "en" ? "/en" : "";
  test(`speech words, timestamps and traces match the ${language} recordings`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/creative/voicenotes" + part);
    const result = await page.evaluate(async (locale) => {
      const { STORY } = await import(new URL("app.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
      const { PRINT, STEP } = await import(new URL("trace.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
      const durations = await Promise.all([[locale, STORY.voice], ["name", "audio/name.mp4"]].map(async ([name, src]) => {
        const media = document.createElement("audio");
        media.preload = "metadata";
        await new Promise<void>((resolve, reject) => {
          media.onloadedmetadata = () => resolve();
          media.onerror = () => reject(new Error(src));
          media.src = src;
        });
        const raw = PRINT[name];
        return { duration: media.duration, trace: raw.length / 2 * STEP, valid: /^([0-9A-Z]{2})+$/.test(raw) };
      }));
      return { words: STORY.words as [string, number, string][], end: STORY.end, durations,
        letters: document.querySelectorAll(".mine p span").length };
    }, language);
    for (const { duration, trace, valid } of result.durations) {
      expect(valid).toBe(true);
      expect(Math.abs(duration - trace)).toBeLessThan(0.1);
    }
    expect(result.end).toBeLessThanOrEqual(result.durations[0].duration);
    expect(result.letters).toBe(result.words.filter((word) => word[2] === "k").length);
    let last = -1;
    for (const [text, t, kind] of result.words) {
      expect(text.trim()).not.toBe("");
      expect(["k", "f", "h"]).toContain(kind);
      expect(t).toBeGreaterThan(last);
      expect(t).toBeLessThan(result.end);
      last = t;
    }
  });

  test(`the ${language} town fits its atlas and translates a repeat visit`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lumingo-town", JSON.stringify({ minutes: 41, coffee: ["en", "ru", 5] })));
    await page.goto("/creative/lumingo" + part);
    await expect(page.locator(".intro h1")).toHaveText(language === "en" ? "Your coffee is on the table" : "Ваш кофе уже на столе");
    await expect(page.locator("#m")).toHaveValue("25");
    await expect(page.locator(".again")).toHaveText(language === "en" ? "Order again" : "Заказать ещё раз");
    const result = await page.evaluate(async () => {
      const load = (name: string) => import(new URL(`${name}.js`, document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
      const [{ build }, { poses, artwork }, { missing }, { orders }] = await Promise.all([
        load("town-build"), load("town"), load("lang"), load("town-lesson"),
      ]);
      await document.fonts.load("900 100px Unbounded", "AaЯя");
      const world = build(), pets = poses();
      await Promise.all(pets.map(({ m }: { m: HTMLImageElement }) => m.decode()));
      const { cells } = artwork(world, pets, 0.5);
      const outside = [];
      for (const [name, { u, v, w, h }] of cells) {
        if (!(u >= 0 && v >= 0 && w > 0 && h > 0 && u + w <= 1 && v + h <= 1)) outside.push(name);
      }
      return { missing: missing(), outside, count: cells.size,
        correct: Object.values(orders).includes(document.querySelector(".example")?.textContent) };
    });
    expect(result.count).toBeGreaterThan(0);
    expect(result).toMatchObject({ missing: [], outside: [], correct: true });
  });
}
