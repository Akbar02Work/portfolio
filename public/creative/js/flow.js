// The momentum of the wheel on the Creative pages. One flick goes about as far as it was turned, the second and the third in a row make the page run on.
// The page brakes where a scene is moving, so an animation has time to be seen, and makes up for it where the picture rests.
// Touch, keys, the scrollbar, a zoomed page and reduced motion stay with the browser.
import { $, calm, clamp, lerp, onPause } from "./core.js";

/* Times in ms by the number of flicks in a row. `run`: how long the flywheel turns, `start`: how softly it takes up speed, `far`: distance for a turn of the wheel. */
const HAND = { mouse: { run: [120, 120, 230, 310, 370], far: [1, 1, 1.1, 1.2, 1.3], start: 55 }, pad: { run: [28, 28, 120, 180, 220], far: [1, 1, 1, 1, 1], start: 22 } };
const TOP = [1.6, 1.6, 1.9, 2.2, 2.4]; // the limit, screens a second, a trackpad gets a third more
const DENSE = 28; // milliseconds between events of a continuous gesture
/* The tempo, 1 as the hand turns: in a pinned scene, in its short changes, where the picture rests. */
const SLOW = 0.8, TURN = 0.62, STILL = 1.35;

/* Where the picture rests while the page moves on, as shares of a scene. Measured by comparing pictures every 90 px. */
const REST = {
  ".pin.vn": [[0.75, 0.98]], ".pin.lu": [[0.83, 0.99]],
  ".town": [[1.28, 1.98], [2.52, 3.18], [3.72, 4.33], [4.88, 5.48], [6.12, 7.28]].map((r) => r.map((s) => s / 9.2)),
  ".story": [[1.95, 2.7], [3.35, 3.7], [4.35, 4.75], [5.55, 5.95], [6.6, 7.2], [7.75, 8.3]].map((r) => r.map((s) => s / 9.55)),
  ".show": (el) => !el.scene ? [] : [1, 2, 3, 4, 5].map((k) => [el.scene.to(k - 0.04), el.scene.to(k + (k === 3 ? 0.16 : 0.28))]),
};
/* The short changes: the walks of the town, the turns of the phone and the floods of colour. */
const TURNS = {
  ".town": [[0.4, 1.25], [2, 2.5], [3.2, 3.7], [4.35, 4.85], [5.5, 6.1], [7.3, 7.95]].map((r) => r.map((s) => s / 9.2)),
  ".story": [2.85, 3.7, 4.75, 5.95, 7.2, 8.34].map((s) => [s / 9.55, (s + 0.46) / 9.55]),
};
const SCENES = Object.fromEntries([".pin.vn", ".pin.lu", "footer.pin", ".town", ".story", ".show"].map((name) => [name, [[0, 1]]]));

let raf = 0, last = 0, pos = 0, goal = 0, v = 0, end = 0, scenes = [], turns = [], rests = [], hand = "mouse", streak = 0;
let then = -1e4, dense = 0, turned = 0, side = 0, was = 0, boost = 0;
const rest = () => { cancelAnimationFrame(raf); raf = v = streak = boost = 0; then = -1e4; };
const measure = () => {
  end = document.documentElement.scrollHeight - innerHeight;
  [scenes, turns, rests] = [SCENES, TURNS, REST].map((all) => Object.entries(all).flatMap(([name, list]) => {
    const el = $(name); if (!el) return [];
    const top = el.getBoundingClientRect().top + scrollY, room = el.offsetHeight - innerHeight;
    return (typeof list === "function" ? list(el) : list).map((r) => r.map((s) => top + s * room));
  }));
};
/** The tempo at this place. It changes over a tenth of a screen, so nothing jolts. */
const pace = (y) => {
  const soft = innerHeight * 0.1, within = (list) => Math.max(0, ...list.map(([a, b]) => clamp(Math.min(y - a, b - y) / soft + 0.5)));
  return lerp(lerp(lerp(1, SLOW, within(scenes)), STILL, within(rests)), TURN, within(turns));
};
const step = (now) => {
  const dt = clamp(now - last, 1, 50); last = now;
  if (calm || Math.abs(scrollY - pos) > 2) { rest(); return; } // the scrollbar, a key or a link took over
  if (boost && now - then >= DENSE) { v += boost; boost = 0; }
  const { run, start } = HAND[hand], n = Math.min(streak, 4), limit = TOP[n] * (hand === "pad" ? 1.35 : 1) * innerHeight / 1000;
  const long = run[n] * (n > 1 ? 0.4 + 0.6 * clamp(Math.abs(v) / 0.3) : 1); // a long run ends in a stop, not in a crawl
  const speed = clamp(v, -limit, limit);
  goal = clamp(goal + speed * long * (1 - Math.exp(-dt / long)) * pace(pos), 0, end);
  v = speed * Math.exp(-dt / long);
  pos += (goal - pos) * (1 - Math.exp(-dt / start));
  const over = Math.abs(v) < 0.006 && Math.abs(goal - pos) < 0.4;
  if (over) pos = goal;
  scrollTo({ top: pos, behavior: "instant" });
  if (goal === pos && (goal <= 0 || goal >= end)) rest();
  else if (over) raf = v = 0; // A short trackpad flick can settle before the next one in the same streak.
  else raf = requestAnimationFrame(step);
};

/* ---------- What the hand does ---------- */
/** A trackpad, a Magic Mouse and a free wheel send an even stream, a wheel with clicks sends single steps. */
const read = (e, d, gap) => {
  dense = gap < DENSE ? dense + 1 : gap > 200 ? 0 : Math.max(0, dense - 2);
  if (e.deltaMode) return "mouse";
  if (dense > 4 || e.deltaX || (boost && gap < DENSE)) return "pad";
  // The slowest click of a mouse is just over 4 px on macOS. A zoomed page makes the steps of a trackpad fractional.
  return gap > 200 ? (Math.abs(d) < (Number.isInteger(d) ? 30 : 4) ? "pad" : "mouse") : hand;
};
const own = (e) => e.composedPath().some((el) => el instanceof Element && el !== document.body && el !== document.documentElement && el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY));
addEventListener("wheel", (e) => {
  if (calm || visualViewport?.scale > 1.01 || e.defaultPrevented || !e.cancelable || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  if (!e.deltaY || $("dialog[open]") || document.documentElement.style.overflow === "hidden" || own(e)) return;
  e.preventDefault();
  const d = e.deltaY * [1, 34, innerHeight * 0.9][e.deltaMode];
  const now = performance.now(), gap = now - then, way = Math.sign(d); then = now;
  hand = read(e, d, gap);
  if (!raf) { measure(); pos = goal = scrollY; last = now; raf = requestAnimationFrame(step); }
  if (way !== side) { v = 0; goal = pos; streak = turned = 0; } // turning back answers at once
  side = way;
  // A new flick: after a pause, or when a trackpad that was running down is pushed again.
  const fresh = !streak || gap > (hand === "pad" ? 60 : 90) || (hand === "pad" && Math.abs(d) > was * 1.8 + 4 && was > 0 && was < 12);
  if (fresh) { streak = streak && gap < (turned > 150 ? 650 : 260) ? streak + 1 : 1; turned = 0; }
  turned += Math.abs(d); was = hand === "pad" ? Math.abs(d) : 0;
  const { run, far } = HAND[hand], n = Math.min(streak, 4);
  // Give a small macOS wheel click its minimum distance only after a dense stream has been ruled out.
  boost = hand === "mouse" && Math.abs(d) < 40 ? (way * 40 - d) * far[n] / run[n] : 0;
  v += d * far[n] / run[n];
}, { passive: false });
for (const type of ["touchstart", "pointerdown", "keydown"]) addEventListener(type, (e) => { if (type !== "keydown" || !["Shift", "Control", "Alt", "Meta"].includes(e.key)) rest(); }, { passive: true, capture: true });
addEventListener("resize", rest);
onPause(rest);
