import { useEffect, useLayoutEffect, useState, type Dispatch, type SetStateAction } from "react";

/**
 * Prerendered pages are hydrated. Their first client render must produce the
 * same markup as the build-time render, which cannot read storage or media
 * queries. Browser-dependent state starts from the server value and corrects
 * itself in a layout effect, before the hydrated page is painted again.
 */
let hydrating = false;

export const startHydration = () => {
  hydrating = true;
};

export const finishHydration = () => {
  hydrating = false;
};

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useBrowserState<T>(
  browserValue: () => T,
  serverValue: T
): [T, Dispatch<SetStateAction<T>>] {
  const [deferred] = useState(() => hydrating || typeof window === "undefined");
  const [state, setState] = useState<T>(() => (deferred ? serverValue : browserValue()));

  useIsomorphicLayoutEffect(() => {
    // Runs once: later changes are the caller's own updates.
    if (deferred) setState(browserValue());
  }, []);

  return [state, setState];
}

/** False while the prerendered markup is being hydrated, true afterwards. */
export const useHydrated = () => useBrowserState(() => true, false)[0];
