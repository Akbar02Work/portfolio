import { expect, test } from "./fixtures";

test("Creative keeps steady 30 Hz sharp and still adapts to overload", async ({ page }) => {
  await page.goto("/creative/lumingo");
  const samples = await page.evaluate(async () => {
    const entry = document.querySelector<HTMLScriptElement>("script[type=module]")!;
    const { frameBudget } = await import(new URL("body.js", entry.src).href);
    const budget = frameBudget();
    const raf = window.requestAnimationFrame;
    let frame: FrameRequestCallback, now = 10;
    window.requestAnimationFrame = (next) => { frame = next; return 1; };
    const run = (interval: number, count: number) => Array.from({ length: count }, () => {
      const scale = budget.sample(now, 0.33);
      frame(now += interval);
      return scale;
    });
    try {
      return { capped: run(1000 / 30, 60), slow: run(48, 60), fast: run(16, 300) };
    } finally {
      window.requestAnimationFrame = raf;
    }
  });
  expect(Math.min(...samples.capped)).toBeGreaterThan(0.8);
  expect(samples.capped.slice(12).every((scale) => scale === 1)).toBe(true);
  expect(samples.slow.at(-1)).toBe(0.33);
  expect(samples.fast.at(-1)).toBe(1);
});
