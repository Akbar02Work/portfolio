import { useCallback, useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";

/** Remembers each successful copy with latest-wins async ordering and unmount-safe timers. */
export const useCopyFeedback = <Key extends string>(resetMs = 1800) => {
  const [copiedKey, setCopiedKey] = useState<Key | null>(null);
  const [copiedKeys, setCopiedKeys] = useState<ReadonlySet<Key>>(() => new Set());
  const [checkedKeys, setCheckedKeys] = useState<ReadonlySet<Key>>(() => new Set());
  const timeoutRef = useRef<number | null>(null);
  const checkTimeoutsRef = useRef(new Map<Key, number>());
  const opIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const checks = checkTimeoutsRef.current;
    return () => {
      mountedRef.current = false;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      checks.forEach((t) => window.clearTimeout(t));
      checks.clear();
    };
  }, []);

  const copy = useCallback(async (key: Key, text: string) => {
    const opId = ++opIdRef.current;
    let ok = false;
    try { ok = await copyText(text); } catch { ok = false; }
    if (!mountedRef.current) return ok;
    if (!ok) {
      if (opId === opIdRef.current) {
        setCopiedKey(null);
        if (timeoutRef.current !== null) { window.clearTimeout(timeoutRef.current); timeoutRef.current = null; }
      }
      return false;
    }
    setCopiedKeys((prev) => new Set(prev).add(key));
    setCheckedKeys((prev) => new Set(prev).add(key));
    const prevCheck = checkTimeoutsRef.current.get(key);
    if (prevCheck !== undefined) window.clearTimeout(prevCheck);
    checkTimeoutsRef.current.set(key, window.setTimeout(() => {
      setCheckedKeys((prev) => { const next = new Set(prev); next.delete(key); return next; });
      checkTimeoutsRef.current.delete(key);
    }, 1500));
    if (opId === opIdRef.current) {
      setCopiedKey(key);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => { setCopiedKey(null); timeoutRef.current = null; }, resetMs);
    }
    return true;
  }, [resetMs]);

  return { copiedKey, copiedKeys, checkedKeys, copy };
};
