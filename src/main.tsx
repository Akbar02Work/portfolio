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
  const project = container.querySelector("[data-project-detail]");
  const detail = project ? await import("./pages/ProjectDetail").catch(() => null) : null;
  const app = <StrictMode><App detail={detail?.default} /></StrictMode>;
  // If the module failed, let the client route handle the error and offer a reload.
  if (container.firstElementChild && (!project || detail)) {
    hydrateRoot(container, app);
  } else {
    flushSync(() => createRoot(container).render(app));
  }
}

void mount();
