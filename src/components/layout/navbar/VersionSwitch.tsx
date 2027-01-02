import { useLocation } from "react-router-dom";
import { getCreativeUrl } from "@/constants/siteVersions";
import { rememberLocale, useI18n } from "@/i18n/useI18n";
import { NAV_FOCUS, SWITCH_FRAME } from "./navigation";

/** Same size, place and lettering as in public/creative (css/core.css, `.vs`): between the versions only the plate slides (public/door). */
const SEGMENT = "h-7 w-[66px] min-[901px]:w-[4.75rem] items-center justify-center rounded-md font-semibold";

export const VersionSwitch = () => {
  const { locale, t } = useI18n();
  const { pathname } = useLocation();
  return (
    <div role="group" aria-label={t.version.label} data-version-switch className={`${SWITCH_FRAME} shrink-0 tracking-[0.06em]`}>
      <span aria-current="true" className={`${SEGMENT} relative hidden min-[901px]:flex text-gray-900 dark:text-white`}>
        <span aria-hidden="true" data-door-plate className="absolute inset-0 rounded-md bg-white dark:bg-black shadow-sm shadow-black/5" />
        <span data-door-word="business" className="relative">{t.version.business}</span>
      </span>
      {/* English opens the English address of Creative; the Russian one reads the stored choice. */}
      <a href={getCreativeUrl(pathname, locale)} onClick={() => rememberLocale(locale)} className={`${SEGMENT} flex text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white transition-colors ${NAV_FOCUS}`}>
        <span data-door-word="creative">{t.version.creative}</span>
      </a>
    </div>
  );
};
