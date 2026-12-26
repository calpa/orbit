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
    <h1 class="mt-5 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] sm:text-[44px]">
      Evidence, not screenshots.
    </h1>
    <p class="mt-5 max-w-[54ch] text-[17px] leading-[1.6] text-muted">
      Every claim points at a Testnet transaction, a contract, or a check you can re-run.
    </p>

    <div class="mt-10 grid gap-4 sm:grid-cols-3">
      <div class="card p-6">
        <p class="label">Verified · {{ VERIFY_RESULT.date }}</p>
        <p class="mt-2 text-[30px] font-bold tracking-[-0.02em] tabular-nums">
          <span data-count="32">{{ VERIFY_RESULT.verified }}</span>
          <span class="text-[18px] font-semibold text-dim">/ {{ VERIFY_RESULT.totalRecorded }}</span>
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">recorded txs inside RPC retention</p>
      </div>
      <div class="card p-6">
        <p class="label">Transfers matched</p>
        <p class="mt-2 text-[30px] font-bold tracking-[-0.02em] tabular-nums">
          <span data-count="30" data-count-suffix=" / 30">{{ VERIFY_RESULT.transfersInWindow }}</span>
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">
          exact transfer events in window ({{ VERIFY_RESULT.totalTransfers }} total)
        </p>
      </div>
      <div class="card p-6">
        <p class="label">Automated tests</p>
        <p class="mt-2 text-[30px] font-bold tracking-[-0.02em] tabular-nums">
          <span data-count="145">{{ VERIFY_RESULT.tests }}</span>
        </p>
        <p class="mt-1 text-[13px] leading-[1.5] text-muted">Vitest + locked Rust contract tests</p>
      </div>
    </div>
    <p class="mt-4 max-w-[80ch] text-[13px] leading-relaxed text-dim">
      {{ VERIFY_RESULT.outside }} older txs are outside the Soroban RPC's ~7-day window (120,960
      ledgers); they stay on Horizon and stellar.expert.
    </p>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Latest guided run</h2>
      <p class="lede">The seven transactions of the 2026-12-23 Testnet run. Click any row to open it.</p>
      <ol class="mt-10 overflow-hidden rounded-[12px] border border-line bg-surface shadow-sm">
        <li v-for="tx in GUIDED_RUN_TXS" :key="tx.hash" class="border-b border-line last:border-b-0">
          <a
            class="grid grid-cols-[2rem_1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-hover"
            :href="explorerTx(tx.hash)"
          >
            <span class="font-mono text-[12px] font-medium text-brand">{{ tx.n }}</span>
            <span>
              <span class="block text-[14.5px] font-semibold text-ink">{{ tx.title }}</span>
              <span class="block text-[13px] text-muted">{{ tx.desc }}</span>
            </span>
            <span class="hidden font-mono text-[12px] text-dim sm:block">
              {{ short(tx.hash) }} ↗
            </span>
          </a>
        </li>
      </ol>

      <div
        class="mt-6 flex flex-col gap-3 rounded-[12px] border border-line bg-surface px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p class="label">Escrow contract</p>
          <p class="mt-1 font-mono text-[12.5px] break-all text-ink">{{ CONTRACT_ID }}</p>
          <p class="mt-1 text-[12px] text-dim">
            Deployed in
            <a
              class="font-mono text-muted underline decoration-line underline-offset-4 hover:text-ink"
              :href="explorerTx(CONTRACT_DEPLOY_TX)"
            >{{ short(CONTRACT_DEPLOY_TX) }}</a>
          </p>
        </div>
        <a
          class="shrink-0 text-[14px] font-semibold text-brand hover:text-brand-deep"
          :href="explorerContract(CONTRACT_ID)"
        >stellar.expert ↗</a>
      </div>

      <p class="mt-4 text-[13.5px] text-muted">
        Total charged: 269,501 stroops — buyer 217,443 · provider 31,068 · facilitator 20,990.
      </p>

      <details class="group mt-8">
        <summary
          class="cursor-pointer text-[14px] font-semibold text-muted marker:text-dim hover:text-ink"
        >More verified Testnet paths</summary>
        <ul class="mt-3 space-y-2 border-t border-line pt-4 text-[13.5px]">
          <li
            v-for="item in EXTRA_PATHS"
            :key="item.hash"
            class="flex flex-wrap justify-between gap-x-6 gap-y-1"
          >
            <span class="text-muted">{{ item.label }}</span>
            <a
              class="font-mono text-[12px] text-dim hover:text-brand"
              :href="explorerTx(item.hash)"
            >{{ short(item.hash) }} ↗</a>
          </li>
        </ul>
      </details>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Check it yourself</h2>
      <div class="mt-10 grid gap-4 md:grid-cols-3">
        <article class="card p-6">
          <span class="font-mono text-[12px] font-medium text-brand">01</span>
          <h3 class="mt-2 text-[15.5px] font-semibold">Open a transaction</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            Compare transfer events with
            <code class="font-mono text-[12.5px]">scripts/transfers.ts</code>.
          </p>
        </article>
        <article class="card p-6">
          <span class="font-mono text-[12px] font-medium text-brand">02</span>
          <h3 class="mt-2 text-[15.5px] font-semibold">Re-run the verifier</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            <code class="font-mono text-[12.5px]">pnpm verify</code> checks every in-window hash and
            exact transfer.
          </p>
        </article>
        <article class="card p-6">
          <span class="font-mono text-[12px] font-medium text-brand">03</span>
          <h3 class="mt-2 text-[15.5px] font-semibold">Read the build log</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            <a
              class="font-medium text-brand hover:text-brand-deep"
              href="https://github.com/calpa/orbit/blob/main/docs/progress.md"
            >docs/progress.md</a>
            records every run, fee and correction.
          </p>
        </article>
      </div>
    </div>
  </section>
</template>
