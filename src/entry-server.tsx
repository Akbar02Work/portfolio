import { StrictMode, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";

const { default: ProjectDetail } = await import("./pages/ProjectDetail");

/** Build-time markup for a prerendered route (see scripts/prerender.ts). */
export const render = (url: string): string => {
  const Router = ({ children }: { children: ReactNode }) => (
    <StaticRouter basename={import.meta.env.BASE_URL} location={url}>
      {children}
    </StaticRouter>
  );
  return renderToString(
    <StrictMode>
      <App router={Router} detail={ProjectDetail} />
    </StrictMode>
  );
};
