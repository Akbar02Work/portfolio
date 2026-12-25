import { expect, resizeAndSettle, test, type Page } from "./fixtures";

/** Puts the page at `s` screens of the walk through the town. */
const at = (page: Page, s: number) => page.evaluate((v) => {
  const town = document.querySelector<HTMLElement>(".town")!;
  scrollTo({ top: (v / 9.2) * (town.offsetHeight - innerHeight), behavior: "instant" });
}, s);
const ready = (page: Page) => expect(page.locator(".town")).toHaveClass(/ready|plain/);
const open = async (page: Page) => { await page.goto("/creative/lumingo"); await ready(page); };
const order = async (page: Page, words: string[]) => {
  await expect(page.locator(".tray")).toBeInViewport({ ratio: 1 }); // the pocket slides in; a click before that would scroll the page away from the cafe
  for (const w of words) {
    // a click on a word still in flight is retried by Playwright with a scroll, which leaves the cafe
    const chip = page.locator(`.order.open .tray .chip[data-w=${w}]`);
    await expect(chip).toBeEnabled();
    await expect.poll(() => chip.evaluate((el) => el.getAnimations().some((a) =>
      a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity,
    ))).toBe(false);
    await chip.click();
  }
};

for (const locale of ["ru-RU", "en-US"]) {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    test.describe(`Lumingo town ${locale} ${viewport.width}`, () => {
      test.use({ locale, viewport });
      test("opens whole, translated and without errors", async ({ page }) => {
        const problems: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
        page.on("pageerror", (e) => problems.push(e.message));
        await open(page);
        const englishLesson = locale === "ru-RU";
        await expect(page.locator(".intro h1")).toHaveText(englishLesson ? "Закажите кофе на английском" : "Order a coffee in Russian");
        await expect(page.locator(".tray .chip")).toHaveText(englishLesson
          ? ["a coffee", "Hello!", "please", "Can I get"]
          : ["кофе", "Здравствуйте!", "пожалуйста", "Можно"]);
        await expect(page.locator(".chip").first()).toHaveAttribute("lang", englishLesson ? "en" : "ru");
        for (const s of [0, 1.6, 2.9, 4, 5.2, 6.7, 8.2, 9.2]) { await at(page, s); await page.waitForTimeout(120); }
        expect(await page.evaluate(async () => {
          const lang = await import(new URL("lang.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href);
          return { missing: lang.missing(), sideways: document.documentElement.scrollWidth - innerWidth };
        })).toEqual({ missing: [], sideways: 0 });
        expect(problems).toEqual([]);
      });
    });
  }
}

test("Lumingo town: words are picked up on the way and given back on the way home", async ({ page }) => {
  await open(page);
  for (const [s, n] of [[0, 0], [1.8, 1], [3, 2], [4.2, 3], [5.4, 4], [1.8, 1]]) { await at(page, s); await expect(page.locator(".chip.got")).toHaveCount(n); }
});

test("Lumingo town: a wrong order gets a hint and goes back, a right one brings the coffee", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7);
  await order(page, ["cafe", "hola", "favor", "quisiera"]);
  await expect(page.locator(".order")).not.toHaveClass(/done/);
  await expect(page.locator(".line .chip")).toHaveCount(0);
  await order(page, ["hola", "favor", "quisiera", "cafe"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  await expect(page.locator(".chip:enabled")).toHaveCount(0);
});

test("Lumingo town: what was right at the start stays in the order, only the rest goes back", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7);
  await order(page, ["hola", "cafe", "quisiera", "favor"]);
  await expect(page.locator(".tell")).toHaveText("Good start. “Можно” comes next.");
  await expect(page.locator(".line .chip")).toHaveText(["Здравствуйте!"]);
  await order(page, ["quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

test("Lumingo town remembers its guest: the coffee, the bridge and the next task", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await expect(page.locator(".intro .next")).toBeHidden();
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  await at(page, 8.8); await page.locator("#m").fill("45");
  await at(page, 0); await page.reload(); await ready(page);
  await expect(page.locator(".intro h1")).toHaveText("Your coffee is on the table");
  await expect(page.locator(".intro .next")).toHaveAttribute("href", "https://www.lumingo.me/en");
  await expect(page.locator("#m")).toHaveValue("45");
  await at(page, 6.7);
  await expect(page.locator(".line .chip")).toHaveCount(4);
  // The saved chips exist before the card slides in. Clicking offscreen makes
  // Playwright scroll the sticky scene past the cafe and disables the tray.
  await expect(page.locator(".ask.on")).toHaveCSS("transform", "none");
  await expect(page.locator(".again")).toBeInViewport({ ratio: 1 });
  await page.locator(".again").click();
  await expect(page.locator(".order")).not.toHaveClass(/done/);
  await expect(page.locator(".tray .chip:enabled")).toHaveCount(4);
  await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

for (const [width, height] of [[1280, 800], [402, 706], [320, 568], [844, 390], [568, 320]]) {
  test(`Lumingo town: the logo after the order fits its card and leads to the app at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(page.locator(".brand")).toBeHidden();
    await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
    const fits = async () => {
      await expect(page.locator(".brand .wm")).toHaveAttribute("href", "https://www.lumingo.me/en");
      await expect(page.locator(".brand .wm b")).toHaveCSS("transform", "none"); // the name has slid out
      expect(await page.locator(".ask").evaluate((card) => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect(), { top, bottom, right } = card.getBoundingClientRect();
        const name = card.querySelector<HTMLElement>(".wm span")!;
        return { whole: name.scrollWidth <= name.clientWidth, inside: box(".wm").right <= right, bar: top >= box(".nav").bottom - 1, line: bottom <= box(".line").top, tap: Math.min(box(".disc").width, box(".wm").height) >= 44 };
      })).toEqual({ whole: true, inside: true, bar: true, line: true, tap: true });
    };
    await fits();
    // There is no recording of the name yet: the sign winks and does not promise a sound.
    const sign = page.locator(".brand .disc");
    if (await sign.getAttribute("data-sound") === "") {
      await expect(sign).toHaveAccessibleName("Lumi, jump");
      await sign.click(); await expect(sign).toHaveClass(/wink/); await expect(sign).not.toHaveClass(/wink/);
    }
    await page.reload(); await ready(page); await at(page, 6.7);
    await expect(page.locator(".again")).toBeVisible(); await fits();
    await page.locator(".again").click();
    await expect(page.locator(".brand")).toBeHidden();
  });
}

test("Lumingo town: a recording of the name plays, stops on a second press and fades out when the page moves on", async ({ page }) => {
  await page.route("**/creative/lumingo", async (route) => { const answer = await route.fetch(); await route.fulfill({ response: answer, body: (await answer.text()).replace(/data-sound="[^"]*"/, 'data-sound="audio/name.mp4"') }); });
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { this.dispatchEvent(new Event("play")); Object.defineProperty(this, "paused", { value: false, configurable: true }); return Promise.resolve(); };
    HTMLMediaElement.prototype.pause = function () { Object.defineProperty(this, "paused", { value: true, configurable: true }); };
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  const sign = page.locator(".brand .disc");
  await expect(sign).toHaveAccessibleName("Hear the name");
  // A click during the scale-in can auto-scroll the pinned scene out of the café.
  await expect(sign).toHaveCSS("scale", "1");
  await expect(sign).toBeInViewport({ ratio: 1 });
  await sign.click(); await expect(sign).toHaveAccessibleName("Stop reading the name");
  await sign.click(); await expect(sign).toHaveAccessibleName("Hear the name");
  await sign.click(); await at(page, 8.8); await expect(sign).toHaveAttribute("aria-label", "Hear the name");
});

test("Lumingo town: word cards carry a meaning, and nothing on the page is read aloud", async ({ page }) => {
  await page.addInitScript(() => { speechSynthesis.speak = () => { document.documentElement.dataset.spoke = "1"; }; });
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page); await at(page, 6.7);
  await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
  await expect(page.locator("html")).not.toHaveAttribute("data-spoke");
  await expect(page.locator(".town article h2")).toHaveCount(4);
  await expect(page.locator(".town article p")).toHaveCount(4);
  await expect(page.locator(".town article button")).toHaveCount(0);
});

/** Puts the pinned scene `n` of "Take a look inside the app" on the screen, 0 is its title. */
const scene = async (page: Page, n: number) => {
  await page.locator(".show.live").waitFor({ state: "attached" });
  await page.evaluate((k) => { const el = document.querySelector<HTMLElement>(".show")!, room = el.offsetHeight - innerHeight, { scene } = el as unknown as { scene: { to: (n: number) => number } }; scrollTo({ top: el.offsetTop + room * scene.to(k), behavior: "instant" }); }, n);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", String(n));
  if (n) await expect(page.locator(".show .demo li").nth(n - 1)).toHaveCSS("opacity", "1"); // its words have come in
};

for (const [width, height] of [[1280, 800], [1024, 768], [844, 390], [768, 1024], [390, 664], [320, 568]]) {
  test(`Lumingo app: every scene fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem("locale", "ru")); // the longer words
    await open(page);
    await scene(page, 0);
    const computer = width > 900 && height > 500; // a computer starts with a laptop and ends with the phone, a phone shows the phone only
    if (computer) await expect(page.locator(".show")).toHaveClass(/pc/); else await expect(page.locator(".show .rig")).toHaveClass(/solid/);
    for (let n = 1; n <= 6; n++) {
      await scene(page, n);
      const laptop = computer && n <= 3;
      await expect(page.locator(".show .rig")).toHaveCSS("opacity", laptop ? "0" : "1");
      if (laptop) await expect(page.locator(".show .lap")).toHaveAttribute("data-view", String(n)); // the picture is on the display
      else await expect(page.locator(".show .fr > img.on")).toHaveAttribute("src", new RegExp(`lumingo-${n}-m\\.webp$`));
      expect(await page.locator(".show").evaluate((el, [i, pc]) => {
        const box = (q: string, k = 0) => el.querySelectorAll(q)[k].getBoundingClientRect(), words = box(".demo li", i), lumi = box(".lumi"), links = document.querySelector(".nav div")!.getBoundingClientRect();
        const apart = (a: DOMRect, b: DOMRect) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
        return {
          inside: words.left >= 0 && words.right <= innerWidth && words.top >= 50 && words.bottom <= innerHeight, others: [...el.querySelectorAll(".demo li")].filter((li, k) => k !== i && +getComputedStyle(li).opacity > 0).length,
          phone: pc || apart(words, box(".rig .ph")), lumi: apart(words, lumi), links: apart(lumi, links), buttons: el.querySelectorAll("button").length,
        };
      }, [n - 1, laptop] as const)).toEqual({ inside: true, others: 0, phone: true, lumi: true, links: true, buttons: 0 });
    }
  });
}

test("Lumingo app: on a computer the laptop closes and the phone takes over", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const show = page.locator(".show");
  await scene(page, 3); await expect(show).not.toHaveClass(/both|late/);
  await page.evaluate(() => { const el = document.querySelector<HTMLElement>(".show")!, { scene } = el as unknown as { scene: { to: (n: number) => number } }; scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * scene.to(3.55), behavior: "instant" }); });
  await expect(show).toHaveClass(/both/); // they change places in front of the visitor
  await scene(page, 4); await expect(show).toHaveClass(/late/);
  await expect(page.locator(".show .rig")).toHaveClass(/solid/);
  await expect(page.locator(".show .ph")).not.toHaveClass(/turned/);
  await scene(page, 3); await expect(page.locator(".show .rig")).toHaveCSS("opacity", "0");
});

test("Lumingo app: Lumi sits on the edge while the device moves under her", async ({ page }) => {
  await open(page);
  await scene(page, 2);
  await page.locator(".lap[data-view='2']").waitFor();
  // from one side of the page to the other: she leans, never leaves the upper edge of the lid, and comes to rest
  const seen = await page.evaluate(() => new Promise<{ lean: number; high: number }>((done) => {
    const el = document.querySelector<HTMLElement>(".show")!, lumi = el.querySelector<HTMLElement>(".lumi")!, room = el.offsetHeight - innerHeight, { scene } = el as unknown as { scene: { to: (n: number) => number } }, tops: number[] = [];
    let lean = 0, elapsed = 0, last = performance.now(), arrival = 0;
    const skew = () => Math.abs(parseFloat(lumi.style.transform.split("skewX(")[1]));
    const frame = (now: number) => {
      // Match the spring's maximum time step so slow rendering still samples the full move.
      elapsed += Math.min(32, Math.max(0, now - last)); last = now;
      const t = Math.min(1, elapsed / 700);
      if (!arrival) {
        scrollTo({ top: el.offsetTop + room * scene.to(2 + t), behavior: "instant" });
        if (t === 1) arrival = now;
      }
      lean = Math.max(lean, skew()); tops.push(parseFloat(lumi.style.transform.split(",")[1]));
      if (!arrival || now - arrival < 700) requestAnimationFrame(frame);
      else done({ lean, high: Math.min(tops[0], tops.at(-1)!) - Math.min(...tops) });
    };
    requestAnimationFrame(frame);
  }));
  expect(seen.lean).toBeGreaterThan(1); expect(seen.lean).toBeLessThan(12);
  expect(seen.high).toBeLessThan(12);
  await expect.poll(() => page.locator(".show .lumi").evaluate((el) =>
    Math.abs(parseFloat((el as HTMLElement).style.transform.split("skewX(")[1]))
  )).toBeLessThan(0.1);
});

test("Lumingo app: the phone turns by hand and comes back to face you", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page);
  await scene(page, 2);
  const phone = page.locator(".show .ph"), box = (await page.locator(".grab").boundingBox())!, y = box.y + 40, x = box.x + 20;
  await expect(phone).not.toHaveClass(/turned/);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + box.width * 0.9, y, { steps: 8 });
  await expect(phone).toHaveClass(/turned/);
  await page.mouse.up();
  await expect(phone).not.toHaveClass(/turned/);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", "2");
});

test("Lumingo app: the laptop turns by hand, its screen goes with it", async ({ page }) => {
  await open(page);
  await scene(page, 2);
  const laptop = page.locator(".show .lap"), box = (await page.locator(".grab").boundingBox())!, x = box.x + 20, y = box.y + box.height * 0.8;
  await expect(laptop).toHaveAttribute("data-side", "front");
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + box.width * 0.9, y, { steps: 8 });
  await expect(laptop).toHaveAttribute("data-side", "back");
  await page.mouse.up();
  await expect(laptop).toHaveAttribute("data-side", "front");
});

for (const [name, width, height] of [["phone", 390, 664], ["laptop", 960, 600]] as const) {
  test(`Lumingo app: the ${name} tips up and down in the hand and stands up again`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await scene(page, 1);
    // Lumi sits on the upper edge, so she goes where it goes
    const lumi = page.locator(".show .lumi"), top = async () => (await lumi.boundingBox())!.y, box = (await page.locator(".grab").boundingBox())!, x = box.x + 20, y = box.y + 40;
    const rest = await top();
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y + 240, { steps: 8 });
    await expect.poll(async () => Math.abs((await top()) - rest)).toBeGreaterThan(12);
    await page.mouse.up();
    await page.mouse.move(width / 2, height / 2); // neutralize the separate hover tilt
    await expect.poll(async () => Math.abs((await top()) - rest), { timeout: process.env.CI ? 40_000 : 5_000 }).toBeLessThan(3);
  });
}

test("Lumingo app: without motion the scenes change with no turn in between", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await scene(page, 1);
  for (let i = 0; i <= 12; i++) {
    await page.evaluate((k) => { const el = document.querySelector<HTMLElement>(".show")!, { scene } = el as unknown as { scene: { to: (n: number) => number } }; scrollTo({ top: el.offsetTop + (el.offsetHeight - innerHeight) * scene.to(1 + k / 12), behavior: "instant" }); }, i);
    await page.waitForTimeout(60);
    await expect(page.locator(".show .ph")).not.toHaveClass(/turned/);
    expect(await page.locator(".show .demo li").evaluateAll((all) => all.filter((li) => +getComputedStyle(li).opacity > 0).length)).toBe(1);
  }
});

for (const locale of ["ru", "en"]) {
  test(`Lumingo: the label and arrow fit across narrow phone sizes (${locale})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem("locale", l), locale);
    await open(page);
    for (const width of [320, 360, 374, 375, 390, 420, 421]) {
      await page.setViewportSize({ width, height: 568 });
      const fit = await page.locator(".btn.go").evaluate(async (el) => {
        await document.fonts.ready;
        const style = getComputedStyle(el), arrow = getComputedStyle(el, "::after");
        const label = document.createRange();
        label.selectNodeContents(el.lastChild!);
        const space = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
          - parseFloat(style.columnGap) - parseFloat(arrow.width);
        return {
          overflow: el.scrollWidth - el.clientWidth,
          arrow: arrow.content !== "none" && parseFloat(arrow.width) > 0,
          fits: label.getBoundingClientRect().width <= space + 1,
        };
      });
      expect(fit, `${width}px`).toEqual({ overflow: 0, arrow: true, fits: true });
    }
  });
}

test("Lumingo house: a floor opens by its name or its room, one at a time", async ({ page }) => {
  await open(page);
  const names = page.locator(".floors button"), rooms = page.locator(".room");
  await expect(names).toHaveCount(5); await expect(rooms).toHaveCount(5);
  await names.nth(3).click();
  await expect(rooms.nth(3)).toHaveClass(/on/);
  await rooms.nth(1).click();
  await expect(names.nth(1)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".floors [aria-expanded=true]")).toHaveCount(1);
  await expect(page.locator(".room.on")).toHaveCount(1);
  await page.waitForTimeout(5000);
  await expect(rooms.nth(1)).toHaveClass(/on/); // the lift no longer leaves by itself
});

test("Lumingo house: the lift rides by itself, and stands still without motion", async ({ page }) => {
  await open(page);
  await page.locator(".plan").scrollIntoViewIfNeeded();
  await expect(page.locator(".room").nth(1)).toHaveClass(/on/, { timeout: 8000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(5000);
  await expect(page.locator(".room").nth(1)).toHaveClass(/on/);
  await open(page);
  await page.locator(".plan").scrollIntoViewIfNeeded();
  await page.waitForTimeout(5200);
  await expect(page.locator(".room").first()).toHaveClass(/on/);
});

test("Lumingo town: the minutes of a day decide if the bridge is enough", async ({ page }) => {
  await open(page); await at(page, 8.6);
  const sum = async (m: string) => { await page.locator("#m").fill(m); return [await page.locator(".sum b").textContent(), (await page.locator(".verdict").textContent())!.trim()]; };
  const short = await sum("25"), closer = await sum("30"), enough = await sum("40"), more = await sum("50");
  expect([short[0], closer[0], enough[0], more[0]]).toEqual(["130", "156", "209", "261"]);
  expect([short[1], closer[1], enough[1], more[1]]).toEqual(["50 hours short. Study 35 minutes a day and you will make it", "24 hours short. Study 35 minutes a day and you will make it", "Your hours add up to B1", "Your hours add up to B1"]);
});

test("Lumingo town works without WebGL and without motion", { tag: "@compat" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, self, args) => (args[0] === "webgl2" ? null : Reflect.apply(f, self, args)) }); });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await open(page); await expect(page.locator(".town")).toHaveClass(/plain/);
  await at(page, 1.7);
  await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
  await expect.poll(() => page.locator(".still").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
  await expect(page.locator(".order")).toHaveClass(/done/);
});

test("Lumingo town keeps the lesson and controls apart after rotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("locale", "ru"));
  await open(page);
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
    await resizeAndSettle(page, width, height);
    for (const [s, card, controls] of [
      [2.9, "article.on", ".tray"],
      [6.7, ".ask.on", ".line"],
    ] as const) {
      await at(page, s);
      const panel = page.locator(card);
      await expect(panel).toBeInViewport({ ratio: 1 });
      await expect(page.locator(controls)).toBeInViewport({ ratio: 1 });
      if (s === 6.7) await expect(page.locator(".tray")).toBeInViewport({ ratio: 1 });
      const { top, bottom, nav, next } = await panel.evaluate((el, selector) => {
        const { top, bottom } = el.getBoundingClientRect();
        const nav = document.querySelector(".nav")!.getBoundingClientRect().bottom;
        const next = document.querySelector(selector)!.getBoundingClientRect().top;
        return { top, bottom, nav, next };
      }, controls);
      expect(top).toBeGreaterThanOrEqual(nav);
      expect(bottom).toBeLessThan(next);
    }
    await at(page, 8.6);
    await expect(page.locator(".mins")).toBeInViewport({ ratio: 1 });
  }
});

test("Lumingo town: the sun crosses the sky and sets, then the moon rises", async ({ page }) => {
  await open(page);
  const path = await page.evaluate(async () => { const { orbit } = await import(/* @vite-ignore */ new URL("town-plan.js", document.querySelector<HTMLScriptElement>("script[type=module]")!.src).href); return [true, false].map((tall) => Array.from({ length: 101 }, (_, i) => orbit(i / 100, tall))); });
  for (const way of path) {
    for (let i = 1; i <= 100; i++) expect(Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])).toBeGreaterThan(0.002); // it never stands still
    expect(way[60][0]).toBeGreaterThan(way[0][0]);
    expect(way[87][1]).toBeLessThan(0.2);
    expect(way[100][1]).toBeGreaterThan(0.6);
  }
});

test("Lumingo app keeps the phone in sync on direct and reverse entry without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (f, self, args) => args[0] === "webgl2" ? null : Reflect.apply(f, self, args),
    });
  });
  await open(page);
  for (const n of [2, 0, 1, 0, 3, 0, 4, 0, 5, 0, 6, 5, 4, 3, 2, 1]) {
    await scene(page, n);
    if (!n) continue;
    await expect(page.locator(".show")).not.toHaveClass(/\bpc\b/);
    await expect(page.locator(".show .fr > img.on")).toHaveAttribute("src", new RegExp(`lumingo-${n}-m(-en)?\\.webp$`));
  }
});

test("Lumingo app isolates a failed texture and offers the app if both images fail", async ({ page }) => {
  await page.route(/lumingo-[12](-en)?\.webp$/, (route) => route.abort());
  await page.route(/lumingo-1-m(-en)?\.webp$/, (route) => route.abort());
  await open(page);
  await scene(page, 2);
  const spare = page.locator(".show .spare"), lap = page.locator(".lap");
  await expect(spare).toBeInViewport();
  await expect(spare).toHaveAttribute("src", /lumingo-2-m(-en)?\.webp$/);
  await expect.poll(() => spare.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(lap).toBeHidden();
  await expect(lap).not.toHaveAttribute("data-ready", "");
  await scene(page, 1);
  await expect(page.locator(".show .retry")).toBeInViewport();
  await expect(page.locator(".show .retry")).toHaveAttribute("href", (await page.locator(".where .go").getAttribute("href"))!);
  await scene(page, 3);
  await expect(lap).toHaveAttribute("data-view", "3");
  await expect(lap).toBeVisible();
  await expect(spare).toBeHidden();
  await expect(page.locator(".show .retry")).toBeHidden();
});

test("Lumingo app ignores a delayed screen and switches devices on the same step", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((done) => { release = done; });
  await page.route(/lumingo-2(-en)?\.webp$/, async (route) => { await gate; await route.continue(); });
  await open(page);
  await scene(page, 2);
  await expect(page.locator(".show .spare")).toBeInViewport();
  await scene(page, 3);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "3");
  release();
  await page.waitForTimeout(200); // the place is written down 120 ms after the last scroll (public/door/place.js)
  await resizeAndSettle(page, 390, 844);
  await expect(page.locator(".show")).toHaveAttribute("data-scene", "3");
  await expect(page.locator(".fr > img.on")).toHaveAttribute("src", /lumingo-3-m(-en)?\.webp$/);
  await resizeAndSettle(page, 1280, 800);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "3");
  await scene(page, 2);
  await expect(page.locator(".lap")).toHaveAttribute("data-view", "2");
});

test("Lumingo restores the town once and the laptop at the current step", async ({ page }) => {
  await open(page);
  const town = page.locator(".town"), lap = page.locator(".lap");
  const lose = async (selector: string) => {
    const ext = await page.locator(selector).evaluateHandle((cv: HTMLCanvasElement) =>
      cv.getContext("webgl2")!.getExtension("WEBGL_lose_context")!);
    await ext.evaluate((e) => e.loseContext());
    return () => ext.evaluate((e) => e.restoreContext());
  };
  await expect(town).toHaveClass(/ready/);
  await at(page, 1.65);
  const resume = await lose(".town canvas");
  await expect(town.locator(".still")).toHaveAttribute("data-scene", "hola");
  await resume();
  await expect(town).toHaveClass(/ready/);
  await expect(town.locator(".still")).toHaveCount(0);
  const again = await lose(".town canvas");
  await expect(town).toHaveClass(/plain/);
  await again();
  await at(page, 2.9);
  await expect(town.locator(".still")).toHaveAttribute("data-scene", "quisiera");
  await scene(page, 2);
  await expect(lap).toHaveAttribute("data-view", "2");
  const restore = await lose(".lap");
  await expect(page.locator(".show .spare")).toBeInViewport();
  await scene(page, 3);
  await expect(page.locator(".show .spare")).toHaveAttribute("src", /lumingo-3-m(-en)?\.webp$/);
  await restore();
  await expect(lap).toHaveAttribute("data-view", "3");
  await expect(lap).toBeVisible();
  await expect(page.locator(".show .spare")).toBeHidden();
});

test("Lumingo town remembers the preview deadline offscreen and retires a stalled worker", async ({ page }) => {
  await page.addInitScript(() => {
    window.Worker = new Proxy(Worker, {
      construct: (ctor, args) => String(args[0]).endsWith("/town-work.js")
        ? { terminate: () => { document.documentElement.dataset.terminated = "yes"; } }
        : Reflect.construct(ctor, args),
    });
  });
  await page.goto("/creative/lumingo", { waitUntil: "domcontentloaded" });
  await page.locator(".town[data-ready]").waitFor({ state: "attached" });
  await at(page, 12);
  await expect(page.locator(".town")).not.toBeInViewport();
  await page.waitForTimeout(420); // the 350ms deadline elapses outside the town
  await at(page, 1.65);
  await expect(page.locator(".still")).toHaveAttribute("data-scene", "hola", { timeout: 3000 });
  await expect(page.locator("html")).toHaveAttribute("data-terminated", "yes", { timeout: 10000 });
  await expect(page.locator(".town")).toHaveClass(/plain/);
  await at(page, 6.7);
  const word = page.locator(".chip[data-w=favor]");
  for (const id of ["hola", "cafe", "quisiera", "favor"]) {
    const chip = page.locator(`.tray .chip[data-w=${id}]`);
    await expect(chip).toBeEnabled();
    await chip.press("Enter");
    await expect(page.locator(`.line .chip[data-w=${id}]`)).toBeFocused();
  }
  await expect(page.locator(".line .chip")).toHaveCount(1);
  await expect(word).toBeFocused();
  for (const id of ["quisiera", "cafe", "favor"]) await page.locator(`.tray .chip[data-w=${id}]`).press("Enter");
  await expect(page.locator(".order")).toHaveClass(/done/);
  await expect(page.locator(".ask h2")).toBeFocused();
});

// An in-flight preload can miss the old release, or the worker can start after it was removed.
for (const missing of [["town.js"], ["town-work.js", "town-build.js"]]) {
  test(`a tab opened before a release keeps the lesson without ${missing.join(" and ")}`, async ({ page }) => {
    const gone = new Set<string>();
    await page.route(/\/assets\/creative-[0-9a-f]{10}\/js\/town[\w-]*\.js$/, (route) => {
      const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
      if (!missing.includes(name)) return route.continue();
      gone.add(name);
      return route.fulfill({ status: 404, contentType: "text/html", body: "Not found" });
    });
    await page.addInitScript(() => localStorage.setItem("locale", "ru"));
    await open(page);
    await expect(page.locator(".town")).toHaveClass(/plain/);
    expect([...gone].sort()).toEqual([...missing].sort());
    await at(page, 1.7);
    await expect(page.locator(".still")).toHaveAttribute("src", "img/town/en/hola.webp");
    await at(page, 6.7); await order(page, ["hola", "quisiera", "cafe", "favor"]);
    await expect(page.locator(".order")).toHaveClass(/done/);
  });
}
