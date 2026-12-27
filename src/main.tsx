import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initMonitoring } from "@/lib/monitoring";

initMonitoring();

const container = document.getElementById("root")!;
async function mount() {
  // Direct project visits preload this chunk. Hydrate the same tree as the server,
  // without first replacing the case with a Suspense spinner.
  const detail = container.querySelector("[data-project-detail]") ? (await import("./pages/ProjectDetail")).default : undefined;
  const app = <StrictMode><App detail={detail} /></StrictMode>;
  if (container.firstElementChild) {
    hydrateRoot(container, app);
  } else {
    flushSync(() => createRoot(container).render(app));
  }
}

void mount();
