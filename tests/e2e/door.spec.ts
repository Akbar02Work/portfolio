import { expect, test, type Page } from "./fixtures";

type Seen = { name: string; clips: string[]; parts: string[]; sheet: string | null; waited: boolean };
/** Keeps what the transition was given: the outlines of the wave, the parts that travel and the colour the page dissolves into. */
const watch = (page: Page) => page.addInitScript(() => {
  addEventListener("pageswap", (e) => { if ((e as Event & { viewTransition?: ViewTransition }).viewTransition) sessionStorage.setItem("begun", "yes"); });
  addEventListener("pagereveal", (e) => {
    const { viewTransition } = e as Event & { viewTransition?: ViewTransition }, begun = sessionStorage.getItem("begun");
    sessionStorage.removeItem("begun");
    if (!viewTransition) { if (begun) sessionStorage.setItem("dropped", "yes"); return; }
    let waited = false;
    const look = () => {
      if (document.documentElement.classList.contains("door-wait")) { waited = true; requestAnimationFrame(look); return; }
      const all = document.getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, effect: a.effect as KeyframeEffect }));
      const wave = all.find((a) => a.name === "door-spread" || a.name === "door-gather"), way = getComputedStyle(document.documentElement), sheet = document.querySelector<HTMLElement>(".door-sheet");
      const clips = [way.getPropertyValue("--door-shut"), way.getPropertyValue("--door-open")];
      sessionStorage.setItem("seen", JSON.stringify({ name: wave?.name, clips, waited, sheet: sheet?.style.getPropertyValue("--door-from") ?? null, parts: [...new Set(all.map((a) => /\((door-[a-z]+)\)/.exec(a.effect.pseudoElement ?? "")?.[1]).filter(Boolean))] }));
    };
    viewTransition.ready.then(() => requestAnimationFrame(look), () => sessionStorage.setItem("seen", JSON.stringify({ skipped: true })));
  });
});
const dropped = (page: Page) => page.evaluate(() => sessionStorage.getItem("dropped") !== null).catch(() => false);
/** A test of the crossing. On a busy machine Chrome now and then begins the transition on the old page and drops it before the new one shows,
 *  which then opens plainly. Only that is tried again: a transition that was not begun, or went wrong, fails at once. */
const crossing = (title: string, body: (page: Page) => Promise<void>) => test(title, async ({ page }) => {
  await watch(page);
  for (let left = 3; ; left--) {
    try { await body(page); return; } catch (error) { if (left === 1 || !await dropped(page)) throw error; }
  }
});
const seen = async (page: Page) => {
  await expect.poll(async () => await dropped(page) || await page.evaluate(() => sessionStorage.getItem("seen") !== null)).toBe(true);
  if (await dropped(page)) throw new Error("The browser dropped the transition");
  return page.evaluate(() => { const v = JSON.parse(sessionStorage.getItem("seen")!); sessionStorage.removeItem("seen"); return v; }) as Promise<Seen>;
};
/** Opens a page from outside, so that only the switch makes a transition. */
const start = async (page: Page, path: string, locale = "ru") => {
  await page.goto(path);
  await page.evaluate((l) => { localStorage.setItem("locale", l); sessionStorage.clear(); }, locale);
  await page.goto("about:blank"); await page.goto(path);
};
/** The middle and the width of an `xywh()` outline. */
const outline = (clip: string) => { const [x, , width] = /xywh\(([^)]*?) round/.exec(clip)![1].split(" ").map(parseFloat); return { middle: x + width / 2, width }; };
const middleOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { middle: r.left + r.width / 2, width: r.width }; });
const SWITCH = "[data-version-switch] a:visible, .nav .vs a:visible";
const settled = async (page: Page) => { await expect(page.locator("html")).not.toHaveClass(/door/); await expect(page.locator(".door-sheet")).toHaveCount(0); };

test("the switch opens the same page of the other version, in the same language", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [locale, prefix, suffix] of [["en", "", "/en"], ["ru", "/ru", ""]] as const) {
    // English has addresses of its own in Creative; Russian keeps the plain ones.
    for (const [business, creative] of [[prefix || "/", suffix ? "/creative/en" : "/creative/"], [`${prefix}/projects/voicenotes`, `/creative/voicenotes${suffix}`], [`${prefix}/projects/lumingo`, `/creative/lumingo${suffix}`]]) {
      await start(page, business, locale);
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === creative);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await page.locator(SWITCH).click();
      await expect(page).toHaveURL((url) => url.pathname === business);
    }
  }
});

crossing("the wave spreads from the arch, the portrait travels with it and Back returns the same way", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, "/ru");
  const arch = await middleOf(page, "[data-door-arch]");

  await page.locator(".door-link").hover();
  await expect(page.locator(".door-glow")).toHaveCSS("opacity", "1");
  await page.locator(".door-link").click();
  await expect(page).toHaveURL(/\/creative\/$/);
  const there = await seen(page), [from, to] = there.clips.map(outline);
  expect(there.name).toBe("door-spread");
  expect(from.middle).toBeCloseTo(arch.middle, 0);
  expect(from.width).toBeCloseTo(arch.width, 0);
  expect(to.middle).toBeCloseTo(arch.middle, 0); // the centre never leaves the arch
  expect(to.width).toBeGreaterThan(2 * arch.middle);
  expect(there.parts).toEqual(expect.arrayContaining(["door-man", "door-nav"]));
  await settled(page);

  await page.goBack();
  await expect(page).toHaveURL(/\/ru$/);
  const back = await seen(page);
  expect(back.name).toBe("door-gather");
  expect(outline(back.clips[0]).middle).toBeCloseTo(arch.middle, 0);
  expect(back.parts).toEqual(expect.arrayContaining(["door-man", "door-nav"]));
  await settled(page);
});

for (const [slug, colour] of [["voicenotes", /197,? 44,? 94/], ["lumingo", /./]] as const) {
  crossing(`on a project the door is its icon: ${slug}`, async (page) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await start(page, `/ru/projects/${slug}`);
    const icon = await middleOf(page, "[data-door-icon]");
    await page.locator(SWITCH).click();
    await expect(page).toHaveURL(new RegExp(`/creative/${slug}$`));
    const there = await seen(page), [from, to] = there.clips.map(outline);
    expect(from.middle).toBeCloseTo(icon.middle, 0);
    expect(from.width).toBeCloseTo(icon.width, 0);
    expect(to.middle).toBeCloseTo(icon.middle, 0);
    expect(there.parts).not.toContain("door-man");
    await settled(page);

    await page.locator(SWITCH).click();
    await expect(page).toHaveURL(new RegExp(`/ru/projects/${slug}$`));
    const back = await seen(page);
    expect(back.name).toBe("door-gather");
    expect(back.sheet).toMatch(colour);
    expect(outline(back.clips[0]).middle).toBeCloseTo(icon.middle, 0);
    expect(outline(back.clips[0]).width).toBeCloseTo(icon.width, 0);
    await settled(page);
  });
}

crossing("a scene of Creative dissolves into its own colour, which draws together into the arch at the top of the page", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, "/creative/");
  await page.locator(".pin.vn").evaluate((el) => { scrollTo({ top: scrollY + el.getBoundingClientRect().top + 600, behavior: "instant" }); return new Promise((r) => { setTimeout(r, 600); }); });
  await page.locator(SWITCH).click();
  await expect(page).toHaveURL(/\/ru$/);
  const { name, sheet, clips, parts } = await seen(page), arch = await middleOf(page, "[data-door-arch]");
  expect(name).toBe("door-gather");
  expect(sheet).toMatch(/197,? 44,? 94/); // the crimson of AI Voice Notes
  expect(outline(clips[0]).middle).toBeCloseTo(arch.middle, 0);
  expect(outline(clips[0]).width).toBeCloseTo(arch.width, 0);
  expect(parts).toContain("door-man"); // he was not there and rises in front of the arch
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await settled(page);
});

crossing("without the arch and the icon on the screen the wave starts at the switch and leaves the portrait at home", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const path of ["/ru", "/ru/projects/voicenotes"]) {
    await start(page, path);
    const source = page.locator(path === "/ru" ? "[data-door-arch]" : "[data-door-icon]");
    await expect(source).toBeInViewport();
    await page.waitForFunction(() => document.documentElement.scrollHeight >= innerHeight + 1400);
    await page.evaluate(() => scrollTo({ top: 1400, behavior: "instant" }));
    await expect(source).not.toBeInViewport();
    const link = await middleOf(page, "[data-version-switch] a:visible");
    await page.locator(SWITCH).click();
    await expect(page).toHaveURL(/\/creative\//);
    const { clips, parts } = await seen(page);
    for (const clip of clips) expect(outline(clip).middle).toBeCloseTo(link.middle, 0);
    expect(parts).not.toContain("door-man");
    await settled(page);
  }
});

crossing("from the hidden versions the dialog closes first and the wave is the usual one", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, "/ru");
  const arch = await middleOf(page, "[data-door-arch]");
  await page.locator(".site-navbar a").first().click({ clickCount: 3 });
  await page.locator("[data-hidden-version]").first().click();
  await expect(page).toHaveURL(/\/creative\/$/);
  const { name, clips, parts } = await seen(page);
  expect(name).toBe("door-spread");
  expect(outline(clips[0]).middle).toBeCloseTo(arch.middle, 0);
  expect(parts).toEqual(expect.arrayContaining(["door-man", "door-nav"]));
  await settled(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/ru$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

crossing("a press during the transition ends it and is not lost", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, "/ru");
  await page.route("**/door/door.css", async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, body: (await r.text()).replace("--door-time:.9s", "--door-time:9s") }); });
  await page.locator(SWITCH).click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).toHaveClass(/door-in/);
  await page.waitForTimeout(700);
  const at = await middleOf(page, ".nav .vs a");
  await page.mouse.click(at.middle, 27);
  await expect(page).toHaveURL(/\/ru$/, { timeout: 4000 });
});

crossing("the colour waits until a slow project page is drawn", async (page) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page, "/creative/voicenotes");
  await page.route("**/assets/ProjectDetail-*.js", async (route) => { await new Promise((r) => { setTimeout(r, 700); }); await route.continue(); });
  await page.locator(SWITCH).click();
  await expect(page).toHaveURL(/\/ru\/projects\/voicenotes$/);
  const { name, waited, clips } = await seen(page), icon = await middleOf(page, "[data-door-icon]");
  expect(waited).toBe(true);
  expect(name).toBe("door-gather");
  expect(outline(clips[0]).middle).toBeCloseTo(icon.middle, 0);
  await settled(page);
});

test("the words of the version switch look the same in both versions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const words = () => page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.querySelectorAll<HTMLElement>(":is(.site-navbar,.nav) [data-door-word]")].filter((el) => el.offsetWidth).map((el) => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { word: el.dataset.doorWord, text: el.textContent, x: r.x, y: r.y, width: r.width, style: [s.fontSize, s.fontWeight, s.letterSpacing, s.textTransform, s.fontFamily.split(",")[0].replaceAll('"', "")] };
    });
  });
  for (const [locale, path] of [["ru", "/ru"], ["en", "/"]] as const) {
    await page.goto(path);
    await page.evaluate((l) => localStorage.setItem("locale", l), locale);
    await page.goto(path);
    const business = await words();
    await page.goto("/creative/");
    const creative = await words();
    expect(business).toHaveLength(2);
    creative.forEach((c, i) => {
      const b = business[i];
      expect([c.word, c.text, c.style]).toEqual([b.word, b.text, b.style]);
      for (const key of ["x", "y", "width"] as const) expect(Math.abs(c[key] - b[key]), `${locale} ${c.word} ${key}`).toBeLessThanOrEqual(1);
    });
  }
});

test("with reduced motion the door opens at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ru");
  await page.locator("[data-version-switch] a:visible").click();
  await expect(page).toHaveURL(/\/creative\/$/);
  await expect(page.locator("html")).not.toHaveClass(/door/);
});
