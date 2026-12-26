<script setup lang="ts">
import { RouterLink } from "vue-router";
import RailsDiagram from "../components/RailsDiagram.vue";
import StatusCard from "../components/StatusCard.vue";
import { VERIFY_RESULT } from "../data/evidence";
import { usePageMotion } from "../lib/motion";

usePageMotion();

const steps = [
  {
    n: "01",
    title: "Operator sets the limits",
    body: "Per-transaction and per-UTC-day caps, a provider allowlist and an emergency stop — all local environment settings.",
  },
  {
    n: "02",
    title: "Reserve before signing",
    body: "Every purchase is reserved in a local SQLite ledger first, so a crash or a retry never double-spends.",
  },
  {
    n: "03",
    title: "Pay on Stellar",
    body: "x402 exact payments, cumulative MPP channel vouchers, or Soroban escrow for specialist work.",
  },
  {
    n: "04",
    title: "Verify independently",
    body: "Local receipts reconcile against public chain evidence. Anyone can re-check each recorded hash without signing keys.",
  },
];

const ways = [
  {
    title: "1. Keyless simulation",
    body: "No keys, model or network after install. Shows the ledger, receipts and budget lifecycle without pretending to be chain evidence.",
    cmd: "pnpm demo",
    bullets: ["three budgeted lines", "proofs labelled simulated"],
  },
  {
    title: "2. Guided Testnet demo",
    body: "Creates fresh Friendbot accounts, deploys a pinned one-way channel and settles real x402 and escrow payments. Service output is scripted.",
    cmd: "pnpm setup:testnet\npnpm demo:testnet",
    bullets: ["real x402 and escrow settlement", "four cumulative vouchers"],
  },
  {
    title: "3. Independent verification",
    body: "Runs typecheck, Biome, 160 Vitest tests and the Rust contract tests, then compares every recorded Testnet transaction with its evidence, on the RPC inside its retention window and on Horizon outside it.",
    cmd: "pnpm verify",
    bullets: [
      "no signing keys required",
      `${VERIFY_RESULT.verified} verified in full · ${VERIFY_RESULT.transfersMatchedOnHorizon + VERIFY_RESULT.tiedToOrbit + VERIFY_RESULT.notTied} confirmed on Horizon outside the window`,
    ],
  },
];

const real = [
  "Fresh Testnet keys, channel deployment and confirmed transactions",
  "x402 inference and API settlement through the public facilitator",
  "Soroban escrow fund, deliver and accept",
  "MPP cumulative vouchers and one aggregate close",
  "Budget reservations, local receipts and independent transfer checks",
];

const limited = [
  "The guided backend, API response and specialist output are scripted",
  "The specialist is not an independent marketplace participant yet",
  "Service discovery inspects a supplied URL; there is no registry",
  "No Mainnet, hosted watcher, production custody or security audit",
  "Transfers of hashes older than the RPC retention window are not re-checked; those hashes are confirmed on Horizon and stay on stellar.expert",
];
</script>

<template>
  <section class="page pt-16 pb-20 sm:pt-24 sm:pb-28">
    <div class="grid gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-start lg:gap-16">
      <div>
        <span class="eyebrow">
          <span class="size-1.5 rounded-full bg-brand"></span>
          Stellar Testnet · MIT open source
        </span>
        <h1 class="h1 mt-6 max-w-[13ch]">A budget an agent cannot break.</h1>
        <p class="mt-6 max-w-[52ch] text-[17px] leading-[1.65] text-muted">
          Orbit is an open-source CLI and TypeScript SDK for autonomous agents. It reserves budget
          before every purchase, pays through Stellar, and leaves receipts anyone can verify.
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <RouterLink class="btn-primary" to="/evidence">See Testnet evidence</RouterLink>
          <a class="btn-secondary" href="https://github.com/calpa/orbit">Read the README</a>
        </div>
        <dl class="mt-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-line pt-6">
          <div>
            <dt class="label">Test suite</dt>
            <dd class="mt-1 text-[15px] font-semibold tabular-nums">
              <span data-count="160">{{ VERIFY_RESULT.tests }}</span> Vitest tests
            </dd>
          </div>
          <div>
            <dt class="label">Latest guided run</dt>
            <dd class="mt-1 text-[15px] font-semibold tabular-nums">
              <span data-count="7">7</span> transactions
            </dd>
          </div>
          <div>
            <dt class="label">Transfer match</dt>
            <dd class="mt-1 text-[15px] font-semibold tabular-nums">
              <span
                data-count="79"
                :data-count-suffix="` / ${VERIFY_RESULT.totalTransfers}`"
              >{{ VERIFY_RESULT.totalTransfers }} / {{ VERIFY_RESULT.totalTransfers }}</span>
            </dd>
          </div>
        </dl>
      </div>
      <StatusCard />
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">How it works</h2>
      <p class="lede">
        One budgeted procurement loop across three Stellar payment patterns, with a single receipt
        model. Operators keep the caps; the agent never holds the keys to the budget.
      </p>
      <div class="mt-10">
        <RailsDiagram />
      </div>
      <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="step in steps" :key="step.n" class="card p-5">
          <span class="font-mono text-[12px] text-dim">{{ step.n }}</span>
          <h3 class="mt-3 text-[16px] font-semibold">{{ step.title }}</h3>
          <p class="mt-2 text-[14px] leading-[1.6] text-muted">{{ step.body }}</p>
        </article>
      </div>
      <p class="mt-6 text-[14px]">
        <RouterLink class="font-medium text-brand hover:text-brand-deep" to="/architecture">
          Read the architecture →
        </RouterLink>
      </p>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Three ways to evaluate</h2>
      <p class="lede">
        Start with the zero-friction simulation, then run the real Testnet path with throwaway keys.
        The verifier independently checks the public evidence without any signing secret.
      </p>
      <div class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <article v-for="way in ways" :key="way.title" class="card flex flex-col p-6">
          <h3 class="text-[16px] font-semibold">{{ way.title }}</h3>
          <p class="mt-2 text-[15px] leading-[1.6] text-muted">{{ way.body }}</p>
          <pre class="code-block"><code>{{ way.cmd }}</code></pre>
          <ul class="mt-4 space-y-2 text-[14px] text-muted">
            <li v-for="b in way.bullets" :key="b">• {{ b }}</li>
          </ul>
        </article>
      </div>
      <p class="mt-6 text-[14px]">
        <RouterLink class="font-medium text-brand hover:text-brand-deep" to="/run">
          Full run guide and recording →
        </RouterLink>
      </p>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">What is real, and what is not</h2>
      <p class="lede">
        Orbit deliberately separates chain-verifiable settlement from scripted service behavior.
      </p>
      <div class="mt-10 grid gap-4 md:grid-cols-2">
        <article class="card p-6">
          <h3 class="flex items-center gap-2 text-[16px] font-semibold">
            <span class="size-2 rounded-full bg-brand"></span>
            Real in the guided path
          </h3>
          <ul class="mt-4 space-y-2.5 text-[15px] leading-[1.6] text-muted">
            <li v-for="item in real" :key="item">{{ item }}</li>
          </ul>
        </article>
        <article class="card p-6">
          <h3 class="flex items-center gap-2 text-[16px] font-semibold">
            <span class="size-2 rounded-full bg-dim"></span>
            Still limited or scripted
          </h3>
          <ul class="mt-4 space-y-2.5 text-[15px] leading-[1.6] text-muted">
            <li v-for="item in limited" :key="item">{{ item }}</li>
          </ul>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-4 py-16 sm:grid-cols-2 sm:py-20">
      <RouterLink class="card p-6 hover:bg-surface" to="/evidence">
        <p class="label">Evidence</p>
        <h3 class="mt-2 text-[18px] font-semibold">The seven transactions and the contract</h3>
        <p class="mt-2 text-[14px] leading-[1.6] text-muted">
          Open any row on stellar.expert, see what the verifier checked and what it could not, and check the
          extra verified paths.
        </p>
        <p class="mt-4 text-[14px] font-medium text-brand">Open evidence →</p>
      </RouterLink>
      <RouterLink class="card p-6 hover:bg-surface" to="/progress">
        <p class="label">Build log</p>
        <h3 class="mt-2 text-[18px] font-semibold">How it got here, and what is still missing</h3>
        <p class="mt-2 text-[14px] leading-[1.6] text-muted">
          Milestones from the day-0 x402 spike to the judge-facing README, plus the honest limits.
        </p>
        <p class="mt-4 text-[14px] font-medium text-brand">Read the build log →</p>
      </RouterLink>
    </div>
  </section>
</template>
