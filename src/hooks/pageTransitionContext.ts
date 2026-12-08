import { createContext } from "react";
import type { NavigateOptions, To } from "react-router-dom";

export type PageTransitionContextValue = {
  isTransitioning: boolean;
  navigateWithTransition: (to: To, options?: NavigateOptions) => void;
  runWithTransition: (
    update: () => void,
    options?: {
      waitForMedia?: boolean;
      /** Apply style changes instantly under the curtain (e.g. a theme flip). */
      instantStyles?: boolean;
    }
  ) => void;
};

export const PageTransitionContext =
  createContext<PageTransitionContextValue | null>(null);
