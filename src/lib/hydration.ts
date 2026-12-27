import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

export const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// React uses the server snapshot while hydrating each subtree, including lazy ones.
const subscribe = () => () => {};
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

export function useBrowserState<T>(browserValue: () => T, serverValue: T): [T, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => typeof window === "undefined" ? serverValue : browserValue());
  return [useHydrated() ? state : serverValue, setState];
}
