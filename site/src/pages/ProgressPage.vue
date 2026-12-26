<script setup lang="ts">
import { usePageMotion } from "../lib/motion";

usePageMotion();

const timeline = [
  {
    date: "2026-12-19",
    title: "Day-0 spike and core",
    body: "First x402 v2 payment on Testnet; x402, MPP streaming, Soroban escrow and the orbit CLI shipped.",
  },
  {
    date: "2026-12-20–21",
    title: "Guided setup and channel lifecycle",
    body: "One-command Testnet setup and demo, recipient watcher, buyer close-start and reclaim.",
  },
  {
    date: "2026-12-22",
    title: "Fee-ceiling fallback",
    body: "When the facilitator refused a sponsored fee, Orbit retries once with the buyer paying from the same signed authorization.",
  },
  {
    date: "2026-12-23",
    title: "Close pricing and the recorded run",
    body: "Setup prices a close before any payment. Recorded run: 7 txs, 269,501 stroops, 79 of 79 transfers matched.",
  },
  {
    date: "2026-12-24",
    title: "Operations and judge-facing README",
    body: "Diagnostics, standalone channel watcher, docs follow-ups and hosted Luxor CI.",
  },
  {
    date: "2026-12-26",
    title: "Verifier beyond the RPC window and new site",
    body: "Hashes older than the RPC's retention window are no longer skipped silently: on 2026-12-27 the verifier began asking Horizon about each one, so a hash that was never on chain, or a recorded success that failed, fails the run. Evidence page moved to orbit.calpa.me.",
  },
  {
    date: "2026-12-27",
    title: "Enterprise upgrade",
    body: "On-chain SpendPolicy wired into every payment, OpenZeppelin policy-vault, USDC guided path, MCP server, hash-chained audit export, independent verification and a Noir UltraHonk attestation.",
  },
];

const limits = [
  "Testnet only — no Mainnet keys or deployment.",
  "Guided service output is scripted; pnpm demo is fully simulated.",
  "No specialist marketplace or registry; no hosted watcher or control plane.",
  "No third-party audit of Orbit's own contracts; upstream one-way channel is unaudited.",
  "Older evidence depends on Horizon and stellar.expert after the RPC retention window.",
];

const docs = [
  ["docs/progress.md", "Full build log and corrections", "docs/progress.md"],
  ["docs/security.md", "Trust model, authorities and limits", "docs/security.md"],
  ["docs/verification.md", "How to verify independently", "docs/verification.md"],
  ["docs/mcp.md", "MCP server tools and config", "docs/mcp.md"],
  ["docs/architecture.md", "Components and payment rails", "docs/architecture.md"],
  ["docs/decisions/", "Fourteen ADRs", "docs/decisions"],
  ["docs/judge-pack/judging-notes.md", "Claim → evidence map", "docs/judge-pack/judging-notes.md"],
  ["docs/submission.md", "Submission narrative", "docs/submission.md"],
];
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Build log</span>
    <h1 class="mt-5 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] sm:text-[44px]">
      Build log and limits.
    </h1>
    <p class="mt-5 max-w-[54ch] text-[17px] leading-[1.6] text-muted">
      What shipped, in the open — and what is still missing.
    </p>

    <ol class="mt-12 border-t border-line">
      <li
        v-for="item in timeline"
        :key="item.date"
        class="grid gap-x-8 gap-y-2 border-b border-line py-5 sm:grid-cols-[9rem_1fr]"
      >
        <span class="font-mono text-[12.5px] text-dim tabular-nums">{{ item.date }}</span>
        <div>
          <h2 class="text-[16px] font-semibold">{{ item.title }}</h2>
          <p class="mt-1.5 max-w-[68ch] text-[14px] leading-[1.55] text-muted">{{ item.body }}</p>
        </div>
      </li>
    </ol>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 class="h2">Limits and non-claims</h2>
        <ul class="mt-6 space-y-3 text-[14.5px] leading-[1.55] text-muted">
          <li v-for="item in limits" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-accent-warn"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2 class="h2">Source documents</h2>
        <ul class="mt-6 overflow-hidden rounded-[12px] border border-line bg-surface shadow-sm">
          <li v-for="[label, desc, path] in docs" :key="path" class="border-b border-line last:border-b-0">
            <a
              class="flex flex-col gap-0.5 px-4 py-3 hover:bg-hover"
              :href="`https://github.com/calpa/orbit/blob/main/${path}`"
            >
              <span class="font-mono text-[12.5px] font-medium text-ink">{{ label }}</span>
              <span class="text-[13px] text-muted">{{ desc }}</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
