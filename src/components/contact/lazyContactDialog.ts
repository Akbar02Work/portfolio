import { lazy } from "react";

export const loadContactDialog = () => import("@/components/contact/ContactDialog").then((m) => ({ default: m.ContactDialog }));
export const LazyContactDialog = lazy(loadContactDialog);
