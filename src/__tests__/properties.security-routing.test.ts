import { describe, expect, it } from "vitest";
import { sanitizeUrl } from "@/lib/urlSanitizer";
import { isAllowedExternalUrl } from "@/lib/externalLinks";
import { getCreativeUrl } from "@/constants/siteVersions";
import {
  LOCALES,
  localeFromPath,
  localizePath,
  preferredLocale,
  stripLocale,
} from "@/i18n/locales";
import { messages } from "@/i18n/messages";
import { revealPhone, contactLinks, CONTACT_EMAIL } from "@/data/contacts";
import { projectsCatalog } from "@/data/projectCatalog";
import { projectsByLocale, getLocalizedProject } from "@/data/projects";
import { projectsSummaryByLocale } from "@/data/projectsSummary";

describe("URL sanitization & external allowlist", () => {
  it("rejects dangerous schemes, userinfo phishing, empty opaque mailto/tel, and preserves valid safe URLs", () => {
    const rejected = [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " \t\njavascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "blob:https://example.com/id",
      "ftp://example.com/file",
      "",
      "/relative/path",
      "http://example.com",
      "https://user@github.com/x",
      "https://user:pass@t.me/x",
      "mailto:",
      "mailto:   ",
      "mailto:?subject=hi",
      "tel:",
      "tel:   ",
      "tel:abc",
    ];
    for (const url of rejected) expect(sanitizeUrl(url), url).toBeNull();

    for (const safe of ["https://github.com/akbar", "mailto:hello@example.com", "tel:+1234567890"]) {
      expect(sanitizeUrl(safe), safe).toBe(safe);
    }
  });

  it("external URL allowlist rejects suffix spoofing, userinfo, http, and non-default ports", () => {
    for (const invalid of [
      "not-a-url",
      "mailto:user@example.com",
      "https://evil.example.com",
      "http://github.com/akbar",
      "https://evilgithub.com/akbar",
      "https://github.com.evil.com/akbar",
      "https://evil.com@github.com/akbar",
      "https://github.com:8443/akbar",
    ]) {
      expect(isAllowedExternalUrl(invalid), invalid).toBe(false);
    }

    for (const valid of [
      "https://github.com/akbar",
      "https://www.lumingo.me/en",
      "https://subdomain.t.me/channel",
      "https://play.google.com/store/apps",
      "https://linkedin.com/in/akbar",
    ]) {
      expect(isAllowedExternalUrl(valid), valid).toBe(true);
    }
  });
});

describe("Privacy and project catalog", () => {
  it("revealPhone returns a valid international display+tel pair without exposing raw phone in contactLinks", () => {
    const phone = revealPhone();
    expect(phone.value).toMatch(/^\+\d{9,15}$/);
    expect(phone.display.replace(/\s+/g, "")).toBe(phone.value);
    expect(JSON.stringify(contactLinks)).not.toContain(phone.value);
    expect(CONTACT_EMAIL).toContain("@");
  });

  it("cards, navigation and cases list the same projects in both languages", () => {
    const slugs = projectsCatalog.map((p) => p.slug);
    for (const locale of LOCALES) {
      expect(projectsSummaryByLocale[locale].map((p) => p.slug)).toEqual(slugs);
      expect(projectsByLocale[locale].map((p) => p.slug)).toEqual(slugs);
    }
    for (const locale of LOCALES) for (const project of projectsByLocale[locale]) {
      const titles = (device?: string) => project.screens.filter((s) => s.device === device).map((s) => s.title);
      if (project.screens.some((s) => s.device)) expect(titles("phone")).toEqual(titles("desktop"));
    }
    for (const p of projectsByLocale.en) {
      for (const loc of LOCALES) {
        const localized = getLocalizedProject(p, loc);
        expect(localized.title.length).toBeGreaterThan(0);
        expect(localized.summary.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("Locale routing and dictionary parity", () => {
  it("English leads to the English address of Creative; Russian keeps the plain one", () => {
    for (const path of ["/", "/ru", "/projects/unknown"]) {
      expect(getCreativeUrl(path, "en")).toMatch(/\/creative\/en$/);
      expect(getCreativeUrl(path, "ru")).toMatch(/\/creative\/$/);
    }
    for (const slug of ["voicenotes", "lumingo"]) for (const path of [`/projects/${slug}`, `/ru/projects/${slug}/`]) {
      expect(getCreativeUrl(path, "en")).toMatch(new RegExp(`/creative/${slug}/en$`));
      expect(getCreativeUrl(path, "ru")).toMatch(new RegExp(`/creative/${slug}$`));
    }
    expect(getCreativeUrl("/", "en")).not.toContain("?");
  });

  it("stripLocale and localizePath are idempotent, case-insensitive, open-redirect immune, and preserve query/hash", () => {
    expect(stripLocale("/ru/ru")).toBe("/");
    expect(stripLocale("/ru/RU/projects/voicenotes")).toBe("/projects/voicenotes");
    expect(stripLocale("/russia")).toBe("/russia");
    expect(localeFromPath("/russia")).toBe("en");
    expect(localeFromPath("/RU")).toBe("ru");
    expect(localeFromPath("/Ru/projects/voicenotes")).toBe("ru");
    expect(localizePath("/ru//evil.com", "en")).toBe("/evil.com");
    expect(localizePath("/RU", "ru")).toBe("/ru");
    expect(localizePath("/", "ru")).toBe("/ru");
    expect(localizePath("https://example.com", "ru")).toBe("https://example.com");
    expect(localizePath("/projects/voicenotes?platform=web#top", "ru")).toBe("/ru/projects/voicenotes?platform=web#top");
    expect(localizePath("/ru/projects/voicenotes?platform=web#top", "en")).toBe("/projects/voicenotes?platform=web#top");
  });

  it("preferredLocale honors explicit stored choice over browser languages and matches CIS primary subtags", () => {
    expect(preferredLocale("en", ["ru-RU"])).toBe("en");
    expect(preferredLocale("ru", ["en-US"])).toBe("ru");
    expect(preferredLocale("", ["RU"])).toBe("ru");
    expect(preferredLocale("", ["run"])).toBe("en");
    expect(preferredLocale("", ["uz-Latn-UZ"])).toBe("ru");
    expect(preferredLocale("de", [])).toBe("en");
    expect(preferredLocale(null, ["en-RU"])).toBe("en");
  });

  it("messages.en and messages.ru are structurally isomorphic", () => {
    const checkIso = (a: unknown, b: unknown, trail: string) => {
      expect(typeof b, trail).toBe(typeof a);
      if (typeof a === "string") {
        expect((a as string).trim().length, `en:${trail}`).toBeGreaterThan(0);
        expect((b as string).trim().length, `ru:${trail}`).toBeGreaterThan(0);
      } else if (typeof a === "function") {
        const outA = (a as (...args: unknown[]) => string)("Demo", "Android");
        const outB = (b as (...args: unknown[]) => string)("Demo", "Android");
        expect(typeof outA).toBe("string");
        expect(typeof outB).toBe("string");
        expect(outA.length).toBeGreaterThan(0);
        expect(outB.length).toBeGreaterThan(0);
      } else if (a && typeof a === "object") {
        const keysA = Object.keys(a as Record<string, unknown>).sort();
        const keysB = Object.keys(b as Record<string, unknown>).sort();
        expect(keysB, trail).toEqual(keysA);
        for (const k of keysA) {
          checkIso((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${trail}.${k}`);
        }
      }
    };
    checkIso(messages.en, messages.ru, "messages");
  });
});
