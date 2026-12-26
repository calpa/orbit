<script setup lang="ts">
import { usePageMotion } from "../lib/motion";

usePageMotion();

const timeline = [
  {
    date: "2026-12-19",
    title: "Day-0 spike and core",
    body: "A one-payment x402 v2 spike on Stellar Testnet proved the flow. Orbit core landed with x402 payments, MPP streaming, a Soroban task-escrow contract and the orbit CLI; the repository went public.",
  },
  {
    date: "2026-12-20–21",
    title: "Guided setup and channel lifecycle",
    body: "Guided Testnet setup and demo evidence, recipient-side channel monitoring, buyer close-start and reclaim, and the first submission package.",
  },
  {
    date: "2026-12-22",
    title: "Fee-ceiling fallback",
    body: "When the public facilitator refused sponsored fees above its unpublished ceiling, Orbit learned to retry once with the buyer paying the fee from the same signed authorization.",
  },
  {
    date: "2026-12-23",
    title: "Close pricing and the recorded run",
    body: "The close-fee ceiling became a setting and setup prices a close before any payment. The recorded guided run from a clean checkout of main 09c551a7: setup 20.97 s, demo 52.79 s, seven transactions charged 269,501 stroops, 79 of 79 transfers matched.",
  },
  {
    date: "2026-12-24",
    title: "Operations and the judge-facing README",
    body: "Operations diagnostics and a standalone channel watcher (PR #1), docs follow-ups, the judge-facing README swap, and Luxor CI on the pull request.",
  },
  {
    date: "2026-12-27",
    title: "Verifier checks Horizon outside the window, fresh Testnet run, rebuilt site",
    body: "The public Soroban RPC keeps ~7 days of history, so pnpm verify now asks Horizon about every hash it no longer has: one that was never on chain, or a recorded success that failed, fails the run (32 verified in full, 13 transfers matched on Horizon, 40 tied to Orbit, 2 not tied, 30 of 30 in-window transfers). The evidence page moved to orbit.calpa.me, and the guided Testnet path was run again end to end (exit 0).",
  },
];

const limits = [
  "Testnet only: no Mainnet keys or deployment.",
  "The guided service output is scripted; pnpm demo is fully simulated. A real model was tested only with local MLX Qwen/Qwen3-0.6B.",
  "No specialist marketplace or registry; the specialist output is scripted. spend-policy is a tested local contract, not deployed or wired into payments.",
  "The channel watcher runs inside orbit serve or as standalone orbit watch; there is no hosted watcher, and buyer reclaim is manual.",
  "No hosted control plane, production custody model, distributed identity separation, encrypted prompts, service-quality proof or security audit. The upstream one-way channel contract is unaudited.",
  "Transfers of hashes older than about seven days are not re-checked; the hashes themselves are confirmed on Horizon and stay visible on stellar.expert.",
  "CI runs on Luxor (.luxor/workflows/ci.yml); hosted Luxor CI and GitGuardian passed on PR #1 head.",
];

const docs = [
  ["docs/progress.md", "Full build log with every transaction hash and correction", "docs/progress.md"],
  ["docs/architecture.md", "Components, flows and the three payment rails", "docs/architecture.md"],
  ["docs/decisions/", "Ten ADRs for rails, ledger, recovery and close fees", "docs/decisions"],
  ["docs/judge-pack/judging-notes.md", "Claim → evidence map for the four judging questions", "docs/judge-pack/judging-notes.md"],
  ["docs/submission.md", "Submission narrative and verified evidence table", "docs/submission.md"],
  ["docs/submission-plan.md", "Scoring plan and owner decisions", "docs/submission-plan.md"],
  ["docs/demo-script.md", "Three-minute demo shot list", "docs/demo-script.md"],
];
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Build log</span>
    <h1 class="mt-5 text-[34px] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[44px]">
      Build log and limits.
    </h1>
    <p class="mt-5 max-w-[64ch] text-[17px] leading-[1.65] text-muted">
      What was built, in the open, from the day-0 x402 spike to the judge-facing README — and what
      is still missing.
    </p>

    <ol class="mt-12 border-t border-line">
      <li
        v-for="item in timeline"
        :key="item.date"
        class="grid gap-x-8 gap-y-2 border-b border-line py-6 sm:grid-cols-[11rem_1fr]"
      >
        <span class="font-mono text-[13px] text-dim tabular-nums">{{ item.date }}</span>
        <div>
          <h2 class="text-[17px] font-semibold">{{ item.title }}</h2>
          <p class="mt-2 max-w-[70ch] text-[15px] leading-[1.65] text-muted">{{ item.body }}</p>
        </div>
      </li>
    </ol>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 class="h2">Limits and next steps</h2>
        <ul class="mt-6 space-y-3 text-[15px] leading-[1.6] text-muted">
          <li v-for="item in limits" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-dim"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2 class="h2">Read the source documents</h2>
        <ul class="mt-6 divide-y divide-line border-y border-line">
          <li v-for="[label, desc, path] in docs" :key="path">
            <a
              class="flex flex-col gap-0.5 py-3.5 hover:text-brand"
              :href="`https://github.com/calpa/orbit/blob/main/${path}`"
            >
              <span class="font-mono text-[13px] text-ink">{{ label }}</span>
              <span class="text-[13px] text-muted">{{ desc }}</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
