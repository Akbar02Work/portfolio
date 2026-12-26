export const storage = {
  getString(key: string, fallback = ""): string {
    try {
      return (typeof window !== "undefined" ? window.localStorage.getItem(key) : null) ?? fallback;
    } catch {
      return fallback;
    }
  },
  setString(key: string, value: string): void {
    try {
      if (typeof window === "undefined") return;
      window.localStorage.setItem(key, value);
    } catch { /* Storage may be disabled or full. */ }
  },
};
