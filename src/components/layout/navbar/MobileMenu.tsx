import { LocalizedText } from "@/components/ui/LocalizedText";
import { useEffect, useState, type MouseEventHandler, type RefObject } from "react";
import { ChevronRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/ui/Modal";
import { ROUTES, buildProjectUrl } from "@/constants/routes";
import type { ProjectSummary } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeMenu } from "./ThemeMenu";
import { VersionSwitch } from "./VersionSwitch";
import { LogoMark, navLinks, type NavLinkId } from "./navigation";

type Props = {
  activeSection: NavLinkId | "";
  handleLogoClick: MouseEventHandler<HTMLAnchorElement>;
  handleNavItemClick: (sectionId: NavLinkId) => void;
  close: () => void;
  trigger: RefObject<HTMLButtonElement>;
  projectMenu: ProjectSummary[];
  onContactClick: (returnFocusTo: HTMLElement | null) => void;
};

export const MobileMenu = ({ activeSection, handleLogoClick, handleNavItemClick, close, trigger, projectMenu, onContactClick }: Props) => {
  const { localize, t } = useI18n();
  const [projectsOpen, setProjectsOpen] = useState(false);

  useIsomorphicLayoutEffect(() => {
    document.documentElement.setAttribute("data-mobile-menu-open", "");
    return () => document.documentElement.removeAttribute("data-mobile-menu-open");
  }, []);

  // Back from Creative restores the page as it was left, with the menu open over it.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) close(); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [close]);

  return (
    <Modal open onDismiss={close} label={t.nav.menuTitle} descriptionId="mobile-menu-description"
      returnFocusRef={trigger} className="mobile-menu-panel flex flex-col bg-background">
      <p className="sr-only" id="mobile-menu-description"><LocalizedText>{(c) => c.nav.menuDescription}</LocalizedText></p>
      <div className="mobile-menu-header flex shrink-0 items-center justify-between px-6 sm:px-8">
        <Link to={localize(ROUTES.HOME)} state={{ scrollTo: "home" }} onClick={(e) => { handleLogoClick(e); if (!e.defaultPrevented) close(); }} className="flex items-center">
          <LogoMark />
        </Link>
        <div className="flex items-center gap-2">
          <VersionSwitch />
          <button type="button" onClick={close} className="text-gray-500 dark:text-slate-400 p-2 w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" /><span className="sr-only"><LocalizedText>{(c) => c.nav.closeMenu}</LocalizedText></span>
          </button>
        </div>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mobile-menu-links flex min-h-full flex-col justify-center px-16 py-4 gap-[clamp(0.25rem,1.5vh,1rem)]">
          {navLinks.map((id, index) => {
            const isActive = activeSection === id, isProjects = id === "projects";
            return (
              <div key={id} className="mobile-menu-item" style={{ animationDelay: `${index * 60}ms` }}>
                <button
                  type="button" aria-expanded={isProjects ? projectsOpen : undefined} aria-controls={isProjects ? "mobile-project-links" : undefined}
                  onClick={() => (isProjects ? setProjectsOpen((p) => !p) : handleNavItemClick(id))}
                  className={`relative flex items-center gap-[clamp(0.5rem,2vw,1rem)] py-[clamp(0.25rem,1vh,0.75rem)] transition-colors text-left text-[clamp(1.75rem,5vh,3rem)] ${
                    isActive ? "font-bold text-gray-900 dark:text-white" : "font-light text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300"
                  }`}
                >
                  {isActive && <span className="absolute -left-[clamp(1rem,4vw,2rem)] w-[clamp(0.4rem,1.2vh,0.75rem)] h-[clamp(0.4rem,1.2vh,0.75rem)] rounded-full bg-volt-ink dark:bg-volt animate-in zoom-in duration-300" />}
                  <span><LocalizedText>{(c) => c.nav[id]}</LocalizedText></span>
                  {isProjects && <ChevronRight className={`w-[clamp(1.25rem,4vh,2rem)] h-[clamp(1.25rem,4vh,2rem)] ml-[clamp(0.25rem,1vw,1rem)] transition-transform duration-300 ${projectsOpen ? "rotate-90" : ""} ${isActive ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-slate-500"}`} />}
                </button>

                {isProjects && (
                  <div id="mobile-project-links" aria-hidden={!projectsOpen} className="grid transition-[grid-template-rows,opacity] duration-300 ease-in-out" style={{ gridTemplateRows: projectsOpen ? "1fr" : "0fr", opacity: projectsOpen ? 1 : 0 }}>
                    <div className="min-h-0 overflow-hidden">
                      <div className="pl-[clamp(1.5rem,6vw,3rem)] pt-[clamp(0.1rem,0.5vh,0.5rem)] pb-[clamp(0.25rem,1vh,1rem)] flex flex-col gap-[clamp(0.2rem,0.5vh,0.5rem)]">
                        {projectMenu.map((project) => (
                          <Link key={project.slug} to={localize(buildProjectUrl(project.slug))} tabIndex={projectsOpen ? 0 : -1} onClick={close} className="text-[clamp(1rem,3vh,1.5rem)] text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white transition-colors py-[clamp(0.25rem,1vh,0.75rem)]">
                            {project.title}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <div className="mobile-menu-item" style={{ animationDelay: `${navLinks.length * 60}ms` }}>
            <button type="button" aria-haspopup="dialog" onClick={() => onContactClick(trigger.current)} className="relative flex items-center py-[clamp(0.25rem,1vh,0.75rem)] text-left text-[clamp(1.75rem,5vh,3rem)] font-light text-gray-400 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300 transition-colors">
              <LocalizedText>{(c) => c.nav.contact}</LocalizedText>
            </button>
          </div>
        </div>
      </nav>

      <div className="mobile-menu-controls shrink-0 px-12 pt-6 pb-8">
        <div className="flex items-center justify-between gap-3">
          <LanguageSwitch onSwitch={close} />
          <ThemeMenu direction="up" />
        </div>
      </div>
    </Modal>
  );
};
