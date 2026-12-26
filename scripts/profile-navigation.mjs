/** Cold and repeat visits through the actual version links, under the load lab's throttling. */
import { chromium } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const output = path.resolve(process.env.PERF_OUTPUT_DIR ?? "logs/performance", process.argv[2] ?? "current");
const sha = process.env.GITHUB_SHA || execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
await mkdir(output, { recursive: true });
const origin = "http://127.0.0.1:4182";
const server = spawn(process.execPath, ["scripts/serve-static.mjs"], {
  env: { ...process.env, PORT: "4182", PORTFOLIO_COMPRESSION: "gzip" }, stdio: ["ignore", "pipe", "inherit"],
});
await new Promise((res, rej) => { server.stdout.once("data", res); server.once("error", rej); server.once("exit", (c) => rej(new Error(`Preview exited: ${c}`))); });
const runs = Number(process.env.PERF_RUNS ?? 3), projectFlow = process.env.PERF_FLOW === "projects";
const reportName = projectFlow ? "project-navigation" : "navigation";
const rows = [];
let browser;
try {
  browser = await chromium.launch({ channel: process.env.PERF_CHANNEL || undefined });
  for (let run = 1; run <= runs; run++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "en-US", colorScheme: "light" });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      window.__usable = null;
      const tick = () => {
        const ready = location.pathname.startsWith("/creative/")
          ? document.querySelector(".nav .vs a") && document.querySelector(".nav .burger")?.onclick
          : performance.getEntriesByName("business-ready", "mark").length && document.querySelector("h1");
        if (ready) window.__usable = performance.now();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.goto(origin);
    await page.waitForFunction(() => typeof window.__usable === "number");
    await page.waitForTimeout(2500);
    for (const stage of (projectFlow ? ["project-open", "project-return"] : ["creative-first", "business-return", "creative-return"])) {
      const started = projectFlow ? await page.evaluate(() => performance.now()) : 0;
      if (projectFlow) {
        const opening = stage === "project-open";
        const scope = opening ? page.locator('[data-project="voicenotes"]') : page;
        await scope.getByRole("link", { name: opening ? "Open case study" : "Back to projects", exact: true }).click();
        await page.waitForURL((u) => u.pathname === (opening ? "/projects/voicenotes" : "/"));
        await page.waitForFunction((opening) => {
          const overlay = document.querySelector(".page-transition-overlay");
          if (!overlay || getComputedStyle(overlay).pointerEvents !== "none") return false;
          if (!opening) return !!document.querySelector('#projects [data-project="voicenotes"]');
          if (!document.querySelector("[data-project-detail] h1")) return false;

          // Voice Notes opens on a film. Skip its poster and the carousel's hidden copies.
          const img = document.querySelector('#project-screens figure[aria-hidden="false"] img[src*="/screen-01-"]');
          return img?.complete && img.naturalWidth > 0;
        }, opening);
      } else {
        const link = page.locator(stage === "business-return" ? ".nav .vs a:visible" : "[data-version-switch] a:visible");
        const destination = await link.evaluate((a) => a.href);
        await link.click();
        await page.waitForURL(destination);
        await page.waitForFunction(() => typeof window.__usable === "number");
      }
      const usable = await page.evaluate(({ projectFlow: pf, started: s }) => (pf ? performance.now() - s : window.__usable), { projectFlow, started });
      await page.waitForTimeout(2500);
      const row = {
        run, stage, usable, path: new URL(page.url()).pathname,
        resources: await page.evaluate((s) => performance.getEntriesByType("resource").filter((e) => !e.name.startsWith("data:") && e.startTime >= s).map((e) => ({ path: new URL(e.name).pathname, transfer: e.transferSize, encoded: e.encodedBodySize })), started),
      };
      rows.push(row);
      console.log(JSON.stringify({ run, stage, usable: Math.round(row.usable), transferredKiB: Math.round(row.resources.reduce((a, e) => a + e.transfer, 0) / 1024) }));
    }
    await ctx.close();
  }
  await writeFile(path.join(output, `${reportName}.json`), JSON.stringify(rows, null, 2));
  await writeFile(path.join(output, `${reportName}-environment.json`), JSON.stringify({
    sha, browser: browser.version(), node: process.version, runs, viewport: { width: 1440, height: 1000 },
    cpuSlowdown: 4, latencyMs: 150, downloadBytesPerSecond: 200000, compression: "gzip", cache: "enabled",
    dist: process.env.PORTFOLIO_DIST_DIR ?? "dist", config: process.env.PORTFOLIO_CONFIG ?? "vercel.json",
    flow: projectFlow ? "projects" : "versions",
  }, null, 2));
} finally {
  await browser?.close(); server.kill("SIGTERM");
}
