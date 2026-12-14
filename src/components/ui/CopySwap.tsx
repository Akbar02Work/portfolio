import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const CopySwap = ({ active, idle, done, className }: { active: boolean; idle: ReactNode; done: ReactNode; className?: string }) => (
  <span className={cn("copy-swap", className)}>
    <span className="copy-swap__face" data-active={!active} aria-hidden={active || undefined}>{idle}</span>
    <span className="copy-swap__face" data-active={active} aria-hidden={!active || undefined}>{done}</span>
  </span>
);
