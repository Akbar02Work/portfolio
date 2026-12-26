import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import type { ProjectSummary } from "@/data/projectsSummary";

/** Roving menu-item index with proper wrap-around (including ArrowUp when index === -1). */
export const nextMenuIndex = (key: string, current: number, length: number): number | null => {
  if (length <= 0) return null;
  if (key === "ArrowDown") return (current + 1) % length;
  if (key === "ArrowUp") return current < 0 ? length - 1 : (current - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
};

/** Arrow, Home and End keys inside a menu. */
export const moveMenuFocus = (e: KeyboardEvent<HTMLElement>) => {
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  const next = nextMenuIndex(e.key, items.indexOf(document.activeElement as HTMLElement), items.length);
  if (next === null) return;
  e.preventDefault();
  items[next]?.focus({ preventScroll: true });
};

export const useProjectsMenu = ({ projects }: { projects: ProjectSummary[] }) => {
  const [isProjectsMenuOpen, setOpen] = useState(false);
  const projectsMenuRef = useRef<HTMLDivElement | null>(null);
  const projectsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
  }, []);
  const openProjectsMenu = useCallback(() => { clearTimer(); setOpen(true); }, [clearTimer]);
  const closeProjectsMenuNow = useCallback(() => { clearTimer(); setOpen(false); }, [clearTimer]);
  const scheduleCloseProjectsMenu = useCallback(() => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (!projectsMenuRef.current?.contains(document.activeElement)) setOpen(false);
    }, 220);
  }, [clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const handleProjectsBlur = useCallback((e: FocusEvent<HTMLLIElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeProjectsMenuNow();
  }, [closeProjectsMenuNow]);

  const handleProjectsKeyDown = useCallback((e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      openProjectsMenu();
      requestAnimationFrame(() => {
        const menu = projectsMenuRef.current;
        if (document.activeElement !== projectsTriggerRef.current || menu?.getAttribute("aria-hidden") !== "false") return;
        menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
      });
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeProjectsMenuNow();
    }
  }, [closeProjectsMenuNow, openProjectsMenu]);

  const handleProjectsMenuKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeProjectsMenuNow();
      projectsTriggerRef.current?.focus({ preventScroll: true });
      return;
    }
    moveMenuFocus(e);
  }, [closeProjectsMenuNow]);

  return {
    projectMenu: projects, isProjectsMenuOpen, openProjectsMenu, closeProjectsMenuNow,
    scheduleCloseProjectsMenu, projectsMenuRef, projectsTriggerRef,
    handleProjectsBlur, handleProjectsKeyDown, handleProjectsMenuKeyDown,
  };
};
