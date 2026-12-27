const copyWithSelection = (text: string): boolean => {
  if (typeof document.execCommand !== "function") return false;
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const selection = document.getSelection();
  const ranges = selection
    ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange())
    : [];
  const input = document.createElement("textarea");
  input.value = text;
  input.readOnly = true;
  input.tabIndex = -1;
  input.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
  (active?.closest('dialog[open], [role="dialog"], [role="alertdialog"]') ?? document.body).append(input);
  try {
    input.focus({ preventScroll: true });
    input.select();
    input.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    active?.focus({ preventScroll: true });
    input.remove();
    if (selection) {
      selection.removeAllRanges();
      for (const r of ranges) { try { selection.addRange(r); } catch { /* Detached range. */ } }
    }
  }
};

/** Async Clipboard on HTTPS, selection-based copying for local HTTP previews. */
export const copyText = async (text: string, canFallback = () => true): Promise<boolean> => {
  try {
    if (typeof navigator.clipboard?.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Fall back to selection copy below. */ }
  // A delayed rejection must not overwrite a newer copy via execCommand.
  return canFallback() && copyWithSelection(text);
};
