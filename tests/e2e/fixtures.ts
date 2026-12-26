import { test as base, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { release } from "node:os";

export { expect, type Page } from "@playwright/test";

export function blockStorage() {
  for (const key of ["sessionStorage", "localStorage"]) {
    Object.defineProperty(window, key, { get() { throw new DOMException("blocked", "SecurityError"); } });
  }
}

/** The last restore runs on a frame, which can be much later than its timer. */
export async function resizeAndSettle(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(([w, h]) => {
    const place = (window as Window & { portfolioPlace?: { restoring: boolean } }).portfolioPlace;
    return innerWidth === w && innerHeight === h && place?.restoring === false;
  }, [width, height]);
}

// Read only the state the site already exposes. Calling getContext() here could
// create a new WebGL context and change the very failure we are diagnosing.
function scene(page: Page) {
  return page.locator("html").evaluate((root) => {
    const town = document.querySelector(".town");
    const button = document.querySelector(".btn.go");
    const sections = [...document.querySelectorAll("main section")].filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    });
    return {
      path: location.pathname, language: document.documentElement.lang, viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio, scrollY, height: root.scrollHeight,
      visibility: document.visibilityState, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      fonts: [...document.fonts].map(({ family, weight, status }) => ({ family, weight, status })),
      sections: sections.map((el) => el.className),
      dialogs: [...document.querySelectorAll("dialog[open]")].map((el) => el.className),
      rail: document.querySelector(".rail")?.className,
      voice: [...document.querySelectorAll(".story .on")].map((el) => el.getAttribute("class")),
      town: town && {
        mode: town.classList.contains("ready") ? "webgl" : town.classList.contains("plain") ? "static" : "pending",
        cue: [...town.querySelectorAll(".cue")].findIndex((el) => el.classList.contains("on")),
        order: town.querySelector(".order")?.className,
        chips: [...town.querySelectorAll<HTMLButtonElement>(".chip")].map((chip) => ({
          id: chip.dataset.w, disabled: chip.disabled, placed: Boolean(chip.closest(".line")),
        })),
      },
      overflow: button && button.scrollWidth - button.clientWidth,
      demoStep: document.querySelector(".show")?.getAttribute("data-scene"),
      laptopView: document.querySelector(".lap")?.getAttribute("data-view"),
      solidPhones: document.querySelectorAll(".solid").length,
      canvases: [...document.querySelectorAll("canvas")].map((el) => ({
        name: el.className, width: el.width, height: el.height, opacity: getComputedStyle(el).opacity,
      })),
    };
  }, undefined, { timeout: 2000 });
}

export const test = base.extend({
  page: async ({ page, browser, browserName }, runTest, info) => {
    await runTest(page);
    if (info.status === info.expectedStatus || info.status === "skipped") return;
    const state = {
      test: info.titlePath, status: info.status, retry: info.retry, sha: process.env.GITHUB_SHA,
      node: process.version, os: process.platform, release: release(), arch: process.arch,
      runner: process.env.ImageOS, browserName, browser: browser.version(),
      // A timeout or crash must not obscure the original assertion.
      scene: await scene(page).catch(() => ({ unavailable: true, closed: page.isClosed() })),
    };
    const path = info.outputPath("scene.json");
    await writeFile(path, JSON.stringify(state, null, 2));
    info.attachments.push({ name: "scene", path, contentType: "application/json" });
  },
});
