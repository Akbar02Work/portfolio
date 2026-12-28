import { LocalizedText } from "@/components/ui/LocalizedText";
import type { MouseEvent } from "react";
import { AnimatedSection } from "@/components/AnimatedSection";
import { CopySwap } from "@/components/ui/CopySwap";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { CopyFailure } from "@/components/ui/CopyNotice";
import { ArrowUpRight, CircleCheck, Copy } from "lucide-react";
import { CONTACT_EMAIL as EMAIL, EMAIL_USER, EMAIL_DOMAIN, EMAIL_HREF, contactLinks, footerLinkOrder } from "@/data/contacts";
import { useI18n } from "@/i18n/useI18n";
import { BackToTop } from "@/components/BackToTop";
import { hasModifier } from "@/lib/click";

const socialLinks = footerLinkOrder.flatMap((id) => { const l = contactLinks.find((c) => c.id === id); return l ? [{ href: l.href, label: l.label }] : []; });

export const Footer = () => {
  const { t } = useI18n();
  const { copiedKeys, checkedKeys, failedKey, copy } = useCopyFeedback<"email">();
  const emailCopied = copiedKeys.has("email"), emailChecked = checkedKeys.has("email");

  const onEmailClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (hasModifier(e) || emailCopied) return;
    e.preventDefault();
    void copy("email", EMAIL);
  };

  const icon = "shrink-0 w-[0.6em] h-[0.6em] translate-y-[0.06em] md:translate-y-[0.08em] text-volt-ink dark:text-volt";
  const IdleIcon = emailCopied && !emailChecked ? ArrowUpRight : Copy;
  return (
    <AnimatedSection delay={120}>
      <footer id="contact" data-chapter={t.nav.contact} className="bg-background border-t border-neutral-200 dark:border-neutral-800">
        <div className="max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12 py-10 md:py-12">
          <a href={EMAIL_HREF} onClick={onEmailClick} aria-label={emailCopied ? t.contact.emailAria(EMAIL) : t.contact.emailCopyAria(EMAIL)} className="group inline-flex font-semibold text-gray-900 dark:text-white hover:text-volt-ink dark:hover:text-volt transition-colors duration-200 text-[clamp(1.75rem,6vw,4.5rem)] leading-[1.05] tracking-tight">
            <CopySwap
              active={emailChecked} className="copy-swap--footer"
              idle={
                <span className="inline-flex flex-wrap items-baseline">
                  <span className="whitespace-nowrap">{EMAIL_USER}</span>
                  <span className="inline-flex items-center gap-2 md:gap-4 whitespace-nowrap">
                    {EMAIL_DOMAIN}<IdleIcon className={icon} strokeWidth={2} aria-hidden="true" />
                  </span>
                </span>
              }
              done={
                <span className="inline-flex items-center gap-2 md:gap-4 whitespace-nowrap" data-nosnippet="">
                  {t.contact.copied}<CircleCheck className={icon} strokeWidth={2} aria-hidden="true" />
                </span>
              }
            />
          </a>
          <span className="sr-only" aria-live="polite">{emailChecked ? t.contact.emailCopied : ""}</span>
          {failedKey === "email" && <CopyFailure message={t.contact.emailCopyFailed} href={EMAIL_HREF} action={t.contact.openMail} />}

          <nav className="mt-8 md:mt-10 flex flex-wrap items-center gap-4" aria-label={t.footer.socialLinks}>
            {socialLinks.map((link) => (
              <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={t.contact.linkOpenAria(link.label)} className="group inline-flex items-center gap-2 rounded-full border border-neutral-300 dark:border-neutral-700 px-5 py-2.5 font-mono text-sm uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 hover:border-volt-ink dark:hover:border-volt hover:text-volt-ink dark:hover:text-volt transition-colors">
                {link.label}<ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={2} aria-hidden="true" />
              </a>
            ))}
          </nav>
        </div>
        <div className="site-footer-bottom border-t border-neutral-200 dark:border-neutral-800 py-6">
          <div className="max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12 flex flex-col items-center gap-4">
            <p className="w-full min-w-0 text-center font-mono text-caption uppercase tracking-[0.2em] text-neutral-500"><LocalizedText>{(c) => c.footer.credit}</LocalizedText></p>
            <BackToTop placement="footer" />
          </div>
        </div>
      </footer>
    </AnimatedSection>
  );
};
