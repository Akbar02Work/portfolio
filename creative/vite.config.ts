import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import { publicCards } from "./src/siteData.ts";
import { publicProjectsCatalog } from "../src/data/projectCatalog.ts";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const base = env.VITE_BASE_URL ? env.VITE_BASE_URL.replace(/\/?$/, "/") : "/";

  return {
    base,
    define: {
      __PUBLIC_PROJECTS__: JSON.stringify(publicCards(publicProjectsCatalog.map(({ slug }) => slug))),
    },
    plugins: [react(), basicSsl()],
    server: {
      host: env.VITE_DEV_HOST || "127.0.0.1",
      port: 5174,
      strictPort: true,
    },
  };
});
