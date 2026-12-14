export const storage = {
  getString(key: string, fallback = ""): string {
    try {
      return (typeof window !== "undefined" ? window.localStorage.getItem(key) : null) ?? fallback;
    } catch {
      return fallback;
    }
  },
  setString(key: string, value: string): boolean {
    try {
      if (typeof window === "undefined") return false;
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },
};
