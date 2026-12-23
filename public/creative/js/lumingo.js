import { $, $$, clamp, ease, lerp, out, scrub, span } from "./core.js";
import { lang, tr } from "./lang.js";

/* A tangled wish straightens into a route: the same points move from a knot onto a road. */
{
  const N = 320, TAU = Math.PI * 2, st = $(".knot .st"), svg = $(".line"), core = $(".core"), edge = $(".edge"), h1 = $(".h1"), h2 = $(".h2"), mess = $$(".mess span"), intro = $(".intro"), stops = $$(".stops li"), [c1, c2] = $$(".cat");
  let W = 0, H = 0, wide = true, knot = [], road = [], catWidth = 0, straight = false;
  const STOP = [0.17, 0.39, 0.61, 0.83];
  const roadAt = (t) => (wide ? [lerp(-0.06, 1.06, t) * W, H * (0.64 + 0.085 * Math.sin(t * TAU * 1.35 + 0.4))] : [W * (0.2 + 0.075 * Math.sin(t * TAU * 1.5)), lerp(0.29, 1.08, t) * H]);
  const build = () => {
    W = st.clientWidth; H = st.clientHeight; wide = W > 1000;
    catWidth = c1.offsetWidth; straight = false;
    svg.style.setProperty("--sw", `${clamp(W * 0.014, 9, 20)}px`);
    knot = []; road = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = 0.62 + 0.38 * Math.cos(TAU * 2.6 * t + 0.6);
      const fade = Math.min(1, t * 9, (1 - t) * 9), kx = W * (0.5 + 0.43 * a * Math.sin(TAU * 3 * t + 0.5)), ky = H * (0.46 + 0.3 * (0.7 + 0.3 * Math.sin(TAU * 4 * t)) * Math.cos(TAU * 4 * t + 1.2));
      const [ex, ey] = t < 0.5 ? [-40, H * 0.72] : [W + 40, H * 0.3], f = ease(fade);
      knot.push([lerp(ex, kx, f), lerp(ey, ky, f)]); road.push(roadAt(t));
    }
  };
  const line = (p) => {
    if (straight && p >= 0.5) return;
    straight = p >= 0.5;
    const m = ease(span(p, 0.1, 0.5));
    let d = "";
    for (let i = 0; i <= N; i++) {
      const w = clamp(m * 1.5 - (i / N) * 0.5), e = ease(w), wob = (1 - e) * Math.sin(i * 0.07 + p * 22) * 9;
      d += `${i ? "L" : "M"}${(lerp(knot[i][0], road[i][0], e) + wob).toFixed(1)} ${(lerp(knot[i][1], road[i][1], e) + wob).toFixed(1)}`;
    }
    core.setAttribute("d", d); edge.setAttribute("d", d); edge.style.opacity = 1 - m;
  };
  const draw = (p) => {
    line(p);
    const drop = span(p, 0.05, 0.32);
    h1.style.transform = `translateY(${-ease(span(p, 0.12, 0.36)) * 95}svh) rotate(${span(p, 0.12, 0.36) * -6}deg)`;
    intro.style.opacity = 1 - span(p, 0.03, 0.12); intro.style.visibility = p > 0.12 ? "hidden" : "visible";
    mess.forEach((s, i) => { const t = clamp(drop * 1.6 - i * 0.12); s.style.transform = `translateY(${t * t * 105}svh) rotate(calc(var(--a) + ${t * (i % 2 ? 50 : -50)}deg))`; });
    const hk = out(span(p, 0.3, 0.44)); h2.style.opacity = hk; h2.style.transform = `translateY(${(1 - hk) * 60}px)`;
    const go = span(p, 0.5, 0.95), at = lerp(wide ? 0.05 : 0, STOP[3], ease(go));
    stops.forEach((s, i) => { const [x, y] = roadAt(STOP[i]), k = clamp((at - STOP[i] + 0.05) / 0.05), b = k <= 0 ? 0 : 1 + 0.35 * Math.sin(k * Math.PI); s.style.transform = `translate(${x}px,${y}px) scale(${k < 1 ? k * b : 1})`; s.style.visibility = k > 0 ? "visible" : "hidden"; });
    // Lumi sits puzzled on the knot, then walks the road.
    const c = catWidth, [rx, ry] = roadAt(at), sit = [W * (wide ? 0.58 : 0.34), H * (wide ? 0.76 : 0.79)], s = ease(span(p, 0.3, 0.5)), hop = Math.abs(Math.sin(at * 40)) * 22 * (go > 0 && go < 1 ? 1 : 0);
    const X = lerp(sit[0], rx, s) - c * (wide ? 0.5 : lerp(0.5, 0.72, s)), Y = lerp(sit[1] - c / 2, ry - c * (wide ? 1 : 0.55), s) - hop - Math.sin(s * Math.PI) * 120, T = `translate(${X}px,${Y}px) rotate(${Math.sin(at * 40) * 6 * (go > 0 && go < 1)}deg)`;
    c1.style.transform = c2.style.transform = T; c1.style.opacity = go >= 0.98 ? 0 : 1; c2.style.opacity = go >= 0.98 ? 1 : 0;
  };
  scrub($(".knot"), draw, { measure: build });
}

/* Same arithmetic as the product demo: six study days a week for nine months, 180 hours to B1. */
{
  const inp = $("#m"), track = $(".track"), val = $(".min b"), txt = $(".min span"), ver = $(".verdict");
  let last = +inp.value;
  const paint = () => {
    const m = +inp.value, h = Math.round((274 * (6 / 7) * m) / 60), r = h / 180;
    track.style.setProperty("--v", Math.min(1, r * 0.72));
    track.style.setProperty("--tilt", `${clamp((m - last) * 2.4, -18, 18)}deg`); last = m;
    clearTimeout(paint.id); paint.id = setTimeout(() => track.style.setProperty("--tilt", "0deg"), 160);
    val.textContent = h; txt.textContent = lang === "en" ? `hours in 9 months at ${m} minutes a day` : `${h % 10 === 1 && h % 100 !== 11 ? "час" : h % 10 > 1 && h % 10 < 5 && !(h % 100 > 11 && h % 100 < 15) ? "часа" : "часов"} за 9 месяцев, если заниматься по ${m} минут в день`;
    ver.textContent = tr(r >= 1 ? "Хватит" : r >= 0.8 ? "Реально, при регулярности" : "Пока не хватает");
    inp.setAttribute("aria-valuetext", lang === "en" ? `${m} minutes a day, ${h} hours. ${ver.textContent}` : `${m} минут в день, ${h} часов. ${ver.textContent}`);
  };
  inp.oninput = paint; paint();
}

{
  const reel = $(".reel"), st = $(".shots .st"), F = $$(".reel figure");
  let width, travel, centers;
  const measure = () => {
    width = st.clientWidth; travel = reel.scrollWidth - width;
    centers = F.map((f) => f.offsetLeft + f.offsetWidth / 2);
  };
  scrub($(".shots"), (p) => {
    const x = travel * p; reel.style.transform = `translateX(${-x}px)`;
    F.forEach((f, i) => { const c = clamp((centers[i] - x) / width - 0.5, -1, 1); f.style.transform = `rotate(${c * 5}deg) translateY(${Math.abs(c) * 5}%)`; });
  }, { measure });
}
