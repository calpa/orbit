import { defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

// Orbit 網站：orbit.calpa.me。靜態資產由平台直接回；build 會把 SPA 殼複製到
// architecture/、run/、evidence/、progress/，所以深層連結對瀏覽器、curl 與
// 連結預覽都是真的 200 HTML，不需要 Worker 做 fallback。
export default defineConfig({
  accountId: "75c5e8e4977bce38b2f03154210bd1aa",
  worker: {
    name: "orbit-site",
    entrypoint,
    compatibilityDate: "2026-11-21",
    workersDev: false,
    domains: ["orbit.calpa.me"],
    assets: { notFoundHandling: "single-page-application" },
  },
});
