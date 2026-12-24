import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { DesktopNav } from "@/components/layout/navbar/DesktopNav";
import { VersionSwitch } from "@/components/layout/navbar/VersionSwitch";
import { getDetailActiveSection, LogoMark, navSectionIds, type NavLinkId } from "@/components/layout/navbar/navigation";
import { ROUTES } from "@/constants/routes";
import { projectsSummaryByLocale } from "@/data/projectsSummary";
import { useI18n } from "@/i18n/useI18n";
import { stripLocale } from "@/i18n/locales";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useEasterLogo } from "@/hooks/useEasterLogo";
import { useProjectsMenu } from "@/hooks/useProjectsMenu";

const loadContactDialog = () => import("@/components/contact/ContactDialog").then((m) => ({ default: m.ContactDialog }));
const loadHiddenVersions = () => import("@/components/layout/navbar/HiddenVersionsDialog").then((m) => ({ default: m.HiddenVersionsDialog }));
const loadMobileMenu = () => import("@/components/layout/navbar/MobileMenu").then((m) => ({ default: m.MobileMenu }));
const LazyContactDialog = lazy(loadContactDialog);
const LazyHiddenVersionsDialog = lazy(loadHiddenVersions);
const LazyMobileMenu = lazy(loadMobileMenu);

export const Navbar = ({ variant = "home" }: { variant?: "home" | "detail" }) => {
  const isHome = variant === "home";
  const location = useLocation(), navigate = useNavigate();
  const { locale, localize, t } = useI18n();
  const homePath = localize(ROUTES.HOME);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileMounted, setMobileMounted] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMounted, setContactMounted] = useState(false);
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const handoffRef = useRef(false);
  const contactReturnFocusRef = useRef<HTMLElement | null>(null);
  const logoRef = useRef<HTMLAnchorElement | null>(null);

  const { activeSection, setActiveSection, scrollToSection } = useActiveSection<NavLinkId>({
    isHome, pathname: location.pathname, sectionIds: navSectionIds,
    detailSection: getDetailActiveSection(location.pathname), homeSection: "home", offsetPx: 120,
  });
  const projectsMenu = useProjectsMenu({ projects: projectsSummaryByLocale[locale] });

  useEffect(() => {
    setMobileOpen(false); setContactOpen(false); setHiddenOpen(false);
    projectsMenu.closeProjectsMenuNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 901px)");
    const onChange = () => { if (mq.matches) setMobileOpen(false); };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [mobileOpen]);

  const { handleLogoClick } = useEasterLogo({
    pathname: location.pathname, homePath,
    onUnlock: () => {
      if (mobileOpen) handoffRef.current = true;
      setMobileOpen(false); projectsMenu.closeProjectsMenuNow(); setHiddenOpen(true);
    },
  });

  const handleNavItemClick = (sectionId: NavLinkId) => {
    const wasMobile = mobileOpen;
    setMobileOpen(false); projectsMenu.closeProjectsMenuNow();
    if (stripLocale(location.pathname) === ROUTES.HOME) {
      if (wasMobile) requestAnimationFrame(() => scrollToSection(sectionId));
      else scrollToSection(sectionId);
    } else {
      setActiveSection(sectionId);
      navigate(homePath, { state: { scrollTo: sectionId } });
    }
  };

  const openContact = (returnFocusTo: HTMLElement | null) => {
    contactReturnFocusRef.current = returnFocusTo;
    if (mobileOpen) handoffRef.current = true;
    setMobileOpen(false); projectsMenu.closeProjectsMenuNow();
    setContactMounted(true); setContactOpen(true);
  };

  const onMobileCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    if (handoffRef.current) { handoffRef.current = false; return; }
    const trigger = document.querySelector<HTMLElement>("[data-mobile-menu-trigger]");
    if (trigger && trigger.offsetParent !== null) trigger.focus({ preventScroll: true });
  };

  return (
    <nav className={`${isHome ? "fixed" : "sticky"} site-navbar w-full z-50 top-0 start-0 bg-background min-[901px]:bg-background/80 min-[901px]:backdrop-blur-md border-b border-gray-200 dark:border-gray-800`}>
      <div className="max-w-[86rem] mx-auto px-6 sm:px-8 lg:px-12">
        <div className="site-navbar-row relative flex items-center justify-between">
          <Link ref={logoRef} to={homePath} state={{ scrollTo: "home" }} onClick={handleLogoClick} onPointerEnter={() => void loadHiddenVersions()} className="relative z-10 flex items-center space-x-3">
            <LogoMark />
          </Link>
          <DesktopNav activeSection={activeSection} handleNavItemClick={handleNavItemClick} closeMobileMenu={() => setMobileOpen(false)} projectsMenu={projectsMenu} onContactClick={openContact} onContactIntent={() => void loadContactDialog()} />
          <div className="flex items-center gap-2 min-[901px]:hidden">
            <VersionSwitch />
            <button
              type="button" data-mobile-menu-trigger aria-label={t.nav.openMenu} aria-haspopup="dialog" aria-expanded={mobileOpen}
              onPointerEnter={() => void loadMobileMenu()} onFocus={() => void loadMobileMenu()}
              onClick={() => { setMobileMounted(true); setMobileOpen(true); }}
              className="text-gray-500 dark:text-slate-400 p-2 w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {mobileMounted && (
        <Suspense fallback={null}>
          <LazyMobileMenu activeSection={activeSection} handleLogoClick={handleLogoClick} handleNavItemClick={handleNavItemClick} mobileMenuOpen={mobileOpen} setMobileMenuOpen={setMobileOpen} projectMenu={projectsMenu.projectMenu} onContactClick={openContact} onCloseAutoFocus={onMobileCloseAutoFocus} />
        </Suspense>
      )}
      {contactMounted && <Suspense fallback={null}><LazyContactDialog open={contactOpen} onOpenChange={setContactOpen} returnFocusRef={contactReturnFocusRef} /></Suspense>}
      {hiddenOpen && <Suspense fallback={null}><LazyHiddenVersionsDialog open={hiddenOpen} onOpenChange={setHiddenOpen} returnFocusRef={logoRef} /></Suspense>}
    </nav>
  );
};
