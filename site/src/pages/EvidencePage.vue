<script setup lang="ts">
import { usePageMotion } from "../lib/motion";
import {
  CONTRACT_DEPLOY_TX,
  CONTRACT_ID,
  EXTRA_PATHS,
  GUIDED_RUN_TXS,
  VERIFY_RESULT,
  explorerContract,
  explorerTx,
  short,
} from "../data/evidence";

usePageMotion();
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Evidence</span>
    <h1 class="mt-5 text-[34px] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[44px]">
      Evidence, not screenshots.
    </h1>
    <p class="mt-5 max-w-[64ch] text-[17px] leading-[1.65] text-muted">
      Every claim below points at a Stellar Testnet transaction or contract you can open on
      stellar.expert, or at a check you can re-run from a clean clone.
    </p>

    <div class="mt-10 grid gap-4 sm:grid-cols-3">
      <div class="card p-5">
        <p class="label">Verified on {{ VERIFY_RESULT.date }}</p>
        <p class="mt-2 text-[28px] font-bold tabular-nums">
          <span data-count="32">{{ VERIFY_RESULT.verified }}</span> /
          {{ VERIFY_RESULT.totalRecorded }}
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">
          recorded transactions inside the public Soroban RPC retention window
        </p>
      </div>
      <div class="card p-5">
        <p class="label">Transfers matched in window</p>
        <p class="mt-2 text-[28px] font-bold tabular-nums">
          <span data-count="30" data-count-suffix=" / 30">{{ VERIFY_RESULT.transfersInWindow }}</span>
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">
          exact transfer events checked ({{ VERIFY_RESULT.totalTransfers }} expected in total)
        </p>
      </div>
      <div class="card p-5">
        <p class="label">Automated tests</p>
        <p class="mt-2 text-[28px] font-bold tabular-nums">
          <span data-count="160">{{ VERIFY_RESULT.tests }}</span>
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">
          Vitest tests in {{ VERIFY_RESULT.testFiles }} files, plus locked Rust contract tests
        </p>
      </div>
    </div>
    <p class="mt-4 max-w-[84ch] text-[13px] leading-relaxed text-dim">
      The remaining {{ VERIFY_RESULT.transfersMatchedOnHorizon + VERIFY_RESULT.tiedToOrbit + VERIFY_RESULT.notTied }}
      recorded transactions are older than the Soroban RPC's ~7-day retention window (120,960 ledgers).
      Horizon confirms each one exists and succeeded: {{ VERIFY_RESULT.transfersMatchedOnHorizon }} are plain
      transfers whose sender, recipient and amount also match the record, {{ VERIFY_RESULT.tiedToOrbit }} are calls
      to Orbit contracts or recorded WASM uploads and deployments, and {{ VERIFY_RESULT.notTied }} could not be tied
      back. Transfers caused inside a contract call are not re-checked outside the window. A hash that was never on
      chain fails <code class="font-mono text-[13px]">pnpm verify</code>. On 2026-12-24 all
      {{ VERIFY_RESULT.totalRecorded }} transactions and
      {{ VERIFY_RESULT.totalTransfers }} of {{ VERIFY_RESULT.totalTransfers }} transfers were still inside the window.
    </p>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Latest guided run</h2>
      <p class="lede">
        The seven transactions of the 2026-12-23 run on Stellar Testnet. Click any row to open the
        exact transaction on stellar.expert.
      </p>
      <ol class="mt-10 border-t border-line">
        <li v-for="tx in GUIDED_RUN_TXS" :key="tx.hash" class="border-b border-line">
          <a
            class="grid grid-cols-[2rem_1fr_auto] items-center gap-x-4 gap-y-1 py-4 hover:bg-surface"
            :href="explorerTx(tx.hash)"
          >
            <span class="font-mono text-[12px] text-dim">{{ tx.n }}</span>
            <span>
              <span class="block text-[15px] font-medium text-ink">{{ tx.title }}</span>
              <span class="block text-[14px] text-muted">{{ tx.desc }}</span>
            </span>
            <span class="hidden font-mono text-[12px] text-dim sm:block">
              {{ short(tx.hash) }} ↗
            </span>
          </a>
        </li>
      </ol>

      <div
        class="mt-6 flex flex-col gap-3 rounded-[10px] border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p class="label">Escrow contract</p>
          <p class="mt-1 font-mono text-[13px] break-all text-ink">{{ CONTRACT_ID }}</p>
          <p class="mt-1 text-[12px] text-dim">
            Deployed in
            <a
              class="font-mono text-muted underline decoration-line underline-offset-4 hover:text-ink"
              :href="explorerTx(CONTRACT_DEPLOY_TX)"
            >{{ short(CONTRACT_DEPLOY_TX) }}</a>
          </p>
        </div>
        <a
          class="shrink-0 text-[14px] font-medium text-brand hover:text-brand-deep"
          :href="explorerContract(CONTRACT_ID)"
        >Inspect on stellar.expert ↗</a>
      </div>

      <p class="mt-4 text-[14px] text-muted">
        Total charged: 269,501 stroops — buyer 217,443 · provider 31,068 · facilitator 20,990.
      </p>

      <details class="group mt-8">
        <summary
          class="cursor-pointer text-[14px] font-medium text-muted marker:text-dim hover:text-ink"
        >More verified Testnet paths</summary>
        <ul class="mt-3 space-y-2 border-t border-line pt-4 text-[14px]">
          <li
            v-for="item in EXTRA_PATHS"
            :key="item.hash"
            class="flex flex-wrap justify-between gap-x-6 gap-y-1"
          >
            <span class="text-muted">{{ item.label }}</span>
            <a
              class="font-mono text-[12px] text-dim hover:text-ink"
              :href="explorerTx(item.hash)"
            >{{ short(item.hash) }} ↗</a>
          </li>
        </ul>
      </details>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">How to check it yourself</h2>
      <div class="mt-10 grid gap-4 md:grid-cols-3">
        <article class="card p-6">
          <span class="font-mono text-[12px] text-dim">01</span>
          <h3 class="mt-2 text-[16px] font-semibold">Open a transaction</h3>
          <p class="mt-2 text-[15px] leading-[1.6] text-muted">
            Each row above links to stellar.expert. Compare the transfer events with the description
            and the expected list in
            <code class="font-mono text-[13px]">scripts/transfers.ts</code>.
          </p>
        </article>
        <article class="card p-6">
          <span class="font-mono text-[12px] text-dim">02</span>
          <h3 class="mt-2 text-[16px] font-semibold">Re-run the verifier</h3>
          <p class="mt-2 text-[15px] leading-[1.6] text-muted">
            From a clean clone, <code class="font-mono text-[13px]">pnpm verify</code> compares every
            hash inside the RPC retention window with its recorded transfers. Outside it, Horizon must
            confirm each hash exists and succeeded; one that was never on chain fails the run.
          </p>
        </article>
        <article class="card p-6">
          <span class="font-mono text-[12px] text-dim">03</span>
          <h3 class="mt-2 text-[16px] font-semibold">Read the build log</h3>
          <p class="mt-2 text-[15px] leading-[1.6] text-muted">
            <a
              class="font-medium text-brand hover:text-brand-deep"
              href="https://github.com/calpa/orbit/blob/main/docs/progress.md"
            >docs/progress.md</a>
            records every run, fee and correction, including the rounds that failed first.
          </p>
        </article>
      </div>
    </div>
  </section>
</template>
