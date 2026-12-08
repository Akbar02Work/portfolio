import { describe, expect, it } from "vitest";
import { localeFromPath, localizePath, stripLocale } from "../locales";

describe("locale paths", () => {
  it("detects locale prefixes without matching unrelated paths", () => {
    expect(localeFromPath("/")).toBe("en");
    expect(localeFromPath("/projects/voicenotes")).toBe("en");
    expect(localeFromPath("/russia")).toBe("en");
    expect(localeFromPath("/ru")).toBe("ru");
    expect(localeFromPath("/ru/")).toBe("ru");
    expect(localeFromPath("/ru/projects/voicenotes")).toBe("ru");
  });

  it("strips and adds the prefix without touching query or hash", () => {
    expect(stripLocale("/ru")).toBe("/");
    expect(stripLocale("/ru/projects/voicenotes?platform=web")).toBe("/projects/voicenotes?platform=web");
    expect(stripLocale("/russia")).toBe("/russia");
    expect(localizePath("/", "ru")).toBe("/ru");
    expect(localizePath("/projects/voicenotes?platform=web#top", "ru")).toBe("/ru/projects/voicenotes?platform=web#top");
    expect(localizePath("/ru/projects/voicenotes", "en")).toBe("/projects/voicenotes");
    expect(localizePath("/ru/projects/voicenotes", "ru")).toBe("/ru/projects/voicenotes");
    expect(localizePath("https://example.com", "ru")).toBe("https://example.com");
  });
});
