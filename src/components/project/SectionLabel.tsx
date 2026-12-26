import type { ReactNode } from "react";

export const SectionLabel = ({ children, className = "mb-6" }: { children: ReactNode; className?: string }) => (
  <div className={`flex items-center gap-4 ${className}`}>
    <span className="inline-block h-px w-8 shrink-0 bg-volt-ink dark:bg-volt" aria-hidden="true" />
    <h2 className="text-heading-2 text-gray-900 dark:text-white">{children}</h2>
  </div>
);
