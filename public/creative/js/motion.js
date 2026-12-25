export const motion = matchMedia("(prefers-reduced-motion: reduce)");
export let calm = motion.matches;
motion.addEventListener("change", () => {
  calm = motion.matches;
  if (!calm) return;
  // CSS follows the media query itself. Finish finite Web Animations, including an interrupted exit.
  for (const a of document.getAnimations()) {
    if (a.constructor === Animation && a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  }
});
