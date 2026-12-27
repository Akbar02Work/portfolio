import { LocalizedText } from "@/components/ui/LocalizedText";
import { Modal } from "@/components/ui/Modal";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, type RefObject } from "react";
import { flushSync } from "react-dom";
import { getCreativeUrl, OLD_URL } from "@/constants/siteVersions";
import { rememberLocale, useI18n } from "@/i18n/useI18n";
import { NAV_FOCUS } from "./navigation";

export const HiddenVersionsDialog = ({ open, onOpenChange, returnFocusRef }: { open: boolean; onOpenChange: (open: boolean) => void; returnFocusRef: RefObject<HTMLElement | null> }) => {
  const { locale, t } = useI18n();
  // The transition to the other version starts from the page itself, so the dialog is gone before the browser takes its picture.
  // public/door/door.js sends `door-leave` right before that.
  useEffect(() => {
    if (!open) return;
    const close = () => flushSync(() => onOpenChange(false));
    window.addEventListener("door-leave", close);
    return () => window.removeEventListener("door-leave", close);
  }, [open, onOpenChange]);
  const versions = open ? [
    { title: "Creative", description: "creative" as const, href: getCreativeUrl("/", locale), onClick: () => rememberLocale(locale) },
    { title: "Old", description: "old" as const, href: OLD_URL },
  ] : [];

  const dismiss = () => onOpenChange(false);
  return (
    <Modal open={open} onDismiss={dismiss} returnFocusRef={returnFocusRef}
      label={t.hiddenVersions.title} descriptionId="versions-description"
      className="flex items-center justify-center p-4 bg-black/40 dark:bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none">
      <div data-state={open ? "open" : "closed"} className="relative w-full max-w-[32rem] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-background p-6 sm:p-8 shadow-2xl data-[state=open]:animate-in data-[state=open]:zoom-in-95 motion-reduce:animate-none">
        <h2 className="pr-8 text-heading-3 text-gray-900 dark:text-white"><LocalizedText>{(c) => c.hiddenVersions.title}</LocalizedText></h2>
        <p id="versions-description" className="mt-3 text-body-sm text-gray-600 dark:text-slate-300"><LocalizedText>{(c) => c.hiddenVersions.description}</LocalizedText></p>
        <div className="mt-6 space-y-3">
          {versions.map((v) => (
            <a key={v.title} href={v.href} onClick={v.onClick} data-hidden-version className={`group flex items-center justify-between gap-4 rounded-xl border border-neutral-200 dark:border-neutral-700 px-4 py-5 transition-colors hover:border-volt-ink dark:hover:border-volt ${NAV_FOCUS} focus-visible:outline-offset-2`}>
              <span className="min-w-0">
                <span className="block text-lg font-semibold text-gray-900 dark:text-white group-hover:text-volt-ink dark:group-hover:text-volt">{v.title}</span>
                <span className="mt-1 block text-body-sm text-gray-600 dark:text-slate-300"><LocalizedText>{(c) => c.hiddenVersions[v.description]}</LocalizedText></span>
              </span>
              <ArrowUpRight className="h-5 w-5 flex-none text-gray-600 dark:text-slate-300" aria-hidden="true" />
            </a>
          ))}
        </div>
        <button type="button" onClick={dismiss} aria-label={t.nav.closeMenu} className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 ${NAV_FOCUS}`}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </Modal>
  );
};
