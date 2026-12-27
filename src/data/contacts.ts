import { isAllowedExternalUrl } from "../lib/externalLinks.ts";
import { sanitizeUrl } from "../lib/urlSanitizer.ts";

export const EMAIL_USER = "Akbar02work", EMAIL_DOMAIN = "@gmail.com";
export const CONTACT_EMAIL = EMAIL_USER + EMAIL_DOMAIN;
export const EMAIL_HREF = `mailto:${CONTACT_EMAIL.toLowerCase()}`;
export type ContactLink = { id: "telegram" | "linkedin" | "github"; label: string; handle: string; href: string };

const links: ContactLink[] = [
  { id: "telegram", label: "Telegram", handle: "@Akbar02Work", href: "https://t.me/Akbar02Work" },
  { id: "linkedin", label: "LinkedIn", handle: "in/akbar02work", href: "https://www.linkedin.com/in/akbar02work" },
  { id: "github", label: "GitHub", handle: "Akbar02Work", href: "https://github.com/Akbar02Work" },
];

export const contactLinks = links.flatMap((link) => {
  const href = sanitizeUrl(link.href);
  return href && isAllowedExternalUrl(href) ? [{ ...link, href }] : [];
});

export const footerLinkOrder: ContactLink["id"][] = ["github", "telegram", "linkedin"];
const PHONE_PARTS = ["+998", "90", "694", "67", "69"] as const;
export const revealPhone = () => ({ display: PHONE_PARTS.join(" "), value: PHONE_PARTS.join("") });
