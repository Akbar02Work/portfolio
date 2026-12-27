import { LocalizedText } from "@/components/ui/LocalizedText";
import { useContext } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";
import { resolveTheme, useTheme, type ThemeMode } from "@/hooks/useTheme";
import { useI18n } from "@/i18n/useI18n";
import { PageTransitionContext } from "@/hooks/usePageTransition";
import { usePopupMenu } from "@/hooks/usePopupMenu";
import { GLASS_MENU, NAV_FOCUS } from "./navigation";

const OPTIONS = [{ value: "light", Icon: Sun }, { value: "dark", Icon: Moon }, { value: "system", Icon: SunMoon }] as const;

export const ThemeMenu = ({ direction = "down" }: { direction?: "up" | "down" }) => {
  const { theme, mode, setTheme } = useTheme();
  const { t } = useI18n();
  const transition = useContext(PageTransitionContext);
  const { isOpen, opening, open, close, leave, blur, trigger, panel } = usePopupMenu(transition?.isTransitioning);

  const applyTheme = (nextMode: ThemeMode) => {
    if (transition?.isTransitioning) return;
    close();
    trigger.ref.current?.focus({ preventScroll: true });
    const nextTheme = resolveTheme(nextMode);
    if (transition && nextTheme !== theme) transition.runWithTransition(() => setTheme(nextMode), { waitForMedia: true, instantStyles: true });
    else setTheme(nextMode);
  };

  const TriggerIcon = mode === "system" ? SunMoon : theme === "light" ? Sun : Moon;

  return (
    <div
      className="relative" onBlur={blur}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") open("hover"); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse" && opening === "hover") leave(); }}
    >
      <button
        type="button" {...trigger} aria-disabled={transition?.isTransitioning || undefined} aria-label={t.theme.select}
        onClick={() => {
          if (transition?.isTransitioning) return;
          if (opening === "hover") open("focus");
          else if (isOpen) close();
          else open("first");
        }}
        className={`touch-no-ring p-2.5 rounded-full text-gray-500 dark:text-slate-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white transition-[background-color,color,transform] duration-300 hover:scale-105 active:scale-95 ${NAV_FOCUS} focus-visible:outline-offset-2`}
      >
        <TriggerIcon className="w-5 h-5" />
      </button>

      <div
        {...panel}
        className={`absolute right-0 z-50 w-36 ${GLASS_MENU} ${
          direction === "down" ? "top-full mt-5 before:-top-6" : "bottom-full mb-5 before:-bottom-6"
        } ${
          isOpen
            ? "opacity-100 pointer-events-auto translate-y-0 scale-100 backdrop-blur-3xl before:backdrop-blur-2xl"
            : `opacity-0 pointer-events-none scale-[0.98] ${direction === "down" ? "translate-y-2" : "-translate-y-2"}`
        }`}
      >
        {OPTIONS.map(({ value, Icon }) => (
          <button
            key={value} type="button" role="menuitem" tabIndex={isOpen ? 0 : -1} onClick={() => applyTheme(value)}
            className={`block w-full text-left px-4 py-2.5 text-body-sm transition-colors first:pt-3 last:pb-3 ${
              mode === value ? "text-black dark:text-white font-semibold" : "text-gray-600 dark:text-slate-400 hover:text-black dark:hover:text-white hover:bg-gray-100/70 dark:hover:bg-slate-800/70"
            }`}
          >
            <span className="inline-flex items-center gap-2"><Icon className="w-4 h-4" /><LocalizedText>{(copy) => copy.theme[value]}</LocalizedText></span>
          </button>
        ))}
      </div>
    </div>
  );
};
