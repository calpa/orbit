import { defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

// Orbit 網站：orbit.calpa.me。靜態頁面由平台直接回，只有找不到資產的請求進 Worker。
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
