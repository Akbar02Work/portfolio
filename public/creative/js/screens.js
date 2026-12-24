// data-screen holds the English phone image. The original src is usable without JS.
export function screenURL(screen, locale, dark, device = "phone") {
  const match = /^img\/lumingo-(\d+)-m-en\.webp$/.exec(screen);
  if (match) {
    const suffix = device === "laptop" ? "" : "-m";
    return `img/lumingo-${match[1]}${suffix}${locale === "en" ? "-en" : ""}.webp`;
  }
  return screen.replace("/voicenotes/", locale === "ru" ? "/voicenotes/ru/" : "/voicenotes/")
    .replace("-light.webp", dark ? "-dark.webp" : "-light.webp");
}
