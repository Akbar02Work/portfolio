import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/locales";
import { stepCriticallyDampedSpring, toMiddleIndex, wrapRealIndex } from "@/hooks/useLoopCarousel";
import { nextMenuIndex } from "@/hooks/useProjectsMenu";
import { aboutContent } from "@/data/about";
import { architectureBySlug } from "@/data/architecture";
import { projectsCatalog } from "@/data/projectCatalog";
import { projectTranslationsRu } from "@/data/i18n/projects.ru";

describe("Carousel", () => {
  it("keeps the selected slide when recentering across either seam", () => {
    for (let total = 0; total <= 12; total++) {
      const copies = total === 1 ? 1 : 3;
      const maxIdx = Math.max(1, total * copies);
      for (let i = -total; i <= maxIdx + total; i++) {
        const real = wrapRealIndex(i, total);
        if (total === 0) {
          expect(real).toBe(0);
          expect(toMiddleIndex(i, 0)).toBe(0);
        } else {
          expect(real).toBeGreaterThanOrEqual(0);
          expect(real).toBeLessThan(total);
          expect(wrapRealIndex(i + total, total)).toBe(real);
          const mid = toMiddleIndex(i, total);
          expect(wrapRealIndex(mid, total)).toBe(real);
          if (total === 1) expect(mid).toBe(0);
          else {
            expect(mid).toBeGreaterThanOrEqual(total);
            expect(mid).toBeLessThan(2 * total);
          }
        }
      }
      // Re-centering any visible copy preserves the selected slide, including both seams.
      for (let from = total; from < 2 * total; from++) {
        for (let to = 0; to < total * copies; to++) {
          const after = toMiddleIndex(to, total);
          expect(wrapRealIndex(after - from, total)).toBe(wrapRealIndex(to - from, total));
          expect(toMiddleIndex(after, total)).toBe(after);
        }
      }
    }
  });

  it("matches two half steps to a full spring step and settles at the target", () => {
    const positions = [-1500, -100, 0, 250, 2000];
    const velocities = [-800, 0, 600];
    const targets = [-500, 0, 900];
    const dts = [0.008, 0.016, 0.032];

    for (const pos of positions) {
      for (const vel of velocities) {
        for (const target of targets) {
          for (const dt of dts) {
            const one = stepCriticallyDampedSpring(pos, vel, target, dt * 2);
            const half = stepCriticallyDampedSpring(pos, vel, target, dt);
            const two = stepCriticallyDampedSpring(half.pos, half.vel, target, dt);
            expect(Math.abs(one.pos - two.pos)).toBeLessThan(1e-9);
            expect(Math.abs(one.vel - two.vel)).toBeLessThan(1e-7);
          }
          const settled = stepCriticallyDampedSpring(pos, vel, target, 2.5);
          expect(Math.abs(settled.pos - target)).toBeLessThan(1e-7);
          expect(Math.abs(settled.vel)).toBeLessThan(1e-6);
        }
      }
    }
  });
});

describe("Menu keyboard navigation", () => {
  it("wraps arrow keys and handles empty menus and missing focus", () => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End", "Enter", "Escape", "Tab", "a"];
    for (let len = 0; len <= 8; len++) {
      for (let idx = -1; idx < len; idx++) {
        for (const key of keys) {
          const next = nextMenuIndex(key, idx, len);
          if (len === 0 || !["ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
            expect(next).toBeNull();
          } else {
            expect(next).not.toBeNull();
            expect(next!).toBeGreaterThanOrEqual(0);
            expect(next!).toBeLessThan(len);
            if (key === "Home") expect(next).toBe(0);
            if (key === "End") expect(next).toBe(len - 1);
            if (key === "ArrowUp" && idx === -1) expect(next).toBe(len - 1);
            if (key === "ArrowDown" && idx === -1) expect(next).toBe(0);
            // Bijection check: ArrowDown then ArrowUp is identity for valid indices
            if (idx >= 0 && key === "ArrowDown") {
              expect(nextMenuIndex("ArrowUp", next!, len)).toBe(idx);
            }
          }
        }
      }
    }
  });
});

describe("Translations", () => {
  it("keeps English and Russian content aligned", () => {
    const enAbout = aboutContent.en, ruAbout = aboutContent.ru;
    expect(ruAbout.meta.length).toBe(enAbout.meta.length);
    expect(ruAbout.bio.length).toBe(enAbout.bio.length);
    expect(ruAbout.principles.length).toBe(enAbout.principles.length);
    expect(ruAbout.experience.length).toBe(enAbout.experience.length);
    expect(ruAbout.education.length).toBe(enAbout.education.length);

    for (const [slug, diagrams] of Object.entries(architectureBySlug)) {
      for (const loc of LOCALES) expect(diagrams[loc], `${slug}.${loc}`).toBeDefined();
      expect(diagrams.ru.before.length, `${slug}.before`).toBe(diagrams.en.before.length);
      expect(diagrams.ru.branches.length, `${slug}.branches`).toBe(diagrams.en.branches.length);
      expect(diagrams.ru.after.length, `${slug}.after`).toBe(diagrams.en.after.length);
    }

    for (const project of projectsCatalog) {
      const ru = projectTranslationsRu[project.slug];
      expect(ru, `projectTranslationsRu.${project.slug}`).toBeDefined();
      expect(ru!.keyFeatures?.length, `${project.slug}.keyFeatures`).toBe(project.keyFeatures.length);
      if (project.gallery.length > 0) {
        expect(ru!.galleryCaptions?.length, `${project.slug}.galleryCaptions`).toBe(project.gallery.length);
      }
      for (const platform of project.platforms ?? []) {
        expect(ru!.platforms?.[platform.id], `${project.slug}.platform.${platform.id}`).toBeDefined();
      }
    }
  });
});
