import { useLocation, useNavigationType } from "react-router-dom";
import { useIsomorphicLayoutEffect } from "@/lib/hydration";

declare global {
  interface Window {
    /** public/door/place.js, shared with Creative. */
    portfolioPlace?: { readonly restoring: boolean; back: (sectionId: string) => boolean };
  }
}

const places = new Map<string, number>();

/** Back and Forward open a page where it was left. With `page` given, a new visit to another page starts at its top. */
export const useScrollMemory = (page?: string) => {
  const { key } = useLocation();
  const type = useNavigationType();

  useIsomorphicLayoutEffect(() => {
    const kept = places.get(key);
    if (type === "POP") {
      if (kept !== undefined) window.scrollTo({ top: kept, behavior: "instant" });
    } else if (page !== undefined && kept === undefined) window.scrollTo(0, 0);
    // A change of language keeps the page and the place.
  }, [page]);

  useIsomorphicLayoutEffect(() => {
    // During a POP the browser may restore the incoming scroll position before
    // React unmounts the outgoing route. Never write it into the outgoing entry.
    const note = () => {
      if ((window.history.state?.key ?? "default") === key) places.set(key, window.scrollY);
    };
    window.addEventListener("scroll", note, { passive: true });
    return () => window.removeEventListener("scroll", note);
  }, [key]);
};
