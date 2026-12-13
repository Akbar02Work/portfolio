import { Languages, Mic } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type ProjectStyle = {
  gradient: string;
  icon: LucideIcon;
};

/* Project identity stays inside media; portfolio chrome uses one shared accent. */
export const fallbackProjectStyle: ProjectStyle = {
  gradient: "bg-gradient-to-br from-neutral-200 to-neutral-300 dark:from-neutral-800 dark:to-neutral-900",
  icon: Mic,
};

export const projectStylesBySlug: Record<string, ProjectStyle> = {
  voicenotes: fallbackProjectStyle,
  lumingo: {
    gradient: "bg-gradient-to-br from-orange-100 to-rose-100 dark:from-orange-950 dark:to-neutral-900",
    icon: Languages,
  },
};
