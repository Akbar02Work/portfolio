import { deviceTabId } from "./deviceTabId";
import { Monitor, Smartphone } from "lucide-react";
import type { ScreenDevice } from "@/data/projectCatalog";
import { slidingIndicatorTransition, useSlidingIndicator } from "@/hooks/useSlidingIndicator";
import { useI18n } from "@/i18n/useI18n";
import { clsx as cn } from "clsx";

const ICONS = { desktop: Monitor, phone: Smartphone } as const;
const LABEL = "flex items-center justify-center gap-2 px-2 sm:px-4";

/** Splits the gallery by device: the same screens on a computer and on a phone. Platforms without screens yet are listed, not clickable. */
export const DeviceTabs = ({ devices, soon, device, onSelect, panelId, className }: {
  devices: ScreenDevice[]; soon: string[]; device: ScreenDevice; onSelect: (device: ScreenDevice) => void; panelId: string; className?: string;
}) => {
  const { t } = useI18n();
  const { rootRef, indicatorRef } = useSlidingIndicator(device);

  return (
    <div ref={rootRef} role="tablist" aria-label={t.project.devices.label} className={cn("relative isolate flex h-10 items-stretch border border-neutral-200 p-[3px] dark:border-neutral-800", className)}>
      <span ref={indicatorRef} aria-hidden="true" className={cn("pointer-events-none absolute left-0 top-0 bg-volt-ink opacity-0 dark:bg-volt", slidingIndicatorTransition)} />
      {devices.map((id, index) => {
        const Icon = ICONS[id], selected = id === device;
        const label = <><Icon className="h-4 w-4 shrink-0 max-[374px]:hidden" strokeWidth={1.75} aria-hidden="true" />{t.project.devices[id]}</>;
        return (
          <button
            key={id} id={deviceTabId(panelId, id)} type="button" role="tab" data-indicator-value={id} aria-selected={selected} aria-controls={panelId} aria-label={t.project.devices[id]} tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(id)}
            onKeyDown={(e) => {
              if (e.altKey || e.ctrlKey || e.metaKey) return;
              const next = e.key === "ArrowRight" ? index + 1 : e.key === "ArrowLeft" ? index - 1 + devices.length : e.key === "Home" ? 0 : e.key === "End" ? devices.length - 1 : null;
              if (next === null) return;
              e.preventDefault();
              const target = devices[next % devices.length]!;
              onSelect(target);
              document.getElementById(deviceTabId(panelId, target))?.focus({ preventScroll: true });
            }}
            className={cn(LABEL, "relative z-10 flex-1 whitespace-nowrap font-mono text-caption text-neutral-500 transition-colors hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-volt-ink dark:focus-visible:outline-volt")}
          >
            {label}
            <span aria-hidden="true" data-indicator-label="" className={cn(LABEL, "pointer-events-none absolute inset-0 text-white dark:text-black", selected ? "[clip-path:inset(0)]" : "[clip-path:inset(0_100%_0_0)]")}>{label}</span>
          </button>
        );
      })}
      {soon.map((platform) => (
        <button key={platform} type="button" role="tab" disabled aria-selected={false} aria-label={`${platform}, ${t.project.platformStatus.soon}`} className={cn(LABEL, "flex-1 cursor-default whitespace-nowrap font-mono text-caption text-neutral-500 dark:text-neutral-400")}>
          {platform}
          <span className="text-[10px] uppercase tracking-[0.12em] text-volt-ink dark:text-volt">{t.project.platformStatus.soon}</span>
        </button>
      ))}
    </div>
  );
};
