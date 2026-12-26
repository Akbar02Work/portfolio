import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { clsx as cn } from "clsx";
import { scrollBehavior } from "@/lib/motion";
import { useI18n } from "@/i18n/useI18n";
import { LocalizedText } from "@/components/ui/LocalizedText";

export const BackToTop = ({ placement = "floating" }: { placement?: "floating" | "footer" }) => {
  const { t } = useI18n();
  const [isVisible, setIsVisible] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const blur = () => { const el = buttonRef.current; if (el) window.setTimeout(() => el.blur(), 0); };

  useEffect(() => {
    if (placement === "footer") return;
    let raf = 0;
    const sync = () => { raf = 0; setIsVisible(window.scrollY > 300); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sync); };
    window.addEventListener("scroll", onScroll, { passive: true });
    sync();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, [placement]);

  const visible = placement === "footer" || isVisible;
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => { window.scrollTo({ top: 0, behavior: scrollBehavior() }); blur(); }}
      onPointerUp={blur}
      onPointerCancel={blur}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      aria-label={t.nav.backToTop}
      className={cn(
        "no-touch-hover touch-no-ring items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt",
        placement === "footer"
          ? "inline-flex min-[901px]:hidden shrink-0 gap-2 py-2 text-sm font-semibold text-volt-ink dark:text-volt transition-opacity duration-300 hover:opacity-75 active:translate-y-px"
          : "hidden min-[901px]:inline-flex fixed bottom-8 right-8 z-40 p-3 rounded-full bg-black dark:bg-white text-white dark:text-black shadow-lg ring-2 ring-transparent ring-offset-2 ring-offset-white dark:ring-offset-slate-950 hover:ring-volt-ink dark:hover:ring-volt transition-[opacity,transform,box-shadow] duration-300 hover:scale-110 active:scale-95",
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none",
      )}
    >
      {placement === "footer" && <LocalizedText>{(copy) => copy.nav.backToTop}</LocalizedText>}
      <ArrowUp className={placement === "footer" ? "w-4 h-4" : "w-6 h-6"} strokeWidth={2} aria-hidden="true" />
    </button>
  );
};
