import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initMonitoring } from "@/lib/monitoring";
import { startHydration } from "@/lib/hydration";

initMonitoring();

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// Prerendered routes ship their markup; the others start empty.
if (container.firstElementChild) {
  startHydration();
  hydrateRoot(container, app);
} else {
  // At once, so the page is there when the transition from Creative looks for its door.
  flushSync(() => createRoot(container).render(app));
}
