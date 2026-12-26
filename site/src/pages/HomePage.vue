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
    title: "Operator sets limits",
    body: "Per-transaction and daily caps, provider allowlist, emergency stop.",
  },
  {
    n: "02",
    title: "Reserve before signing",
    body: "The SQLite ledger reserves principal first, so retries never double-spend.",
  },
  {
    n: "03",
    title: "Pay on Stellar",
    body: "x402 exact, MPP vouchers or Soroban escrow — one budgeted loop.",
  },
  {
    n: "04",
    title: "Verify independently",
    body: "Receipts reconcile against public chain evidence without keys.",
  },
];

const ways = [
  {
    title: "Keyless simulation",
    body: "No keys, model or network after install. Fully simulated.",
    cmd: "pnpm demo",
    bullets: ["ledger, receipts and budgets"],
  },
  {
    title: "Guided Testnet",
    body: "Fresh Friendbot keys, a pinned channel and real settlement.",
    cmd: "pnpm setup:testnet --asset usdc\npnpm demo:testnet",
    bullets: ["x402 · MPP vouchers · escrow", "on-chain SpendPolicy"],
  },
  {
    title: "Verify independently",
    body: "Typecheck, lint, tests, Rust contracts and a keyless RPC check.",
    cmd: "pnpm verify",
    bullets: ["no signing keys", `${VERIFY_RESULT.verified} verified · ${VERIFY_RESULT.outside} aged out`],
  },
];

const real = [
  "Fresh Testnet keys, channel and contract deployments",
  "x402 payments through the public facilitator",
  "Soroban escrow fund → deliver → accept",
  "On-chain SpendPolicy authorize before payments",
];

const limited = [
  "Guided service output is scripted",
  "No specialist marketplace or registry yet",
  "Testnet only — no Mainnet, no custody audit",
  "RPC keeps ~7 days; older hashes live on stellar.expert",
];
</script>

<template>
  <section class="relative overflow-hidden">
    <div class="hero-glow" aria-hidden="true"></div>
    <div class="page relative grid gap-12 pt-16 pb-20 sm:pt-24 sm:pb-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16">
      <div>
        <span class="eyebrow">
          <span class="live-dot inline-block size-1.5 rounded-full bg-accent"></span>
          Stellar Testnet · MIT open source
        </span>
        <h1 class="h1 mt-6 max-w-[13ch]">A budget an agent cannot break.</h1>
        <p class="mt-6 max-w-[46ch] text-[17px] leading-[1.6] text-muted">
          Open-source CLI and TypeScript SDK that reserves budget before every purchase, settles on
          Stellar, and leaves receipts anyone can verify.
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-3">
          <RouterLink class="btn-primary" to="/evidence">See Testnet evidence</RouterLink>
          <a class="btn-secondary" href="https://github.com/calpa/orbit">Read the README</a>
        </div>
        <dl class="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
          <div>
            <dt class="label">Vitest</dt>
            <dd class="mt-1 text-[20px] font-semibold tabular-nums">
              <span :data-count="VERIFY_RESULT.tests">{{ VERIFY_RESULT.tests }}</span>
            </dd>
            <dd class="text-[12px] text-dim">{{ VERIFY_RESULT.testFiles }} files · {{ VERIFY_RESULT.rustTests }} Rust</dd>
          </div>
          <div>
            <dt class="label">Transfers</dt>
            <dd class="mt-1 text-[20px] font-semibold tabular-nums">
              <span
                :data-count="VERIFY_RESULT.totalTransfers"
                :data-count-suffix="` / ${VERIFY_RESULT.totalTransfers}`"
              >{{ VERIFY_RESULT.totalTransfers }} / {{ VERIFY_RESULT.totalTransfers }}</span>
            </dd>
            <dd class="text-[12px] text-dim">matched on chain</dd>
          </div>
          <div>
            <dt class="label">Contracts</dt>
            <dd class="mt-1 text-[20px] font-semibold tabular-nums">4</dd>
            <dd class="text-[12px] text-dim">escrow · policy · vault · ZK</dd>
          </div>
        </dl>
      </div>
      <StatusCard />
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">How it works</h2>
      <p class="lede">
        One budgeted loop across three Stellar payment rails and one receipt model.
      </p>
      <div class="mt-10">
        <RailsDiagram />
      </div>
      <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="step in steps" :key="step.n" class="card p-5">
          <span class="font-mono text-[12px] font-medium text-brand">{{ step.n }}</span>
          <h3 class="mt-2 text-[15px] font-semibold">{{ step.title }}</h3>
          <p class="mt-1.5 text-[13.5px] leading-[1.55] text-muted">{{ step.body }}</p>
        </article>
      </div>
      <p class="mt-6 text-[14px]">
        <RouterLink class="font-semibold text-brand hover:text-brand-deep" to="/architecture">
          Read the architecture →
        </RouterLink>
      </p>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Three ways to evaluate</h2>
      <p class="lede">Start simulated, run real Testnet keys, or check the evidence without secrets.</p>
      <div class="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
        <article v-for="way in ways" :key="way.title" class="card flex flex-col p-6">
          <h3 class="text-[17px] font-semibold">{{ way.title }}</h3>
          <p class="mt-2 text-[14.5px] leading-[1.6] text-muted">{{ way.body }}</p>
          <pre class="code-block"><code>{{ way.cmd }}</code></pre>
          <ul class="mt-4 space-y-1.5 text-[13.5px] text-muted">
            <li v-for="b in way.bullets" :key="b" class="flex gap-2">
              <span class="text-accent-deep">✓</span><span>{{ b }}</span>
            </li>
          </ul>
        </article>
      </div>
      <p class="mt-6 text-[14px]">
        <RouterLink class="font-semibold text-brand hover:text-brand-deep" to="/run">
          Full run guide and recording →
        </RouterLink>
      </p>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">What is real, and what is not</h2>
      <p class="lede">Chain settlement is real and verifiable; guided service output is scripted.</p>
      <div class="mt-10 grid gap-4 md:grid-cols-2">
        <article class="card p-6">
          <h3 class="flex items-center gap-2 text-[16px] font-semibold">
            <span class="size-2 rounded-full bg-accent"></span>
            Real on Testnet
          </h3>
          <ul class="mt-4 space-y-2 text-[14.5px] leading-[1.55] text-muted">
            <li v-for="item in real" :key="item" class="flex gap-2.5">
              <span class="mt-[3px] text-accent-deep">✓</span><span>{{ item }}</span>
            </li>
          </ul>
        </article>
        <article class="card p-6">
          <h3 class="flex items-center gap-2 text-[16px] font-semibold">
            <span class="size-2 rounded-full bg-accent-warn"></span>
            Limited or scripted
          </h3>
          <ul class="mt-4 space-y-2 text-[14.5px] leading-[1.55] text-muted">
            <li v-for="item in limited" :key="item" class="flex gap-2.5">
              <span class="mt-[3px] text-dim">•</span><span>{{ item }}</span>
            </li>
          </ul>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-4 py-16 sm:grid-cols-3 sm:py-20">
      <RouterLink class="card p-6" to="/trust">
        <p class="label text-brand">Trust &amp; security</p>
        <h3 class="mt-2 text-[17px] font-semibold">Audited blocks, independent checks</h3>
        <p class="mt-2 text-[14px] leading-[1.55] text-muted">
          SEP-41 assets, an OpenZeppelin policy vault and honest limits.
        </p>
        <p class="mt-4 text-[14px] font-semibold text-brand">Trust model →</p>
      </RouterLink>
      <RouterLink class="card p-6" to="/evidence">
        <p class="label text-brand">Evidence</p>
        <h3 class="mt-2 text-[17px] font-semibold">Transactions you can open</h3>
        <p class="mt-2 text-[14px] leading-[1.55] text-muted">
          Every hash on stellar.expert, plus what the verifier checked and what it could not.
        </p>
        <p class="mt-4 text-[14px] font-semibold text-brand">Open evidence →</p>
      </RouterLink>
      <RouterLink class="card p-6" to="/progress">
        <p class="label text-brand">Build log</p>
        <h3 class="mt-2 text-[17px] font-semibold">What shipped, what is missing</h3>
        <p class="mt-2 text-[14px] leading-[1.55] text-muted">
          Milestones from the day-0 x402 spike to today's build.
        </p>
        <p class="mt-4 text-[14px] font-semibold text-brand">Read the log →</p>
      </RouterLink>
    </div>
  </section>
</template>
