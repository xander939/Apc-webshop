import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

function syncCatalogData() {
  const copy = () => {
    mkdirSync(resolve("public/data"), { recursive: true });
    for (const name of ["catalog.json", "site.json"]) {
      copyFileSync(resolve("data", name), resolve("public/data", name));
    }
  };

  return {
    name: "sync-catalog-data",
    buildStart: copy,
    configureServer() {
      copy();
    },
  };
}

export default defineConfig({
  plugins: [react(), syncCatalogData()],
  server: {
    host: "127.0.0.1",
    port: 4173,
  },
});
