import { useEffect, useLayoutEffect, useState, type Dispatch, type SetStateAction } from "react";

let hydrating = false;
export const startHydration = () => { hydrating = true; };
export const finishHydration = () => {
  hydrating = false;
  performance.mark?.("business-ready");
};
export const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function useBrowserState<T>(browserValue: () => T, serverValue: T): [T, Dispatch<SetStateAction<T>>] {
  const [deferred] = useState(() => hydrating || typeof window === "undefined");
  const [state, setState] = useState<T>(() => (deferred ? serverValue : browserValue()));
  useIsomorphicLayoutEffect(() => { if (deferred) setState(browserValue()); }, []);
  return [state, setState];
}

export const useHydrated = () => useBrowserState(() => true, false)[0];
