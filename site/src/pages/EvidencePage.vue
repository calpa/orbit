<script setup lang="ts">
import IconGlyph from "../components/IconGlyph.vue";
import PageHero from "../components/PageHero.vue";
import { usePageMotion } from "../lib/motion";
import {
  AUDIT_ANCHOR_TX,
  CONTRACT_ID,
  CONTRACT_DEPLOY_TX,
  ENTERPRISE_RUN_TXS,
  EXTRA_PATHS,
  POLICY_VAULT_ID,
  SPEND_POLICY_ID,
  VERIFY_RESULT,
  XLM_RUN,
  ZK_VERIFIER_ID,
  explorerContract,
  explorerTx,
  short,
} from "../data/evidence";

usePageMotion();

const contracts = [
  { label: "task-escrow", id: CONTRACT_ID, icon: "handshake" },
  { label: "spend-policy", id: SPEND_POLICY_ID, icon: "shield" },
  { label: "policy-vault", id: POLICY_VAULT_ID, icon: "vault" },
  { label: "Noir verifier", id: ZK_VERIFIER_ID, icon: "proof" },
];
</script>

<template>
  <PageHero
    eyebrow="Evidence"
    index="03"
    title="Evidence, not"
    accent="screenshots."
    lede="Every claim points at a Testnet transaction, a contract, or a check you can re-run."
  >
    <div class="grid gap-3 sm:grid-cols-3">
      <div class="stat-card p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="label">Verified · {{ VERIFY_RESULT.date }}</p>
          <IconGlyph name="shield" class="size-4 shrink-0 text-brand" />
        </div>
        <p class="mt-2 font-display text-[30px] leading-none font-bold tracking-[-0.02em] tabular-nums text-ink">
          <span :data-count="VERIFY_RESULT.verified">{{ VERIFY_RESULT.verified }}</span>
          <span class="text-[17px] font-semibold text-muted">/ {{ VERIFY_RESULT.totalRecorded }}</span>
        </p>
        <p class="mt-2 text-[12.5px] leading-[1.5] text-muted">recorded txs inside RPC retention</p>
      </div>
      <div class="stat-card p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="label">Transfers matched</p>
          <IconGlyph name="send" class="size-4 shrink-0 text-accent-deep" />
        </div>
        <p class="mt-2 font-display text-[30px] leading-none font-bold tracking-[-0.02em] tabular-nums text-ink">
          {{ VERIFY_RESULT.transfersInWindow }}
        </p>
        <p class="mt-2 text-[12.5px] leading-[1.5] text-muted">
          exact transfer events in window ({{ VERIFY_RESULT.totalTransfers }} total)
        </p>
      </div>
      <div class="stat-card p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="label">Automated tests</p>
          <IconGlyph name="flask" class="size-4 shrink-0 text-[#a55a00]" />
        </div>
        <p class="mt-2 font-display text-[30px] leading-none font-bold tracking-[-0.02em] tabular-nums text-ink">
          <span :data-count="VERIFY_RESULT.tests">{{ VERIFY_RESULT.tests }}</span>
        </p>
        <p class="mt-2 text-[12.5px] leading-[1.5] text-muted">
          Vitest ({{ VERIFY_RESULT.testFiles }} files) + {{ VERIFY_RESULT.rustTests }} Rust tests
        </p>
      </div>
    </div>
    <p class="mt-4 max-w-[84ch] text-[12.5px] leading-relaxed text-muted">
      {{ VERIFY_RESULT.outside }} older txs are outside the Soroban RPC's ~7-day window (120,960
      ledgers); Horizon confirms they exist and reports envelope evidence, and every hash stays on
      stellar.expert.
    </p>
  </PageHero>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Latest enterprise run</h2>
      <p class="lede">
        Key transactions of the 2026-12-27 USDC + on-chain policy + PolicyVault + Noir run. Click
        any row to open it.
      </p>
      <ol class="mt-10 overflow-hidden rounded-[12px] border border-line bg-surface shadow-sm">
        <li v-for="tx in ENTERPRISE_RUN_TXS" :key="tx.hash" class="border-b border-line last:border-b-0">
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

      <div class="mt-6 grid gap-3 sm:grid-cols-2">
        <div
          v-for="c in contracts"
          :key="c.id"
          class="rounded-[12px] border border-line bg-surface px-5 py-4 shadow-sm"
        >
          <p class="label flex items-center gap-1.5">
            <IconGlyph :name="c.icon" class="size-3.5 text-brand-deep" />{{ c.label }}
          </p>
          <p class="mt-1 font-mono text-[12px] break-all text-ink">{{ c.id }}</p>
          <p class="mt-1 text-[12px] text-dim">
            <a
              class="font-mono text-muted underline decoration-line underline-offset-4 hover:text-ink"
              :href="explorerContract(c.id)"
            >stellar.expert ↗</a>
          </p>
        </div>
      </div>

      <p class="mt-4 max-w-[80ch] text-[13.5px] leading-relaxed text-muted">
        27 new transactions in this run: 7 on-chain SpendPolicy authorizations, a 5,000-base-unit PolicyVault
        deposit, a 100-base-unit operator payment and a 4,900-base-unit owner withdrawal. The 28-entry audit bundle
        head is anchored in
        <a
          class="font-mono text-muted underline decoration-line underline-offset-4 hover:text-ink"
          :href="explorerTx(AUDIT_ANCHOR_TX)"
        >{{ short(AUDIT_ANCHOR_TX) }}</a>.
      </p>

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

      <details class="group mt-8">
        <summary
          class="cursor-pointer text-[14px] font-semibold text-muted marker:text-dim hover:text-ink"
        >Earlier XLM guided run (2026-12-23)</summary>
        <ul class="mt-3 space-y-2 border-t border-line pt-4 text-[13.5px]">
          <li
            v-for="item in XLM_RUN"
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

      <details class="group mt-4">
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
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph name="eye" class="size-5" /></span>
            <span class="font-mono text-[12px] font-medium text-brand">01</span>
          </div>
          <h3 class="mt-4 text-[15.5px] font-semibold">Open a transaction</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            Compare transfer events with
            <code class="font-mono text-[12.5px]">scripts/transfers.ts</code>.
          </p>
        </article>
        <article class="card p-6">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph name="terminal" class="size-5" /></span>
            <span class="font-mono text-[12px] font-medium text-brand">02</span>
          </div>
          <h3 class="mt-4 text-[15.5px] font-semibold">Re-run the verifier</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            <code class="font-mono text-[12.5px]">pnpm verify</code> checks every in-window hash and
            exact transfer.
          </p>
        </article>
        <article class="card p-6">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph name="book" class="size-5" /></span>
            <span class="font-mono text-[12px] font-medium text-brand">03</span>
          </div>
          <h3 class="mt-4 text-[15.5px] font-semibold">Read the build log</h3>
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
