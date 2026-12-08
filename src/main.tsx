import { StrictMode } from "react";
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
  createRoot(container).render(app);
}
