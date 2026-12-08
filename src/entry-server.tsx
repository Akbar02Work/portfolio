import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { AppTree } from "./App";

/** Build-time markup for a prerendered route (see scripts/prerender.ts). */
export const render = (url: string): string => {
  const Router = ({ children }: { children: ReactNode }) => (
    <StaticRouter basename={import.meta.env.BASE_URL} location={url}>
      {children}
    </StaticRouter>
  );
  return renderToString(
    <StrictMode>
      <AppTree router={Router} />
    </StrictMode>
  );
};
