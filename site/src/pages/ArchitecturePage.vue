<script setup lang="ts">
import IconGlyph from "../components/IconGlyph.vue";
import PageHero from "../components/PageHero.vue";
import { usePageMotion } from "../lib/motion";

usePageMotion();

const loop = [
  {
    n: "01",
    icon: "shield",
    title: "Operator policy",
    body: "Transaction and daily caps, provider allowlist and emergency stop — local, and enforced on chain when a policy contract is configured.",
  },
  {
    n: "02",
    icon: "audit",
    title: "SQLite ledger",
    body: "Reserves principal before signing; idempotent settle and release; receipts, income and proofs in one transactional file.",
  },
  {
    n: "03",
    icon: "layers",
    title: "Three rails",
    body: "x402 exact payments, cumulative MPP vouchers and Soroban escrow — all under one budgeted job.",
  },
  {
    n: "04",
    icon: "fingerprint",
    title: "Independent verification",
    body: "Reconcile receipts against public chain events; verify hashes and exact transfers without signing keys.",
  },
];

const rails = [
  {
    name: "x402 v2 · exact",
    icon: "bolt",
    pays: "One-shot inference and metered API calls.",
    settles:
      "HTTP 402 quote → one signed exact transfer. The facilitator sponsors the fee while it fits; otherwise the buyer pays from the same signed authorization.",
  },
  {
    name: "MPP payment channel",
    icon: "pulse",
    pays: "Streamed model output, one voucher per delta.",
    settles:
      "Cumulative off-chain vouchers on a pinned one-way channel; one aggregate close settles them and returns the remainder.",
  },
  {
    name: "Soroban task-escrow",
    icon: "layers",
    pays: "Specialist work: fund → deliver → accept.",
    settles:
      "Each state transition is recorded on chain with explicit refund paths. An on-chain SpendPolicy authorize confirms each purchase when configured.",
  },
];

const enterprise = [
  {
    title: "On-chain SpendPolicy",
    icon: "shield",
    body: "Deployed by guided setup. Each x402 payment, voucher and escrow hire confirms authorize() before signing; the policy tx hash is stored on the line.",
  },
  {
    title: "OpenZeppelin PolicyVault",
    icon: "vault",
    body: "SEP-41 custody vault built on OpenZeppelin Ownable and Pausable: owner sets policy, operator key pays allowlisted providers inside caps.",
  },
  {
    title: "USDC guided path",
    icon: "circle-dollar",
    body: "setup:testnet --asset usdc adds USDC trustlines, funds a small USDC amount via DEX path payment, and runs the demo in USDC.",
  },
  {
    title: "MCP server",
    icon: "mcp",
    body: "Typed stdio tools (stats, policy, pay, infer, run, receipt, audit) over the same SDK and ledger policy. No shell tool, no secrets.",
  },
  {
    title: "Tamper-evident audit export",
    icon: "audit",
    body: "Canonical JSON entries under a SHA-256 hash chain; verifyAudit rejects edits and reordering; the head anchors in a Stellar memo.",
  },
  {
    title: "Noir UltraHonk attestation",
    icon: "proof",
    body: "A Noir circuit proves caps, allowlist membership and a receipts commitment; verified on Stellar Testnet by rs-soroban-ultrahonk.",
  },
];

const invariants = [
  "Reserve before signing — a crash or retry never double-spends.",
  "Fees are reported outside the principal caps.",
  "settle and release are idempotent; receipts keep chain references.",
];

const recovery = [
  "Close-start and reclaim after the deadline.",
  "Recipient watcher settles the latest voucher on close.",
  "orbit settle / release recover interrupted payments.",
  "orbit doctor, stats, channels and reconcile inspect health.",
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
  ["011", "On-chain policy and vault", "011-on-chain-policy.md"],
  ["012", "USDC guided path", "012-usdc-guided-path.md"],
  ["013", "MCP server and audit export", "013-mcp-and-audit-export.md"],
  ["014", "Authorities and Noir", "014-authorities-and-noir.md"],
];
</script>

<template>
  <PageHero
    eyebrow="Architecture"
    index="01"
    title="One ledger."
    accent="Three Stellar rails."
    lede="A budgeted procurement loop with task-level cost attribution and receipts anyone can verify."
  />

  <section class="bg-bg">
    <div class="page py-14 sm:py-16">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="item in loop" :key="item.n" class="tile p-5">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph :name="item.icon" class="size-5" /></span>
            <span class="font-mono text-[11px] text-dim">{{ item.n }}</span>
          </div>
          <h2 class="mt-4 font-display text-[18px] font-semibold tracking-[-0.02em]">{{ item.title }}</h2>
          <p class="mt-2 text-[13.5px] leading-[1.55] text-muted">{{ item.body }}</p>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Three payment rails</h2>
      <p class="lede">Each rail answers a different purchase; one job uses all three.</p>
      <div class="mt-10 grid gap-4 lg:grid-cols-3">
        <article v-for="rail in rails" :key="rail.name" class="card p-6">
          <div class="flex items-center gap-3">
            <span class="icon-tile shrink-0"><IconGlyph :name="rail.icon" class="size-5" /></span>
            <h3 class="text-[16px] font-semibold">{{ rail.name }}</h3>
          </div>
          <p class="mt-3 text-[14px] text-muted">
            <span class="font-medium text-ink">Pays for:</span> {{ rail.pays }}
          </p>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">
            <span class="font-medium text-ink">Settles:</span> {{ rail.settles }}
          </p>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Enterprise upgrade</h2>
      <p class="lede">Enforcement, custody and verification beyond a single local ledger.</p>
      <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article v-for="item in enterprise" :key="item.title" class="card p-6">
          <div class="flex items-start gap-3">
            <span class="icon-tile shrink-0"><IconGlyph :name="item.icon" class="size-5" /></span>
            <h3 class="pt-1.5 text-[15.5px] font-semibold">{{ item.title }}</h3>
          </div>
          <p class="mt-3 text-[13.5px] leading-[1.55] text-muted">{{ item.body }}</p>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <div class="flex items-center gap-3">
          <span class="icon-tile shrink-0"><IconGlyph name="list" class="size-5" /></span>
          <h2 class="h2">Ledger invariants</h2>
        </div>
        <ul class="mt-6 space-y-3 text-[15px] leading-[1.55] text-muted">
          <li v-for="item in invariants" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-brand"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div>
        <div class="flex items-center gap-3">
          <span class="icon-tile shrink-0"><IconGlyph name="refresh" class="size-5" /></span>
          <h2 class="h2">Recovery and operations</h2>
        </div>
        <ul class="mt-6 space-y-3 text-[15px] leading-[1.55] text-muted">
          <li v-for="item in recovery" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-accent"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Decision records</h2>
      <p class="lede">Fourteen short ADRs explain the trade-offs.</p>
      <ol class="mt-8 grid gap-x-10 border-t border-line sm:grid-cols-2">
        <li v-for="[num, label, file] in adrs" :key="num" class="border-b border-line">
          <a
            class="flex items-center justify-between gap-4 py-3 text-[14.5px] hover:text-brand"
            :href="`https://github.com/calpa/orbit/blob/main/docs/decisions/${file}`"
          >
            <span><span class="mr-3 font-mono text-[12px] text-dim">{{ num }}</span>{{ label }}</span>
            <IconGlyph name="arrow-up-right" class="size-3.5 shrink-0 text-dim" />
          </a>
        </li>
      </ol>
      <p class="mt-6 text-[14px] text-muted">
        Full detail:
        <a
          class="font-semibold text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/docs/architecture.md"
        >docs/architecture.md</a>
      </p>
    </div>
  </section>
</template>
