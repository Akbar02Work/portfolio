import { afterEach, describe, expect, it } from "vitest";
import { sanitizeUrl } from "@/lib/urlSanitizer";
import { isAllowedExternalUrl } from "@/lib/externalLinks";
import { withBase } from "@/lib/urls";
import { storage } from "@/lib/storage";
import { LOCALES, localeFromPath, localizePath, preferredLocale, stripLocale } from "@/i18n/locales";
import { revealPhone, contactLinks } from "@/data/contacts";
import { projectsByLocale } from "@/data/projects";
import { projectsCatalog } from "@/data/projectCatalog";
import { projectTranslationsRu } from "@/data/i18n/projects.ru";
import { syncHeadTags } from "@/components/PageSeo";
import { parseThemeMode } from "@/hooks/useTheme";

describe("Links", () => {
  it("rejects unsafe and empty addresses and keeps the safe ones", () => {
    for (const url of ["javascript:alert(1)", " \t\njavascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc", "blob:x", "http://example.com", "/relative", "", "https://user@github.com/x", "https://user:pass@github.com/x", "mailto:", "mailto:?subject=hi", "tel:", "tel:abc"]) expect(sanitizeUrl(url), url).toBeNull();
    for (const url of ["https://github.com/x", "mailto:a@b.com", "tel:+998901234567"]) expect(sanitizeUrl(url), url).toBe(url);
  });

  it("opens only the known sites, not their imitations", () => {
    for (const url of ["https://github.com/x", "https://www.github.com/x", "https://subdomain.t.me/x"]) expect(isAllowedExternalUrl(url), url).toBe(true);
    for (const url of ["http://github.com/x", "https://evilgithub.com/x", "https://github.com.evil.com/x", "https://evil.com@github.com/x", "https://github.com:8443/x", "https://evil.example.com", "not-a-url"]) expect(isAllowedExternalUrl(url), url).toBe(false);
  });

  it("never turns a path into the address of another site", () => {
    const origin = "https://portfolio.test";
    for (const prefix of ["", "/ru", "/RU/ru"]) for (const space of ["", "\t", "\r\n"]) {
      for (const separator of ["/", "\\", "//", "\\/"]) {
        const path = prefix + "/" + space + separator + "evil.com/x?url=//t.me#//github.com";
        for (const result of [withBase(path), ...LOCALES.map((lang) => localizePath(path, lang))]) {
          expect(new URL(result, origin).origin, JSON.stringify(path)).toBe(origin);
        }
      }
    }
    expect(withBase("https://example.com")).toBe("https://example.com");
    expect(localizePath("/ru//evil.com", "en")).toBe("/evil.com");
  });

  it("does not hold the phone number in the open contact links", () => {
    expect(JSON.stringify(contactLinks)).not.toContain(revealPhone().value);
  });
});

describe("Languages", () => {
  it("reads and changes the language of an address and keeps the rest of it", () => {
    for (const [path, locale, plain] of [["/russia", "en", "/russia"], ["/RU", "ru", "/"], ["/ru/ru", "ru", "/"], ["/Ru/projects/voicenotes", "ru", "/projects/voicenotes"]] as const) {
      expect(localeFromPath(path), path).toBe(locale);
      expect(stripLocale(path), path).toBe(plain);
    }
    expect(localizePath("/", "ru")).toBe("/ru");
    expect(localizePath("/RU", "ru")).toBe("/ru");
    expect(localizePath("/projects/voicenotes?platform=web#top", "ru")).toBe("/ru/projects/voicenotes?platform=web#top");
    expect(localizePath("https://example.com", "ru")).toBe("https://example.com");
    for (const prefix of ["", "/ru", "//RU/ru", "/ru//ru"]) for (const path of ["/", "/russia", "/projects/lumingo"]) {
      for (const suffix of ["", "?platform=web#top", "#/ru", "?next=//ru"]) {
        const input = prefix + path + suffix;
        for (const lang of LOCALES) {
          const output = localizePath(input, lang);
          expect(localeFromPath(output), input).toBe(lang);
          expect(stripLocale(output), input).toBe(path + suffix);
          for (const next of LOCALES) expect(localizePath(output, next), input).toBe(localizePath(input, next));
        }
      }
    }
  });

  it("opens the language that was chosen, and without a choice the first one of the browser", () => {
    for (const [stored, browser, expected] of [["en", ["ru-RU"], "en"], ["ru", ["en-US"], "ru"], [null, ["ru-RU"], "ru"], [null, ["uz-Latn-UZ"], "ru"], [null, ["en-RU"], "en"], [null, ["fr-FR", "ru"], "en"], [null, [], "en"], ["de", [], "en"]] as const) {
      expect(preferredLocale(stored, browser), `${stored}, ${browser}`).toBe(expected);
    }
  });

  it("translates every feature and caption of every project", () => {
    for (const project of projectsCatalog) {
      const ru = projectTranslationsRu[project.slug];
      expect(ru?.keyFeatures?.length, `${project.slug}: features`).toBe(project.keyFeatures.length);
      if (project.gallery.length) expect(ru?.galleryCaptions?.length, `${project.slug}: captions`).toBe(new Set(project.gallery.map((item) => item.caption)).size);
    }
  });

  it("shows the same screens on every device, so the switch keeps the step", () => {
    for (const locale of LOCALES) for (const project of projectsByLocale[locale]) {
      const titles = (device: string) => project.screens.filter((s) => s.device === device).map((s) => s.title);
      if (project.screens.some((s) => s.device)) expect(titles("phone"), `${locale} ${project.slug}`).toEqual(titles("desktop"));
    }
  });
});

describe("Page state", () => {
  afterEach(() => document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove()));

  it("replaces the SEO tags of the last page instead of piling them up", () => {
    syncHeadTags([["meta", { name: "robots", content: "index, follow" }], ["link", { rel: "alternate", hreflang: "ru", href: "https://example.com/ru" }]]);
    for (const tag of document.head.querySelectorAll("[data-seo]")) document.head.append(tag.cloneNode());
    syncHeadTags([["meta", { name: "robots", content: "noindex, nofollow" }]]);
    expect([...document.head.querySelectorAll("[data-seo]")].map((el) => el.getAttribute("content"))).toEqual(["noindex, nofollow"]);
  });

  it("works without storage", () => {
    const original = Object.getOwnPropertyDescriptor(window, "localStorage")!;
    try {
      Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("SecurityError"); } });
      expect(storage.getString("theme-mode", "system")).toBe("system");
      expect(() => storage.setString("theme-mode", "dark")).not.toThrow();
    } finally {
      Object.defineProperty(window, "localStorage", original);
    }
  });

  it("reads a saved theme, also in the old quoted form, and ignores garbage", () => {
    expect(["dark", '"light"', "", "garbage"].map((raw) => parseThemeMode(raw))).toEqual(["dark", "light", "system", "system"]);
  });
});
