import { useCallback, useEffect, useRef, useState } from "react";
import { copyText } from "@/lib/clipboard";

/** Remembers each successful copy with latest-wins async ordering and unmount-safe timers. */
export const useCopyFeedback = <Key extends string>(resetMs = 1800) => {
  const [copiedKey, setCopiedKey] = useState<Key | null>(null);
  const [failedKey, setFailedKey] = useState<Key | null>(null);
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

  const dismiss = useCallback(() => {
    ++opIdRef.current;
    setCopiedKey(null);
    setFailedKey(null);
    if (timeoutRef.current !== null) { window.clearTimeout(timeoutRef.current); timeoutRef.current = null; }
  }, []);

  const copy = useCallback(async (key: Key, text: string) => {
    dismiss();
    const opId = opIdRef.current;
    const current = () => mountedRef.current && opId === opIdRef.current;
    let ok = false;
    try { ok = await copyText(text, current); } catch { ok = false; }
    if (!mountedRef.current) return ok;
    if (!ok) {
      if (current()) setFailedKey(key);
      return false;
    }
    setCopiedKeys((prev) => new Set(prev).add(key));
    if (!current()) return true;
    setCheckedKeys((prev) => new Set(prev).add(key));
    const prevCheck = checkTimeoutsRef.current.get(key);
    if (prevCheck !== undefined) window.clearTimeout(prevCheck);
    checkTimeoutsRef.current.set(key, window.setTimeout(() => {
      setCheckedKeys((prev) => { const next = new Set(prev); next.delete(key); return next; });
      checkTimeoutsRef.current.delete(key);
    }, 1500));
    setCopiedKey(key);
    timeoutRef.current = window.setTimeout(() => { setCopiedKey(null); timeoutRef.current = null; }, resetMs);
    return true;
  }, [dismiss, resetMs]);

  return { copiedKey, failedKey, copiedKeys, checkedKeys, copy, dismiss };
};
