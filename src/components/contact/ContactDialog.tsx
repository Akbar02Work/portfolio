import { LocalizedText } from "@/components/ui/LocalizedText";
import { Modal } from "@/components/ui/Modal";
import { ArrowUpRight, Check, Copy, Eye, X } from "lucide-react";
import { cloneElement, useState, type ReactElement, type MouseEvent, type ReactNode, type RefObject } from "react";
import { CONTACT_EMAIL, EMAIL_USER, EMAIL_DOMAIN, EMAIL_HREF, contactLinks, revealPhone, type ContactLink } from "@/data/contacts";
import type { Messages } from "@/i18n/messages";
import { useI18n } from "@/i18n/useI18n";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { CopySwap } from "@/components/ui/CopySwap";
import { CopyToast, type CopyMessage } from "@/components/ui/CopyNotice";
import { hasModifier } from "@/lib/click";

type CopyKey = "email" | "phone" | ContactLink["id"];

const ROW = "group grid w-full grid-cols-[1fr_auto] min-[380px]:grid-cols-[5.5rem_1fr_auto] sm:grid-cols-[7rem_1fr_auto] items-center gap-x-4 gap-y-1 py-4 text-left transition-colors hover:text-volt-ink dark:hover:text-volt focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";
const LABEL = "col-span-2 min-[380px]:col-span-1 font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400";
const VAL = "min-w-0 max-w-full px-0.5 -mx-0.5 py-0.5 -my-0.5 text-base sm:text-lg font-medium text-gray-900 dark:text-white group-hover:text-volt-ink dark:group-hover:text-volt transition-colors";
const ICON = "w-4 h-4 flex-none text-neutral-400 group-hover:text-volt-ink dark:group-hover:text-volt transition-colors";

type ContactRowProps = {
  href: string; external?: boolean; label: ReactNode; value: ReactNode; wrap?: boolean;
  ariaLabel: string; title: string; copied: boolean; checked: boolean;
  onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
};

const ContactRow = ({ href, external, label, value, wrap, ariaLabel, title, copied, checked, onClick }: ContactRowProps) => (
  <li>
    <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined} onClick={onClick} aria-label={ariaLabel} title={title} className={ROW}>
      <span className={LABEL}>{label}</span>
      <span className={`${wrap ? "whitespace-normal break-words" : "truncate"} ${VAL}`}>{value}</span>
      <CopySwap
        active={checked} className="justify-items-end"
        idle={copied ? <ArrowUpRight className={ICON} strokeWidth={2} aria-hidden="true" /> : <Copy className={ICON} strokeWidth={2} aria-hidden="true" />}
        done={<span className="inline-flex items-center gap-1.5 font-mono text-caption uppercase tracking-[0.14em] text-volt-ink dark:text-volt"><span className="sr-only"><LocalizedText>{(c) => c.contact.copied}</LocalizedText></span><Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" /></span>}
      />
    </a>
  </li>
);

const ContactList = ({ feedback }: { feedback: ReturnType<typeof useCopyFeedback<CopyKey>> }) => {
  const { t } = useI18n();
  const { copiedKeys, checkedKeys, copy, dismiss } = feedback;
  const emailCopied = copiedKeys.has("email"), phoneCopied = copiedKeys.has("phone");
  const [phone, setPhone] = useState(() => (phoneCopied ? revealPhone() : null));

  const onRowClick = (e: MouseEvent<HTMLAnchorElement>, key: CopyKey, value: string) => {
    if (hasModifier(e)) return;
    if (copiedKeys.has(key)) { dismiss(); return; }
    e.preventDefault();
    void copy(key, value);
  };

  const renderLink = (link: ContactLink) => {
    const copied = copiedKeys.has(link.id);
    return (
      <ContactRow
        key={link.id} href={link.href} external label={link.label} value={link.handle}
        copied={copied} checked={checkedKeys.has(link.id)}
        ariaLabel={copied ? t.contact.linkOpenAria(link.label) : t.contact.linkCopyAria(link.label)}
        title={copied ? t.contact.linkOpenHint(link.label) : t.contact.linkCopyAria(link.label)}
        onClick={(e) => onRowClick(e, link.id, link.href)}
      />
    );
  };
  const [telegram, ...otherLinks] = contactLinks;

  return (
    <ul className="border-t divide-y border-neutral-200 dark:border-neutral-800 divide-neutral-200 dark:divide-neutral-800 list-none">
      {telegram && renderLink(telegram)}
      <ContactRow
        href={EMAIL_HREF} wrap label={<LocalizedText>{(c) => c.contact.email}</LocalizedText>}
        value={<span className="flex flex-wrap select-text"><span>{EMAIL_USER}</span><span className="whitespace-nowrap">{EMAIL_DOMAIN}</span></span>}
        copied={emailCopied} checked={checkedKeys.has("email")}
        ariaLabel={emailCopied ? t.contact.emailAria(CONTACT_EMAIL) : t.contact.emailCopyAria(CONTACT_EMAIL)}
        title={emailCopied ? t.contact.emailOpenHint : t.footer.emailHint}
        onClick={(e) => onRowClick(e, "email", CONTACT_EMAIL)}
      />
      {phone ? (
        <ContactRow
          href={`tel:${phone.value}`} label={<LocalizedText>{(c) => c.contact.phone}</LocalizedText>}
          value={<span className="select-text tabular-nums">{phone.display}</span>}
          copied={phoneCopied} checked={checkedKeys.has("phone")}
          ariaLabel={phoneCopied ? t.contact.phoneAria(phone.display) : t.contact.phoneCopyAria(phone.display)}
          title={phoneCopied ? t.contact.phoneOpenHint : t.contact.phoneCopyAria(phone.display)}
          onClick={(e) => onRowClick(e, "phone", phone.value)}
        />
      ) : (
        <li>
          <button type="button" onClick={() => { const next = revealPhone(); setPhone(next); void copy("phone", next.value); }} className={ROW} aria-label={t.contact.phoneRevealAria}>
            <span className={LABEL}><LocalizedText>{(c) => c.contact.phone}</LocalizedText></span>
            <span className={`truncate ${VAL}`}><span className="text-neutral-500 dark:text-neutral-400"><LocalizedText>{(c) => c.contact.showNumber}</LocalizedText></span></span>
            <Eye className={ICON} strokeWidth={2} aria-hidden="true" />
          </button>
        </li>
      )}
      {otherLinks.map(renderLink)}
    </ul>
  );
};

const copyMessage = (t: Messages, copied: CopyKey | null, failed: CopyKey | null): CopyMessage | null => {
  const key = copied ?? failed;
  if (!key) return null;
  const c = t.contact;
  if (key === "email") return copied
    ? { label: c.emailCopied, hint: c.emailOpenHint }
    : { failure: c.emailCopyFailed, href: EMAIL_HREF, action: c.openMail };
  if (key === "phone") return copied
    ? { label: c.phoneCopied, hint: c.phoneOpenHint }
    : { failure: c.phoneCopyFailed, href: `tel:${revealPhone().value}`, action: c.call };
  const link = contactLinks.find(({ id }) => id === key);
  if (!link) return null;
  return copied
    ? { label: c.linkCopied(link.label), hint: c.linkOpenHint(link.label) }
    : { failure: c.linkCopyFailed, href: link.href, action: c.linkOpenAria(link.label), external: true };
};

export const ContactDialog = ({ trigger, open: controlled, onOpenChange, returnFocusRef }: {
  trigger?: ReactElement; open?: boolean; onOpenChange?: (open: boolean) => void; returnFocusRef?: RefObject<HTMLElement | null>;
}) => {
  const { t } = useI18n();
  const feedback = useCopyFeedback<CopyKey>(8000);
  const [local, setLocal] = useState(false);
  const open = controlled ?? local;
  const change = onOpenChange ?? setLocal;
  const dismiss = () => { feedback.dismiss(); change(false); };
  return (
    <>
      {trigger && cloneElement(trigger, { onClick: () => change(true) })}
      <Modal open={open} onDismiss={dismiss} returnFocusRef={returnFocusRef}
        label={t.contact.title} descriptionId="contact-description"
        className="flex items-end justify-center md:grid md:grid-cols-1 md:grid-rows-[1fr_auto_minmax(7rem,1fr)] md:justify-items-center md:px-6 md:pt-4 bg-black/40 dark:bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none">
        <div data-state={open ? "open" : "closed"} className="relative w-full md:row-start-2 md:max-w-[38rem] max-h-[90dvh] md:max-h-[calc(100dvh-8rem)] overflow-y-auto bg-background border-t md:border border-neutral-200 dark:border-neutral-800 rounded-t-3xl md:rounded-3xl shadow-2xl px-6 pt-8 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-10 md:pb-6 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:zoom-in-95 data-[state=open]:duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none">
          <div aria-hidden="true" className="md:hidden absolute top-3 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
          <h2 className="text-heading-2 text-gray-900 dark:text-white"><LocalizedText>{(c) => c.contact.title}</LocalizedText></h2>
          <p id="contact-description" className="mt-2 mb-8 text-body-sm text-neutral-500 dark:text-neutral-400"><LocalizedText>{(c) => c.contact.location}</LocalizedText></p>
          <ContactList feedback={feedback} />
          <button type="button" onClick={dismiss} className="touch-no-ring absolute right-3 top-7 md:right-7 md:top-10 lg:top-11 p-2 rounded-full text-neutral-500 hover:text-gray-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt" aria-label={t.contact.close}>
            <X className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <CopyToast message={copyMessage(t, feedback.copiedKey, feedback.failedKey)} />
      </Modal>
    </>
  );
};
