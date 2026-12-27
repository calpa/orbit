import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig, type Plugin } from "vite";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const ROUTES = ["architecture", "run", "evidence", "progress", "trust"];

// After the client build writes index.html, copy the SPA shell into one
// directory per client-side route so deep links are real static assets for
// browsers, curl and link unfurlers alike.
function routeShells(): Plugin {
  return {
    name: "orbit-route-shells",
    apply: "build",
    closeBundle() {
      const assets = resolve(ROOT, ".cloudflare/output/v1/workers/default/assets");
      const index = resolve(assets, "index.html");
      if (!existsSync(index)) return;
      for (const route of ROUTES) {
        mkdirSync(resolve(assets, route), { recursive: true });
        copyFileSync(index, resolve(assets, route, "index.html"));
      }
    },
  };
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), cloudflare(), routeShells()],
});
