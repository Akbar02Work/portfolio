import { LocalizedText } from "@/components/ui/LocalizedText";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Check, Copy, Eye, X } from "lucide-react";
import { useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { CONTACT_EMAIL, EMAIL_HREF, contactLinks, revealPhone, type ContactLink } from "@/data/contacts";
import { useI18n } from "@/i18n/useI18n";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { CopySwap } from "@/components/ui/CopySwap";
import { CopyFailure, CopyNotice } from "@/components/ui/CopyNotice";

type CopyKey = "email" | "phone" | ContactLink["id"];

const ROW = "group grid w-full grid-cols-[1fr_auto] min-[380px]:grid-cols-[5.5rem_1fr_auto] sm:grid-cols-[7rem_1fr_auto] items-center gap-x-4 gap-y-1 py-4 text-left border-b border-neutral-200 dark:border-neutral-800 transition-colors hover:text-volt-ink dark:hover:text-volt focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt";
const LABEL = "col-span-2 min-[380px]:col-span-1 font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400";
const VAL = "min-w-0 max-w-full px-0.5 -mx-0.5 py-0.5 -my-0.5 text-base sm:text-lg font-medium text-gray-900 dark:text-white group-hover:text-volt-ink dark:group-hover:text-volt transition-colors";
const ICON = "w-4 h-4 flex-none text-neutral-400 group-hover:text-volt-ink dark:group-hover:text-volt transition-colors";
const [EMAIL_USER, EMAIL_DOMAIN] = [CONTACT_EMAIL.slice(0, CONTACT_EMAIL.indexOf("@")), CONTACT_EMAIL.slice(CONTACT_EMAIL.indexOf("@"))];

type ContactRowProps = {
  href: string; external?: boolean; label: ReactNode; value: ReactNode; wrap?: boolean;
  ariaLabel: string; title: string; copied: boolean; checked: boolean;
  onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
  notice?: { label: string; hint: string } | null;
  failure?: { message: string; action: string } | null;
};

const ContactRow = ({ href, external, label, value, wrap, ariaLabel, title, copied, checked, onClick, notice, failure }: ContactRowProps) => (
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
    {notice && <CopyNotice label={notice.label} hint={notice.hint} />}
    {failure && <CopyFailure message={failure.message} href={href} action={failure.action} external={external} />}
  </li>
);

const ContactList = ({ feedback }: { feedback: ReturnType<typeof useCopyFeedback<CopyKey>> }) => {
  const { t } = useI18n();
  const { copiedKey, copiedKeys, checkedKeys, copy } = feedback;
  const [phone, setPhone] = useState(() => (copiedKeys.has("phone") ? revealPhone() : null));
  const [copyFailed, setCopyFailed] = useState<CopyKey | null>(null);

  const handleCopy = async (key: CopyKey, value: string) => { setCopyFailed(null); if (!await copy(key, value)) setCopyFailed(key); };
  const onRowClick = (e: MouseEvent<HTMLAnchorElement>, key: CopyKey, value: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || copiedKeys.has(key)) return;
    e.preventDefault();
    void handleCopy(key, value);
  };

  const renderLink = (link: ContactLink) => (
    <ContactRow
      key={link.id} href={link.href} external label={link.label} value={link.handle}
      copied={copiedKeys.has(link.id)} checked={checkedKeys.has(link.id)}
      ariaLabel={copiedKeys.has(link.id) ? t.contact.linkOpenAria(link.label) : t.contact.linkCopyAria(link.label)}
      title={copiedKeys.has(link.id) ? t.contact.linkOpenHint(link.label) : t.contact.linkCopyAria(link.label)}
      onClick={(e) => onRowClick(e, link.id, link.href)}
      notice={copiedKey === link.id ? { label: t.contact.linkCopied(link.label), hint: t.contact.linkOpenHint(link.label) } : null}
      failure={copyFailed === link.id ? { message: t.contact.linkCopyFailed, action: t.contact.linkOpenAria(link.label) } : null}
    />
  );
  const [telegram, ...otherLinks] = contactLinks;

  return (
    <ul className="border-t border-neutral-200 dark:border-neutral-800 list-none">
      {telegram && renderLink(telegram)}
      <ContactRow
        href={EMAIL_HREF} wrap label={<LocalizedText>{(c) => c.contact.email}</LocalizedText>}
        value={<span className="flex flex-wrap select-text"><span>{EMAIL_USER}</span><span className="whitespace-nowrap">{EMAIL_DOMAIN}</span></span>}
        copied={copiedKeys.has("email")} checked={checkedKeys.has("email")}
        ariaLabel={copiedKeys.has("email") ? t.contact.emailAria(CONTACT_EMAIL) : t.contact.emailCopyAria(CONTACT_EMAIL)}
        title={copiedKeys.has("email") ? t.contact.emailOpenHint : t.footer.emailHint}
        onClick={(e) => onRowClick(e, "email", CONTACT_EMAIL)}
        notice={copiedKey === "email" ? { label: t.contact.emailCopied, hint: t.contact.emailOpenHint } : null}
        failure={copyFailed === "email" ? { message: t.contact.emailCopyFailed, action: t.contact.openMail } : null}
      />
      {phone ? (
        <ContactRow
          href={`tel:${phone.value}`} label={<LocalizedText>{(c) => c.contact.phone}</LocalizedText>}
          value={<span className="select-text tabular-nums">{phone.display}</span>}
          copied={copiedKeys.has("phone")} checked={checkedKeys.has("phone")}
          ariaLabel={copiedKeys.has("phone") ? t.contact.phoneAria(phone.display) : t.contact.phoneCopyAria(phone.display)}
          title={copiedKeys.has("phone") ? t.contact.phoneOpenHint : t.contact.phoneCopyAria(phone.display)}
          onClick={(e) => onRowClick(e, "phone", phone.value)}
          notice={copiedKey === "phone" ? { label: t.contact.phoneCopied, hint: t.contact.phoneOpenHint } : null}
          failure={copyFailed === "phone" ? { message: t.contact.phoneCopyFailed, action: t.contact.call } : null}
        />
      ) : (
        <li>
          <button type="button" onClick={() => { const next = revealPhone(); setPhone(next); void handleCopy("phone", next.value); }} className={ROW} aria-label={t.contact.phoneRevealAria}>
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

export const ContactDialog = ({ trigger, open, onOpenChange, returnFocusRef }: {
  trigger?: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void; returnFocusRef?: RefObject<HTMLElement | null>;
}) => {
  const { t } = useI18n();
  const feedback = useCopyFeedback<CopyKey>(6000);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] flex items-end md:items-center justify-center md:p-6 bg-black/40 dark:bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none">
          <Dialog.Content
            onOpenAutoFocus={(e) => { const first = e.target instanceof HTMLElement ? e.target.querySelector<HTMLElement>("li > a, li > button") : null; if (first) { e.preventDefault(); first.focus({ preventScroll: true }); } }}
            onCloseAutoFocus={(e) => { const target = returnFocusRef?.current; if (target?.isConnected && target.offsetParent !== null) { e.preventDefault(); target.focus({ preventScroll: true }); } }}
            className="relative w-full md:max-w-[38rem] max-h-[90dvh] overflow-y-auto bg-background border-t md:border border-neutral-200 dark:border-neutral-800 rounded-t-3xl md:rounded-3xl shadow-2xl px-6 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] md:p-10 data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom-8 md:data-[state=open]:slide-in-from-bottom-0 md:data-[state=open]:zoom-in-95 data-[state=open]:duration-300 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none"
          >
            <div aria-hidden="true" className="md:hidden absolute top-3 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700" />
            <p className="font-mono text-caption uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 mb-3"><LocalizedText>{(c) => c.contact.eyebrow}</LocalizedText></p>
            <Dialog.Title className="text-heading-2 text-gray-900 dark:text-white"><LocalizedText>{(c) => c.contact.title}</LocalizedText></Dialog.Title>
            <Dialog.Description className="mt-2 mb-8 text-body-sm text-neutral-500 dark:text-neutral-400"><LocalizedText>{(c) => c.contact.location}</LocalizedText></Dialog.Description>
            <ContactList feedback={feedback} />
            <Dialog.Close className="touch-no-ring absolute right-4 top-4 md:right-6 md:top-6 translate-y-1.5 p-2 rounded-full text-neutral-500 hover:text-gray-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-volt-ink dark:focus-visible:outline-volt" aria-label={t.contact.close}>
              <X className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
