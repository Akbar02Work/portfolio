import { useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

type Props = {
  open: boolean; onDismiss: () => void; returnFocusRef?: RefObject<HTMLElement | null>;
  label: string; descriptionId: string; className: string; children: ReactNode;
};

/** The browser owns focus containment, inertness and Escape. Keep the closing
 * sheet in the top layer until its own fade finishes, even if it reopens. */
export function Modal({ open, onDismiss, label, descriptionId, className, children, returnFocusRef }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [present, setPresent] = useState(open);
  const visible = open || present;

  useIsomorphicLayoutEffect(() => {
    const exit = !open && ref.current?.getAnimations?.()[0];
    if (!exit) { setPresent(open); return; }
    let cancelled = false;
    const finish = () => { if (!cancelled) setPresent(false); };
    void exit.finished.then(finish, finish);
    return () => { cancelled = true; };
  }, [open]);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    // Locking hides a classic scrollbar. Hold its width so the page behind doesn't move.
    const gap = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    document.body.style.setProperty("--scrollbar-gap", `${gap}px`);
    document.body.setAttribute("data-scroll-locked", "");
    if (el.showModal) el.showModal();
    else el.open = true;
    // Opened by a finger: Safari would draw a ring round the first link, as for a keyboard.
    if (window.matchMedia?.("(pointer: coarse)").matches) el.focus({ preventScroll: true });
    return () => {
      el.close?.();
      document.body.removeAttribute("data-scroll-locked");
      document.body.style.removeProperty("--scrollbar-gap");
      const target = returnFocusRef?.current;
      if (target?.isConnected && target.offsetParent !== null) target.focus({ preventScroll: true });
    };
  }, [visible, returnFocusRef]);

  return visible ? createPortal(
    <dialog
      ref={ref} tabIndex={-1} aria-label={label} aria-describedby={descriptionId} className={`site-modal ${className}`}
      data-state={open ? "open" : "closed"}
      onCancel={(event) => { event.preventDefault(); onDismiss(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onDismiss(); }}
    >{children}</dialog>, document.body,
  ) : null;
}
