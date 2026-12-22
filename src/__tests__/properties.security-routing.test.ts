import { describe, expect, it, vi, afterEach } from "vitest";
import { arb, assertProperty } from "@/test/property";
import { sanitizeUrl } from "@/lib/urlSanitizer";
import { isAllowedExternalUrl } from "@/lib/externalLinks";
import { withBase } from "@/lib/urls";
import { storage } from "@/lib/storage";
import { getCreativeUrl, getOldUrl, getSignalLabUrl } from "@/constants/siteVersions";
import { buildProjectUrl } from "@/constants/routes";
import {
  LOCALES,
  localeFromPath,
  localizePath,
  preferredLocale,
  stripLocale,
  type Locale,
} from "@/i18n/locales";
import { messages } from "@/i18n/messages";
import { revealPhone, contactLinks, CONTACT_EMAIL } from "@/data/contacts";
import { projectsCatalog, publicProjectsCatalog, type ProjectPlatformId } from "@/data/projectCatalog";
import { allProjectsByLocale, getLocalizedProject, resolveProjectPlatform } from "@/data/projects";
import { comingSoon, projectsSummaryByLocale } from "@/data/projectsSummary";
import { syncHeadTags } from "@/components/PageSeo";
import { parseThemeMode, resolveTheme, type ThemeMode } from "@/hooks/useTheme";
import { initMonitoring } from "@/lib/monitoring";

const localeArb = arb.constantFrom<readonly Locale[]>("en", "ru");
const safeSegmentArb = arb.string({ minLength: 1, maxLength: 12, alphabet: "abcdefghijklmnopqrstuvwxyz0123456789-_" });
const pathArb = arb.map(
  arb.tuple(
    arb.array(arb.oneOf(safeSegmentArb, arb.constantFrom("ru", "RU", "Ru", "russia", "projects", "voicenotes", "")), { minLength: 0, maxLength: 5 }),
    arb.constantFrom("", "?a=1&b=2", "?preview=1", "?q=ru"),
    arb.constantFrom("", "#projects", "#about", "#top"),
  ),
  ([segs, search, hash]) => `/${segs.join("/")}${search}${hash}`,
);

describe("B01–B02: URL sanitization & external allowlist properties", () => {
  it("B01: rejects dangerous schemes, userinfo phishing, empty opaque mailto/tel, and preserves valid safe URLs", () => {
    const dangerSchemes = arb.constantFrom("javascript:", "data:", "vbscript:", "file:", "blob:", "ftp:", "JaVaScRiPt:", " \t\njavascript:");
    assertProperty(arb.tuple(dangerSchemes, arb.string({ maxLength: 20 })), ([scheme, rest]) => {
      expect(sanitizeUrl(`${scheme}${rest}`)).toBeNull();
    });

    for (const invalid of ["", "/relative/path", "http://example.com"]) {
      expect(sanitizeUrl(invalid)).toBeNull();
    }

    // Userinfo phishing (INV-1.5a)
    assertProperty(
      arb.tuple(safeSegmentArb, safeSegmentArb, arb.constantFrom("github.com", "lumingo.me", "t.me", "play.google.com")),
      ([user, pass, host]) => {
        expect(sanitizeUrl(`https://${user}@${host}/x`)).toBeNull();
        expect(sanitizeUrl(`https://${user}:${pass}@${host}/x`)).toBeNull();
      },
    );

    // Empty opaque mailto:/tel: (INV-1.5b)
    for (const empty of ["mailto:", "mailto:   ", "tel:", "tel:   ", "mailto:?subject=hi", "tel:abc"]) {
      expect(sanitizeUrl(empty)).toBeNull();
    }

    // Valid mailto / tel / https survive and remain parseable
    assertProperty(arb.tuple(safeSegmentArb, safeSegmentArb), ([u, d]) => {
      const email = `mailto:${u}@${d}.com`;
      expect(sanitizeUrl(email)).toBe(email);
      const https = `https://${d}.com/${u}`;
      expect(sanitizeUrl(https)).toBe(https);
    });
    assertProperty(arb.string({ minLength: 3, maxLength: 14, alphabet: "0123456789+-" }), (digits) => {
      if (!/[0-9]/.test(digits)) return;
      expect(sanitizeUrl(`tel:${digits}`)).toBe(`tel:${digits}`);
    });
  });

  it("B02: external URL allowlist rejects suffix spoofing, userinfo, http, and non-default ports", () => {
    for (const invalid of ["not-a-url", "mailto:user@example.com", "https://evil.example.com"]) {
      expect(isAllowedExternalUrl(invalid)).toBe(false);
    }
    expect(isAllowedExternalUrl("https://subdomain.t.me/channel")).toBe(true);
    const allowedDomains = arb.constantFrom("github.com", "linkedin.com", "t.me", "lumingo.me", "play.google.com");
    assertProperty(arb.tuple(allowedDomains, safeSegmentArb), ([host, seg]) => {
      expect(isAllowedExternalUrl(`https://${host}/${seg}`)).toBe(true);
      expect(isAllowedExternalUrl(`https://www.${host}/${seg}`)).toBe(true);
      expect(isAllowedExternalUrl(`http://${host}/${seg}`)).toBe(false);
      // Suffix spoofing
      expect(isAllowedExternalUrl(`https://evil${host}/${seg}`)).toBe(false);
      expect(isAllowedExternalUrl(`https://${host}.evil.com/${seg}`)).toBe(false);
      // Userinfo spoofing
      expect(isAllowedExternalUrl(`https://evil.com@${host}/${seg}`)).toBe(false);
      // Non-default port (INV-1.5c)
      expect(isAllowedExternalUrl(`https://${host}:8443/${seg}`)).toBe(false);
      expect(isAllowedExternalUrl(`https://${host}:8080/${seg}`)).toBe(false);
    });
  });
});

describe("B04–B05: Privacy & Draft Isolation catalog invariants", () => {
  it("B04: revealPhone returns a valid international display+tel pair without exposing raw phone in contactLinks", () => {
    const phone = revealPhone();
    expect(phone.value).toMatch(/^\+\d{9,15}$/);
    expect(phone.display.replace(/\s+/g, "")).toBe(phone.value);
    expect(JSON.stringify(contactLinks)).not.toContain(phone.value);
    expect(CONTACT_EMAIL).toContain("@");
  });

  it("B05: unpublished drafts stay out of publicProjectsCatalog & production summaries, while coming-soon card omits links", () => {
    const draftSlugs = projectsCatalog.filter((p) => !p.published).map((p) => p.slug);
    const publicSlugs = publicProjectsCatalog.map((p) => p.slug);
    expect(draftSlugs.length).toBeGreaterThan(0);
    for (const slug of draftSlugs) {
      expect(publicSlugs).not.toContain(slug);
      for (const locale of LOCALES) {
        expect(projectsSummaryByLocale[locale].some((p) => p.slug === slug)).toBe(false);
      }
    }
    expect(comingSoon.length).toBe(draftSlugs.length);
    for (const card of comingSoon) {
      expect("links" in card).toBe(false);
      expect(card.descriptions.en.length).toBeGreaterThan(0);
      expect(card.descriptions.ru.length).toBeGreaterThan(0);
    }
    // Every project catalog entry has localized counterpart in both languages
    for (const p of allProjectsByLocale.en) {
      for (const loc of LOCALES) {
        const localized = getLocalizedProject(p, loc);
        expect(localized.title.length).toBeGreaterThan(0);
        expect(localized.summary.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("B10–B12: Trailing slashes, withBase, and project route builders", () => {
  it("B10: version URLs always keep the trailing slash; only Signal Lab asks for its intro", () => {
    const signalLab = new URL(getSignalLabUrl(), window.location.origin);
    expect(signalLab.pathname.endsWith("/")).toBe(true);
    expect(signalLab.searchParams.get("intro")).toBe("1");
    expect(getCreativeUrl().endsWith("/creative/")).toBe(true);
    expect(getOldUrl().endsWith("/old/")).toBe(true);
  });

  it("B11: withBase never double-prefixes schemes or emits protocol-relative URLs", () => {
    assertProperty(arb.oneOf(safeSegmentArb, arb.map(safeSegmentArb, (s) => `/${s}`), arb.map(safeSegmentArb, (s) => `///${s}`)), (p) => {
      const out = withBase(p);
      expect(out.startsWith("//")).toBe(false);
    });
    assertProperty(arb.tuple(arb.constantFrom("https://", "http://", "mailto:", "tel:"), safeSegmentArb), ([scheme, rest]) => {
      const input = `${scheme}${rest}`;
      expect(withBase(input)).toBe(input);
    });
  });

  it("B12: buildProjectUrl encodes slugs and resolveProjectPlatform always lands on a valid platform", () => {
    assertProperty(
      arb.tuple(
        arb.string({ minLength: 1, maxLength: 16, alphabet: "abc123 /?#%-" }),
        arb.constantFrom<readonly (ProjectPlatformId | undefined)[]>(undefined, "android", "web", "ios"),
      ),
      ([slug, platform]) => {
        const url = buildProjectUrl(slug, platform);
        expect(url.startsWith("/projects/")).toBe(true);
        const [pathname, query] = url.split("?");
        expect(decodeURIComponent(pathname!.slice("/projects/".length))).toBe(slug);
        if (platform) expect(query).toBe(`platform=${platform}`);
        else expect(query).toBeUndefined();
      },
    );

    const lumingo = allProjectsByLocale.en.find((p) => p.platforms.length > 0)!;
    assertProperty(arb.oneOf(arb.constantFrom("web", "android", "ios", "", "unknown"), arb.string({ maxLength: 10 })), (requested) => {
      const resolved = resolveProjectPlatform(lumingo, requested);
      expect(lumingo.platforms.some((p) => p.id === resolved.activePlatform)).toBe(true);
      if (lumingo.platforms.some((p) => p.id === requested)) {
        expect(resolved.activePlatform).toBe(requested);
      } else {
        expect(resolved.activePlatform).toBe(lumingo.platforms[0]!.id);
      }
    });
    const noPlatforms = allProjectsByLocale.en.find((p) => p.platforms.length === 0)!;
    expect(resolveProjectPlatform(noPlatforms, "web")).toBe(noPlatforms);
  });
});

describe("B14–B16: Locale routing, preferredLocale, and dictionary isomorphism", () => {
  it("B14: stripLocale is idempotent, case-insensitive, open-redirect immune, and respects segment boundaries", () => {
    assertProperty(pathArb, (p) => {
      const stripped = stripLocale(p);
      // Idempotence (fixes INV-1.1a: /ru/ru -> /)
      expect(stripLocale(stripped)).toBe(stripped);
      // No open-redirect protocol-relative output (fixes INV-1.1b: /ru//evil.com)
      expect(stripped.startsWith("//")).toBe(false);
      // Always starts with /
      expect(stripped.startsWith("/")).toBe(true);
      // Locale prefix fully stripped regardless of case (INV-1.2)
      expect(localeFromPath(stripped)).toBe("en");
    });

    // Explicit regression witnesses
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
  });

  it("B14: localizePath preserves query & hash, never emits '//', and is idempotent per target locale", () => {
    assertProperty(arb.tuple(pathArb, localeArb), ([raw, target]) => {
      const out = localizePath(raw, target);
      expect(out.startsWith("//")).toBe(false);
      expect(localizePath(out, target)).toBe(out);
      const [pathPart] = out.split(/[?#]/);
      expect(localeFromPath(pathPart!)).toBe(target);
      expect(stripLocale(out)).toBe(stripLocale(raw));
      // Query and hash preserved verbatim
      const rawSuffix = raw.slice(raw.search(/[?#]/) === -1 ? raw.length : raw.search(/[?#]/));
      const outSuffix = out.slice(out.search(/[?#]/) === -1 ? out.length : out.search(/[?#]/));
      expect(outSuffix).toBe(rawSuffix);
    });
  });

  it("B15: preferredLocale honors explicit stored choice over browser languages and matches CIS primary subtags", () => {
    const langsArb = arb.array(
      arb.constantFrom("en-US", "ru-RU", "be-BY", "kk-KZ", "uz-UZ", "ky-KG", "tg-TJ", "tk-TM", "hy-AM", "az-AZ", "uk-UA", "fr-FR", "de-DE", "en-RU", "ja-JP"),
      { minLength: 0, maxLength: 5 },
    );
    const cisSet = new Set(["ru", "hy", "az", "be", "kk", "ky", "tg", "tk", "uz"]);
    assertProperty(arb.tuple(arb.constantFrom<readonly (Locale | null)[]>(null, "en", "ru"), langsArb), ([stored, langs]) => {
      const picked = preferredLocale(stored, langs);
      if (stored) {
        expect(picked).toBe(stored);
      } else {
        const primary = (langs[0] ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
        expect(picked).toBe(cisSet.has(primary) ? "ru" : "en");
      }
    });
    expect(preferredLocale("", ["RU"])).toBe("ru");
    expect(preferredLocale("", ["run"])).toBe("en");
    expect(preferredLocale("", ["uz-Latn-UZ"])).toBe("ru");
    expect(preferredLocale("de", [])).toBe("en");
    // Region subtag "-RU" on English must NOT trigger Russian
    expect(preferredLocale(null, ["en-RU"])).toBe("en");
  });

  it("B16: messages.en and messages.ru are structurally isomorphic (identical keys, value types, and non-empty strings)", () => {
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

describe("B18, B20–B22, B42: SEO syncHeadTags, storage resilience, theme parsing, monitoring", () => {
  afterEach(() => {
    document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it("B18: syncHeadTags maintains exact uniqueness and removes stale tags across arbitrary route walks", () => {
    const tagSetArb = arb.array(
      arb.record({
        title: safeSegmentArb,
        noIndex: arb.boolean(),
        locale: localeArb,
      }),
      { minLength: 1, maxLength: 8 },
    );

    assertProperty(tagSetArb, (steps) => {
      for (const step of steps) {
        const tags: Array<["meta" | "link", Record<string, string>]> = [
          ["meta", { name: "title", content: step.title }],
          ["meta", { name: "robots", content: step.noIndex ? "noindex, nofollow" : "index, follow" }],
          ["link", { rel: "canonical", href: `https://example.com/${step.locale}` }],
          ...(step.noIndex ? [] : [
            ["link", { rel: "alternate", hreflang: "en", href: "https://example.com/" }] as ["link", Record<string, string>],
            ["link", { rel: "alternate", hreflang: "ru", href: "https://example.com/ru" }] as ["link", Record<string, string>],
          ]),
        ];
        syncHeadTags(tags);
        const nodes = document.head.querySelectorAll("[data-seo]");
        expect(nodes.length).toBe(tags.length);
        const alternates = document.head.querySelectorAll('[data-seo][rel="alternate"]');
        expect(alternates.length).toBe(step.noIndex ? 0 : 2);
      }
    }, { runs: 60 });
  });

  it("B21: storage never throws under adversarial throwing localStorage or QuotaExceededError", () => {
    const origDesc = Object.getOwnPropertyDescriptor(window, "localStorage");
    try {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() { throw new DOMException("SecurityError"); },
      });
      assertProperty(arb.tuple(safeSegmentArb, arb.string({ maxLength: 20 })), ([k, fallback]) => {
        expect(storage.getString(k, fallback)).toBe(fallback);
        expect(() => storage.setString(k, "value")).not.toThrow();
      }, { runs: 40 });

      const quotaStore = {
        getItem: () => null,
        setItem: () => { throw new DOMException("QuotaExceededError"); },
      };
      Object.defineProperty(window, "localStorage", { configurable: true, get: () => quotaStore });
      expect(() => storage.setString("theme-mode", "dark")).not.toThrow();
    } finally {
      if (origDesc) Object.defineProperty(window, "localStorage", origDesc);
    }
  });

  it("B22: parseThemeMode handles legacy JSON-quoted strings and arbitrary garbage safely", () => {
    assertProperty(arb.tuple(arb.string({ maxLength: 20 }), arb.boolean()), ([raw, systemDark]) => {
      const mode: ThemeMode = parseThemeMode(raw);
      expect(["light", "dark", "system"]).toContain(mode);
      const resolved = resolveTheme(mode, systemDark);
      expect(["light", "dark"]).toContain(resolved);
      if (mode !== "system") expect(resolved).toBe(mode);
      else expect(resolved).toBe(systemDark ? "dark" : "light");
    });
    for (const mode of ["light", "dark", "system"]) {
      expect(parseThemeMode(mode)).toBe(mode);
      expect(parseThemeMode(JSON.stringify(mode))).toBe(mode);
    }
    expect(parseThemeMode('""')).toBe("system");
  });

  it("B42: initializes safely outside production", () => {
    expect(() => initMonitoring()).not.toThrow();
  });
});
