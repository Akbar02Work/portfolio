import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

const moveFocus = (e: KeyboardEvent<HTMLElement>) => {
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  if (!items.length) return;
  const i = items.indexOf(document.activeElement as HTMLElement), last = items.length - 1;
  let next;
  switch (e.key) {
    case "ArrowDown": next = i === last ? 0 : i + 1; break;
    case "ArrowUp": next = i <= 0 ? last : i - 1; break;
    case "Home": next = 0; break;
    case "End": next = last; break;
    default: return;
  }
  e.preventDefault();
  items[next]?.focus({ preventScroll: true });
};

type Opening = "hover" | "focus" | "first" | "last";

export function usePopupMenu(disabled = false) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const [opening, setOpening] = useState<Opening | null>(null);
  const isOpen = opening !== null;
  const close = useCallback(() => { clearTimeout(timer.current); setOpening(null); }, []);
  const focus = (last: boolean) => {
    const items = menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    items?.[last ? items.length - 1 : 0]?.focus({ preventScroll: true });
  };
  const open = (intent: Opening) => {
    clearTimeout(timer.current);
    if (disabled || (isOpen && intent === "hover")) return;
    if (opening === intent && (intent === "first" || intent === "last")) focus(intent === "last");
    setOpening(intent);
  };
  useIsomorphicLayoutEffect(() => {
    if (opening === "first" || opening === "last") focus(opening === "last");
  }, [opening]);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController(), { signal } = controller;
    document.addEventListener("pointerdown", (e) => {
      if (!button.current?.contains(e.target as Node) && !menu.current?.contains(e.target as Node)) close();
    }, { signal });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // Keep a surrounding mobile dialog open.
      close();
      if (menu.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
    }, { signal });
    return () => { controller.abort(); clearTimeout(timer.current); };
  }, [isOpen, close]);

  const leave = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (!menu.current?.contains(document.activeElement)) close(); }, 220);
  };
  const blur = (e: FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close(); };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); open(e.key === "ArrowUp" ? "last" : "first"); }
    else if (disabled && (e.key === "Enter" || e.key === " ")) e.preventDefault();
  };
  return {
    isOpen, opening, open, close, leave, blur,
    trigger: { ref: button, onKeyDown, "aria-haspopup": "menu", "aria-expanded": isOpen, "aria-controls": id } as const,
    panel: { ref: menu, id, role: "menu", "aria-hidden": !isOpen, onKeyDown: moveFocus },
  };
}
