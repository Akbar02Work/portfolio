import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/locales";
import { toMiddleIndex, wrapRealIndex } from "@/hooks/useLoopCarousel";
import { nextMenuIndex } from "@/hooks/useProjectsMenu";
import { aboutContent } from "@/data/about";
import { architectureBySlug } from "@/data/architecture";
import { projectsCatalog } from "@/data/projectCatalog";
import { projectTranslationsRu } from "@/data/i18n/projects.ru";

describe("Carousel", () => {
  it("keeps the selected slide when recentering across either seam", () => {
    expect(wrapRealIndex(0, 0)).toBe(0);
    expect(toMiddleIndex(3, 0)).toBe(0);
    expect(toMiddleIndex(0, 1)).toBe(0);

    for (const total of [2, 7]) {
      for (const idx of [-total, -1, 0, total - 1, total, 2 * total - 1, 2 * total, 3 * total - 1]) {
        const real = wrapRealIndex(idx, total);
        expect(real).toBeGreaterThanOrEqual(0);
        expect(real).toBeLessThan(total);
        const mid = toMiddleIndex(idx, total);
        expect(wrapRealIndex(mid, total)).toBe(real);
        expect(mid).toBeGreaterThanOrEqual(total);
        expect(mid).toBeLessThan(2 * total);
        expect(toMiddleIndex(mid, total)).toBe(mid);
      }
    }
  });
});

describe("Menu keyboard navigation", () => {
  it("wraps arrow keys and handles empty menus and missing focus", () => {
    expect(nextMenuIndex("ArrowDown", -1, 0)).toBeNull();
    expect(nextMenuIndex("Enter", 0, 3)).toBeNull();
    expect(nextMenuIndex("Escape", 0, 3)).toBeNull();
    expect(nextMenuIndex("ArrowDown", -1, 3)).toBe(0);
    expect(nextMenuIndex("ArrowUp", -1, 3)).toBe(2);
    expect(nextMenuIndex("ArrowDown", 2, 3)).toBe(0);
    expect(nextMenuIndex("ArrowUp", 0, 3)).toBe(2);
    expect(nextMenuIndex("Home", 2, 3)).toBe(0);
    expect(nextMenuIndex("End", 0, 3)).toBe(2);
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
        expect(ru!.galleryCaptions?.length, `${project.slug}.galleryCaptions`).toBe(new Set(project.gallery.map((item) => item.caption)).size);
      }
    }
  });
});
