<script setup lang="ts">
import { usePageMotion } from "../lib/motion";

usePageMotion();

const loop = [
  {
    n: "01",
    title: "Operator policy",
    body: "Per-transaction cap (ORBIT_TX_CAP), per-UTC-day cap (ORBIT_DAY_CAP), provider allowlist (ORBIT_PROVIDERS) and an emergency stop (ORBIT_STOP). All local environment settings; nothing leaves the machine until a payment is signed.",
  },
  {
    n: "02",
    title: "Local SQLite ledger",
    body: "Each purchase is reserved before anything is signed: pending reservations, exact spend, drafts, receipts, income and chain evidence live in one transactional SQLite file. settle and release are idempotent; the ledger is the single source of cost attribution.",
  },
  {
    n: "03",
    title: "Three payment rails",
    body: "x402 exact payments for one-shot calls, cumulative MPP channel vouchers for streamed inference, and a Soroban task-escrow contract for specialist work — all under one budgeted job.",
  },
  {
    n: "04",
    title: "Independent verification",
    body: "Local receipts reconcile against public chain evidence (orbit reconcile). pnpm verify re-checks every recorded hash it can still see on the Soroban RPC against the exact expected transfer lists, with no signing keys.",
  },
];

const rails = [
  {
    name: "x402 v2 · exact",
    pays: "One-shot inference calls and metered API calls.",
    settles:
      "The provider answers HTTP 402 with terms; the buyer signs one exact transfer; the public facilitator sponsors the fee while it fits its ceiling. If the sponsored offer is refused, Orbit retries once with the buyer paying the fee from the same signed authorization.",
  },
  {
    name: "MPP payment channel",
    pays: "Streamed model output, one voucher per non-empty delta.",
    settles:
      "Cumulative off-chain vouchers on a pinned one-way channel; one aggregate close settles them on chain and returns the remainder to the buyer. setup prices a close before any payment, and ORBIT_CHANNEL_MAX_FEE_STROOPS covers Testnet rent surges.",
  },
  {
    name: "Soroban task-escrow",
    pays: "Specialist work: fund → deliver → accept, with explicit refund paths.",
    settles:
      "A Soroban contract records each state transition; missed delivery and review-timeout refunds are explicit invocations. The separate spend-policy contract is a tested local library only — not deployed and not wired into the payment path.",
  },
];

const invariants = [
  "Reserve before signing — a crash or a retry never double-spends.",
  "Pending vs spent are separate columns; buyer-paid network fees are reported outside the principal caps.",
  "settle and release are idempotent; every purchase keeps a receipt with its chain reference.",
  "Single-operator, local SQLite ledger; no hosted control plane.",
];

const recovery = [
  "Buyer channel administration: close-start and reclaim after the deadline.",
  "Recipient-side watcher: inside orbit serve and as a standalone multi-channel orbit watch; it reacts to a confirmed close and settles the latest voucher.",
  "orbit settle / orbit release recover a reservation when a payment or broadcast was interrupted.",
  "orbit channels, orbit stats and orbit reconcile inspect channels, spend and chain agreement.",
  "orbit doctor, report, services and watch cover local diagnostics; service discovery validates a local JSON registry.",
];

const adrs = [
  ["001", "x402", "001-x402.md"],
  ["002", "MPP streaming", "002-mpp.md"],
  ["003", "Local ledger", "003-ledger.md"],
  ["004", "Task escrow", "004-escrow.md"],
  ["005", "Stream and audit", "005-stream-and-audit.md"],
  ["006", "Sponsored-fee recovery", "006-sponsored-recovery.md"],
  ["007", "Channel administration", "007-channel-administration.md"],
  ["008", "Guided Testnet setup", "008-guided-testnet-setup.md"],
  ["009", "Buyer-paid fee retry", "009-buyer-paid-fee.md"],
  ["010", "Channel close-fee ceiling", "010-channel-close-fee-ceiling.md"],
];
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Architecture</span>
    <h1 class="mt-5 max-w-[16ch] text-[34px] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[44px]">
      One ledger. Three Stellar rails.
    </h1>
    <p class="mt-5 max-w-[64ch] text-[17px] leading-[1.65] text-muted">
      Orbit is a budgeted procurement loop, not another payment button. One local ledger attributes
      cost across x402, MPP channels and Soroban escrow, and one receipt model lets anyone verify
      what settled.
    </p>

    <div class="mt-12 grid gap-4 sm:grid-cols-2">
      <article v-for="item in loop" :key="item.n" class="card p-6">
        <span class="font-mono text-[12px] text-dim">{{ item.n }}</span>
        <h2 class="mt-2 text-[18px] font-semibold">{{ item.title }}</h2>
        <p class="mt-2 text-[15px] leading-[1.6] text-muted">{{ item.body }}</p>
      </article>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Three payment rails</h2>
      <p class="lede">
        Each rail answers a different kind of purchase. A single job can use all three, and every
        line is attributed to the same task.
      </p>
      <div class="mt-10 grid gap-4 lg:grid-cols-3">
        <article v-for="rail in rails" :key="rail.name" class="card p-6">
          <h3 class="text-[16px] font-semibold">{{ rail.name }}</h3>
          <p class="mt-3 text-[14px] text-muted">
            <span class="font-medium text-ink">Pays for:</span> {{ rail.pays }}
          </p>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">
            <span class="font-medium text-ink">Settles:</span> {{ rail.settles }}
          </p>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 class="h2">Ledger invariants</h2>
        <ul class="mt-6 space-y-3 text-[15px] leading-[1.6] text-muted">
          <li v-for="item in invariants" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-brand"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2 class="h2">Recovery and operations</h2>
        <ul class="mt-6 space-y-3 text-[15px] leading-[1.6] text-muted">
          <li v-for="item in recovery" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-brand"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Decision records</h2>
      <p class="lede">
        Ten ADRs in the repository explain the trade-offs behind each rail and recovery path.
      </p>
      <ol class="mt-8 grid gap-x-10 border-t border-line sm:grid-cols-2">
        <li v-for="[num, label, file] in adrs" :key="num" class="border-b border-line">
          <a
            class="flex items-center justify-between gap-4 py-3.5 text-[15px] hover:text-brand"
            :href="`https://github.com/calpa/orbit/blob/main/docs/decisions/${file}`"
          >
            <span><span class="mr-3 font-mono text-[12px] text-dim">{{ num }}</span>{{ label }}</span>
            <span class="text-[12px] text-dim">↗</span>
          </a>
        </li>
      </ol>
      <p class="mt-6 text-[14px] text-muted">
        Full detail:
        <a
          class="font-medium text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/docs/architecture.md"
        >docs/architecture.md</a>
      </p>
    </div>
  </section>
</template>
