import { LocalizedText } from "@/components/ui/LocalizedText";
import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { buildProjectUrl } from "@/constants/routes";
import type { useProjectsMenu } from "@/hooks/useProjectsMenu";
import { useI18n } from "@/i18n/useI18n";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeMenu } from "./ThemeMenu";
import { GLASS_MENU, NAV_FOCUS, navLinks, type NavLinkId } from "./navigation";

const EASE = "[transition-duration:350ms] [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

type Props = {
  activeSection: NavLinkId | "";
  handleNavItemClick: (sectionId: NavLinkId) => void;
  closeMobileMenu: () => void;
  projectsMenu: ReturnType<typeof useProjectsMenu>;
  onContactClick: (returnFocusTo: HTMLElement | null) => void;
  onContactIntent?: () => void;
};

export const DesktopNav = ({ activeSection, handleNavItemClick, closeMobileMenu, projectsMenu, onContactClick, onContactIntent }: Props) => {
  const { t, localize, locale } = useI18n();
  const navRef = useRef<HTMLDivElement>(null);
  const boxesRef = useRef<Record<string, { left: number; width: number }>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const activeRef = useRef(activeSection);
  activeRef.current = activeSection;

  const sync = (section: NavLinkId | "") => {
    const next = section ? boxesRef.current[section] ?? null : null;
    setIndicator((prev) => (prev?.left === next?.left && prev?.width === next?.width ? prev : next));
  };

  useIsomorphicLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const nb = nav.getBoundingClientRect();
      const map: Record<string, { left: number; width: number }> = {};
      nav.querySelectorAll<HTMLButtonElement>("[data-nav-section]").forEach((btn) => {
        const r = btn.getBoundingClientRect();
        if (!r.width) return;
        const st = window.getComputedStyle(btn), pl = parseFloat(st.paddingLeft), pr = parseFloat(st.paddingRight);
        map[btn.dataset.navSection ?? ""] = { left: r.left - nb.left + pl, width: r.width - pl - pr };
      });
      boxesRef.current = map;
      sync(activeRef.current);
    };
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(nav);
    nav.querySelectorAll("[data-nav-section]").forEach((btn) => ro?.observe(btn));
    let disposed = false;
    void document.fonts?.ready.then(() => { if (!disposed) measure(); });
    return () => { disposed = true; ro?.disconnect(); };
  }, [locale]);

  useIsomorphicLayoutEffect(() => { sync(activeSection); }, [activeSection]);

  const linkClass = (active: boolean) =>
    `relative block py-2 px-3 text-[0.9375rem] font-normal transition-colors ${EASE} ${NAV_FOCUS} focus-visible:outline-offset-2 ${
      active ? "text-black dark:text-white" : "text-gray-600 dark:text-slate-400 hover:text-black dark:hover:text-white"
    }`;

  return (
    <>
      <div ref={navRef} className="pointer-events-none hidden min-[901px]:flex absolute w-max left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <ul className="flex flex-row items-center space-x-4 lg:space-x-8">
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            if (link.id !== "projects") {
              return (
                <li key={link.id} className="pointer-events-auto">
                  <button type="button" data-nav-section={link.id} onClick={() => handleNavItemClick(link.id)} className={linkClass(isActive)}>
                    <LocalizedText>{(copy) => copy.nav[link.id]}</LocalizedText>
                  </button>
                </li>
              );
            }
            return (
              <li
                key={link.id}
                className="pointer-events-auto relative group after:content-[''] after:absolute after:left-0 after:right-0 after:top-full after:h-6"
                onMouseEnter={projectsMenu.openProjectsMenu} onMouseLeave={projectsMenu.scheduleCloseProjectsMenu}
                onFocus={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) projectsMenu.openProjectsMenu(); }}
                onBlur={projectsMenu.handleProjectsBlur}
              >
                <button
                  type="button" data-nav-section={link.id} ref={projectsMenu.projectsTriggerRef}
                  onClick={() => handleNavItemClick(link.id)} onKeyDown={projectsMenu.handleProjectsKeyDown}
                  aria-haspopup="menu" aria-expanded={projectsMenu.isProjectsMenuOpen} aria-controls="projects-menu"
                  className={`${linkClass(isActive)} inline-flex items-center gap-1`}
                >
                  <LocalizedText>{(copy) => copy.nav[link.id]}</LocalizedText>
                  <ChevronDown aria-hidden="true" className={`w-4 h-4 transition-transform [transition-duration:420ms] [transition-timing-function:cubic-bezier(0.45,0,0.55,1)] motion-reduce:transition-none ${projectsMenu.isProjectsMenuOpen ? "rotate-180" : "rotate-0"}`} />
                </button>
                <div
                  id="projects-menu" role="menu" aria-label={t.nav.projectsMenu} aria-hidden={!projectsMenu.isProjectsMenuOpen}
                  ref={projectsMenu.projectsMenuRef} onKeyDown={projectsMenu.handleProjectsMenuKeyDown}
                  onMouseEnter={projectsMenu.openProjectsMenu} onMouseLeave={projectsMenu.scheduleCloseProjectsMenu}
                  className={`absolute left-1/2 top-full z-50 mt-5 w-max min-w-full -translate-x-1/2 before:-top-6 ${GLASS_MENU} ${
                    projectsMenu.isProjectsMenuOpen
                      ? "opacity-100 pointer-events-auto translate-y-0 scale-100 backdrop-blur-3xl before:backdrop-blur-2xl"
                      : "opacity-0 pointer-events-none translate-y-2 scale-[0.98]"
                  }`}
                >
                  {projectsMenu.projectMenu.map((project) => (
                    <Link
                      key={project.slug} to={localize(buildProjectUrl(project.slug))} role="menuitem" tabIndex={projectsMenu.isProjectsMenuOpen ? 0 : -1}
                      onClick={() => { closeMobileMenu(); projectsMenu.closeProjectsMenuNow(); }}
                      className={`block whitespace-nowrap px-3.5 py-2.5 text-body-sm text-gray-600 dark:text-slate-400 hover:text-black dark:hover:text-white hover:bg-gray-100/70 dark:hover:bg-slate-800/70 transition-colors first:pt-3 last:pb-3 ${NAV_FOCUS} focus-visible:-outline-offset-2`}
                    >
                      {project.title}
                    </Link>
                  ))}
                </div>
              </li>
            );
          })}
          <li className="pointer-events-auto">
            <button type="button" aria-haspopup="dialog" onPointerEnter={onContactIntent} onFocus={onContactIntent} onClick={(e) => onContactClick(e.currentTarget)} className={linkClass(false)}>
              <LocalizedText>{(copy) => copy.nav.contact}</LocalizedText>
            </button>
          </li>
        </ul>
        {indicator && (
          <span aria-hidden="true" data-nav-indicator="" className={`pointer-events-none absolute left-0 bottom-0.5 h-[2px] rounded-full bg-volt-ink dark:bg-volt transition-[transform,width] ${EASE}`} style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }} />
        )}
      </div>
      <div className="relative z-20 hidden min-[901px]:flex items-center gap-3 ml-auto">
        <LanguageSwitch /><ThemeMenu />
      </div>
    </>
  );
};
