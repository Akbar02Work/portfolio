/** Creative only. Run after a production build. See docs/audits/creative-lab.md. */
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { arch, cpus, platform, release } from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import playwright from "playwright/package.json" with { type: "json" };
import { createStaticServer } from "./serve-static.mjs";

const runs = Number(process.env.PERF_RUNS ?? 5);
if (!Number.isSafeInteger(runs) || runs < 1) throw Error("Set PERF_RUNS to a positive integer.");
const sha = process.env.GITHUB_SHA || execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const output = path.resolve(process.env.PERF_OUTPUT_DIR ?? "logs/performance", process.argv[2] ?? sha.slice(0, 7));
const requireHardware = process.env.PERF_REQUIRE_HARDWARE === "1";
const channel = process.env.PERF_CHANNEL || undefined;
const mobile = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const network = { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 };
const cpu = 4;
const windowMs = 10_000;
const routes = [
  { name: "home", url: "/creative/", scene: ".word > *", targetLcp: 2500, maxKiB: 900, maxScreens: 4 },
  { name: "voice", url: "/creative/voicenotes", scene: ".sws [data-tint]", targetLcp: 2628, maxKiB: 560, maxScreens: 1 },
  { name: "town", url: "/creative/lumingo", scene: ".town:is(.ready,.plain)", targetLcp: 1500, maxKiB: 1060, maxScreens: 6 },
];

// Each cold measurement gets a fresh browser profile. Only the warm pass
// shares the previous page and its resources.
async function measure(operation) {
  const browser = await chromium.launch({ channel });
  try {
    const cdp = await browser.newBrowserCDPSession();
    const { gpu } = await cdp.send("SystemInfo.getInfo");
    const renderer = gpu.auxAttributes?.glRenderer ?? "unknown";
    await cdp.detach();
    const webgl = gpu.featureStatus?.webgl;
    if (requireHardware && (!webgl?.startsWith("enabled") || /unknown|swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer))) {
      throw Error(`Hardware WebGL required. Got ${renderer} (${webgl})`);
    }
    const profile = { browser: browser.version(), renderer, webgl, requireHardware };
    if (results.environment.renderer && results.environment.renderer !== renderer) {
      throw Error("Renderer changed within the series");
    }
    Object.assign(results.environment, profile);
    return await operation(browser);
  } finally {
    await browser.close();
  }
}

async function open(browser, options, slowNetwork) {
  const page = await browser.newPage({ ...options, locale: "ru-RU", colorScheme: "light" });
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (slowNetwork) await session.send("Network.emulateNetworkConditions", network);
  await session.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  return page;
}

// Installed in the lab page only. Keep the timing markers separate from the
// later input checks. Interacting earlier would cut off the browser's LCP.
function watchStart({ route, windowMs }) {
  const marks = window.creativeLab = { tasks: [] };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) marks.tasks.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      marks.lcp = e.startTime;
      marks.lcpElement = e.element?.tagName;
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });

  if (route.name === "town") {
    // The poster is a CSS background. Element Timing reports its actual paint
    // when supported. responseEnd is kept separately even if it never paints.
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.identifier === "poster" && e.renderTime) marks.posterPaint ??= e.renderTime;
    }).observe({ type: "element", buffered: true });
    const observer = new MutationObserver(() => {
      const st = document.querySelector(".town .st");
      if (st) { st.setAttribute("elementtiming", "poster"); observer.disconnect(); }
    });
    observer.observe(document, { subtree: true, childList: true });
    const gl = WebGL2RenderingContext.prototype, draw = gl.drawArrays;
    gl.drawArrays = function (...args) {
      const result = draw.apply(this, args);
      if (this.canvas.matches(".town canvas") && !this.isContextLost()) {
        gl.drawArrays = draw;
        marks.townDraw = performance.now();
        const canvas = this.canvas;
        const visible = () => {
          if (canvas.checkVisibility({ opacityProperty: true }) && canvas.width && canvas.height) marks.townVisible = performance.now();
          else if (performance.now() < windowMs) requestAnimationFrame(visible);
        };
        requestAnimationFrame(visible);
      }
      return result;
    };
  }
  function tick() {
    const now = performance.now();
    const burger = document.querySelector(".nav .burger");
    if (burger?.onclick && !burger.disabled && document.querySelector("#menu")) marks.menu ??= now;
    const el = document.querySelector(route.scene);
    if (el && (route.name !== "home" || el.style.visibility === "visible")) marks.scene ??= now;
    if (route.name === "town" && document.querySelector(".chip")?.onclick) marks.lessonHandlers ??= now;
    if (now < windowMs && (!marks.menu || !marks.scene)) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

async function start(browser, server, origin, route, run) {
  const page = await open(browser, mobile, true);
  const responses = [], errors = [];
  // The main document's PerformanceResourceTiming misses worker imports.
  // Count each local response body once, including repeated URLs and HTML.
  function record(req, res) {
    const entry = { path: new URL(req.url, origin).pathname };
    responses.push(entry);
    res.on("finish", () => {
      entry.status = res.statusCode;
      entry.bytes = Number(res.getHeader("Content-Length") ?? 0);
    });
  }
  server.on("request", record);
  page.on("pageerror", (e) => errors.push(e.name));
  try {
    await page.addInitScript(watchStart, { route, windowMs });
    await page.goto(origin + route.url, { waitUntil: "commit" });
    await page.waitForFunction((ms) => performance.now() >= ms, windowMs);
    const data = await page.evaluate(() => ({
      ...window.creativeLab,
      fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
      posterResponse: performance.getEntriesByType("resource").find((e) => /\/first-(tall|wide)\.webp/.test(e.name))?.responseEnd,
      screens: [...document.querySelectorAll("img[data-screen]")].map((im) => new URL(im.currentSrc || im.src).pathname),
      mode: document.querySelector(".town")?.classList.contains("plain") ? "static" : window.creativeLab.townDraw ? "webgl" : undefined,
      observedMs: performance.now(),
    }));
    const first = structuredClone(responses);
    await page.waitForLoadState("networkidle");
    server.off("request", record);
    const bytes = (list) => list.reduce((sum, item) => sum + (item.bytes ?? 0), 0);
    const screens = first.filter((item) => data.screens.includes(item.path));
    const metrics = {
      ...data, run, page: route.name, errors, requests: first.length, bytes: bytes(first),
      settledBytes: bytes(responses), responses, screenRequests: screens.length, screenBytes: bytes(screens),
      longestTask: Math.max(0, ...data.tasks.map((t) => t.duration)),
    };
    if (route.name === "town") {
      await page.screenshot({ path: path.join(output, "town-" + run + ".png") });
    }
    return metrics;
  } finally {
    server.off("request", record);
    await page.close();
  }
}

// Repeat in a separate context so that an early tap or scroll cannot
// invalidate the passive LCP and traffic measurements above.
async function input(browser, origin, route) {
  const page = await open(browser, mobile, true);
  try {
    await page.goto(origin + route.url, { waitUntil: "commit" });
    const interaction = {};
    if (route.name === "town") {
      await page.waitForFunction(() => Boolean(document.querySelector(".chip")?.onclick));
      await page.locator(".town").evaluate((el) => {
        scrollTo({ top: (el.offsetHeight - innerHeight) * 1.65 / 9.2, behavior: "instant" });
      });
      await page.waitForFunction(() => {
        const word = document.querySelector(".town article");
        return word?.classList.contains("on") && !word.inert && word.checkVisibility({ opacityProperty: true });
      });
      interaction.firstWord = await page.evaluate(() => performance.now());
    }
    await page.waitForFunction(() => Boolean(document.querySelector(".nav .burger")?.onclick));
    await page.locator(".nav .burger").tap();
    await page.locator("#menu[open]").waitFor({ timeout: 3000 });
    interaction.menuOpen = await page.evaluate(() => performance.now());
    return interaction;
  } finally {
    await page.close();
  }
}

// Cross the laptop's IntersectionObserver boundary from outside its margin.
// Measure the same distance at the same speed on first entry and re-entry.
async function laptop(browser, origin, run) {
  const page = await open(browser, desktop, false);
  try {
    await page.goto(origin + "/creative/lumingo");
    await page.waitForSelector(".town.ready, .town.plain");
    await page.waitForSelector(".show.live");
    const passes = [];
    for (const stage of ["cold", "warm"]) {
      await page.evaluate(() => {
        const top = document.querySelector(".show").getBoundingClientRect().top + scrollY;
        scrollTo({ top: top - 3 * innerHeight, behavior: "instant" });
      });
      await page.waitForFunction(() => !document.querySelector(".show.near"));
      await page.waitForTimeout(500);
      const pass = await page.evaluate(async () => {
        const show = document.querySelector(".show"), lap = show.querySelector(".lap");
        const top = show.getBoundingClientRect().top + scrollY;
        const end = top + (show.offsetHeight - innerHeight) * show.scene.to(1);
        const start = scrollY, frames = [], tasks = [];
        const initialized = lap.hasAttribute("data-view");
        const observer = new PerformanceObserver((list) => {
          for (const t of list.getEntries()) tasks.push({ start: t.startTime, duration: t.duration });
        });
        observer.observe({ type: "longtask" });
        const frame = () => new Promise(requestAnimationFrame);
        let last = await frame();
        const begin = last;
        while (last - begin < 2400) {
          const now = await frame();
          frames.push(now - last);
          scrollTo({ top: start + (end - start) * Math.min(1, (now - begin) / 2200), behavior: "instant" });
          last = now;
        }
        observer.disconnect();
        const sorted = frames.toSorted((a, b) => a - b);
        return {
          initialized, frames, tasks, p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
          worst: Math.max(...frames), longestTask: Math.max(0, ...tasks.map((t) => t.duration)),
          scene: show.dataset.scene, texture: lap.dataset.view, side: lap.dataset.side,
        };
      });
      passes.push({ run, stage, ...pass });
    }
    if (requireHardware) {
      // Check the context only after sampling. A GL readback can stall a measured frame.
      const rendered = await page.locator(".show .lap[data-view='1'][data-side='front']").evaluate((canvas) => {
        const gl = canvas.getContext("webgl2");
        return canvas.checkVisibility({ opacityProperty: true }) && gl && !gl.isContextLost()
          && gl.drawingBufferWidth > 0 && gl.drawingBufferHeight > 0 && gl.getError() === gl.NO_ERROR;
      });
      if (!rendered) throw Error("No usable laptop WebGL frame");
    }
    await page.screenshot({ path: path.join(output, "laptop-" + run + ".png") });
    return passes;
  } finally {
    await page.close();
  }
}

function check(route, row) {
  const issues = [];
  if (!row.fcp || !row.lcp || !row.scene || !row.menu || !row.menuOpen) issues.push("missing paint, scene or working menu");
  if (row.responses.some((r) => !r.status || r.status >= 400) || row.errors.length) issues.push("resource or runtime error");
  if (row.bytes > route.maxKiB * 1024 || row.screenRequests > route.maxScreens) issues.push("startup budget exceeded");
  if (route.name === "town" && (!row.posterResponse || !row.lessonHandlers || !row.firstWord || !row.townVisible)) {
    issues.push("poster, lesson or WebGL frame unavailable");
  }
  return issues;
}

await mkdir(output, { recursive: true });
process.env.PORTFOLIO_COMPRESSION = "gzip";
const server = await createStaticServer();
await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const results = {
  loads: [], laptop: [],
  environment: {
    sha, node: process.version, playwright: playwright.version, channel: channel ?? "chromium",
    platform: platform(), release: release(), arch: arch(), cpu: cpus()[0].model, runs,
    mobile, desktop, cpuSlowdown: cpu, mobileNetwork: network, windowMs, compression: "gzip",
    cache: "disabled", locale: "ru-RU", colorScheme: "light", routes,
  },
};
try {
  for (let run = 1; run <= runs; run++) {
    for (const route of routes) {
      const row = await measure((browser) => start(browser, server, origin, route, run));
      results.loads.push(row);
      Object.assign(row, await measure((browser) => input(browser, origin, route)));
      row.issues = check(route, row);
      console.log(run, route.name, Math.round(row.bytes / 1024), "KiB", row.requests, "requests",
        "LCP", row.lcp, "menu", row.menu, "scene", row.scene, "ms", row.issues);
      if (row.lcp > route.targetLcp) console.warn("LCP above target", route.targetLcp, "ms");
      if (row.issues.length) process.exitCode = 1;
    }
    const passes = await measure((browser) => laptop(browser, origin, run));
    results.laptop.push(...passes);
    for (const p of passes) {
      console.log(run, p.stage, "max rAF interval", p.worst, "ms, longest task", p.longestTask, "ms");
      if (p.initialized !== (p.stage === "warm") || p.scene !== "1" || p.texture !== "1" || p.side !== "front") {
        console.error("Missing laptop frame or incorrect first-entry state");
        process.exitCode = 1;
      }
    }
  }
} finally {
  server.close();
  await writeFile(path.join(output, "creative.json"), JSON.stringify(results, null, 2));
}
