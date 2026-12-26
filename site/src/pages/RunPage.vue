<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { usePageMotion } from "../lib/motion";

usePageMotion();

declare global {
  interface Window {
    AsciinemaPlayer?: {
      create: (
        src: string,
        el: HTMLElement,
        options: Record<string, unknown>,
      ) => { dispose?: () => void };
    };
  }
}

let player: { dispose?: () => void } | null = null;

onMounted(() => {
  const el = document.getElementById("player");
  if (!el || !window.AsciinemaPlayer) return;
  player = window.AsciinemaPlayer.create("/evidence/testnet-demo-20261223.cast", el, {
    autoplay: false,
    loop: false,
    speed: 1,
    poster: "npt:0:19",
    preload: true,
    theme: "asciinema",
    fit: "width",
  });
});

onBeforeUnmount(() => {
  player?.dispose?.();
  player = null;
});

const prereqs = [
  "Node.js 24.x (tested with 24.24.0)",
  "pnpm 12.29.0 via Corepack",
  "Git and network access to Stellar Testnet (Friendbot, Horizon, Soroban RPC) for the live path",
  "Stable Rust/Cargo (tested with 1.100.1) and the wasm32v1-none target for pnpm verify and setup:testnet",
  "Stellar CLI 30.1.0 to build and deploy the pinned one-way channel contract",
];

const steps = [
  {
    n: "01",
    title: "Install and simulate",
    body: "The keyless path needs no keys, model or network after install. It runs the ledger, receipts and budget lifecycle and labels every proof simulated.",
    cmd: "corepack enable\npnpm install --frozen-lockfile\npnpm demo",
  },
  {
    n: "02",
    title: "Guided Testnet demo",
    body: "setup creates two fresh Friendbot-funded throwaway accounts, builds and deploys the pinned channel and writes a mode-0600 configuration outside the checkout. demo performs real x402 and escrow settlement, streams four scripted deltas through cumulative vouchers and closes the channel. No secret is printed.",
    cmd: "pnpm setup:testnet\npnpm demo:testnet",
  },
  {
    n: "03",
    title: "Independently verify",
    body: "Typecheck, Biome, 160 Vitest tests in 14 files, the locked Rust contract tests and the local secret audit, then the independent read-only Testnet verifier compares each recorded transaction with its evidence: transfers in full inside the RPC retention window, existence and success on Horizon outside it. No signing keys needed.",
    cmd: "pnpm verify",
  },
  {
    n: "04",
    title: "Real-model backend (optional)",
    body: "Route the guided Testnet demo to an external OpenAI-compatible /v1 server instead of the scripted backend. Tested only with local MLX Qwen/Qwen3-0.6B; other backends are not verified.",
    cmd: "pnpm demo:testnet --backend http://localhost:8080",
  },
];

const policyVars = [
  "ORBIT_TX_CAP",
  "ORBIT_DAY_CAP",
  "ORBIT_PROVIDERS",
  "ORBIT_STOP",
];

const generatedVars = [
  "ORBIT_SECRET_KEY",
  "ORBIT_PROVIDER_SECRET",
  "ORBIT_MPP_SECRET",
  "ORBIT_COMMITMENT_SECRET",
  "ORBIT_CHANNEL",
  "ORBIT_ESCROW",
  "ORBIT_RPC_URL",
  "ORBIT_DB",
];
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Run</span>
    <h1 class="mt-5 text-[34px] leading-[1.1] font-bold tracking-[-0.03em] sm:text-[44px]">
      Run it yourself.
    </h1>
    <p class="mt-5 max-w-[64ch] text-[17px] leading-[1.65] text-muted">
      Every command runs from the repository root. The first path needs no keys; the guided path
      uses throwaway Testnet keys written outside the checkout.
    </p>

    <div class="card mt-10 p-6">
      <h2 class="text-[16px] font-semibold">Prerequisites</h2>
      <ul class="mt-4 space-y-2.5 text-[15px] leading-[1.6] text-muted">
        <li v-for="item in prereqs" :key="item">{{ item }}</li>
      </ul>
    </div>

    <div class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <article v-for="step in steps" :key="step.n" class="card p-6">
        <span class="font-mono text-[12px] text-dim">{{ step.n }}</span>
        <h2 class="mt-2 text-[16px] font-semibold">{{ step.title }}</h2>
        <p class="mt-2 text-[15px] leading-[1.6] text-muted">{{ step.body }}</p>
        <pre class="code-block"><code>{{ step.cmd }}</code></pre>
      </article>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <div class="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-14">
        <div>
          <h2 class="h2">Replay: the 2026-12-23 guided run</h2>
          <p class="lede">
            Terminal recording of the guided run from a clean checkout of main
            <code class="font-mono text-[14px] text-ink">09c551a78c80</code> — scripted service output,
            real Testnet settlement.
          </p>
          <dl class="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6">
            <div>
              <dt class="label">Setup</dt>
              <dd class="mt-1 text-[15px] font-semibold tabular-nums">20.97 s</dd>
            </div>
            <div>
              <dt class="label">Demo</dt>
              <dd class="mt-1 text-[15px] font-semibold tabular-nums">52.79 s</dd>
            </div>
            <div>
              <dt class="label">Recording length</dt>
              <dd class="mt-1 text-[15px] font-semibold tabular-nums">73.8 s</dd>
            </div>
            <div>
              <dt class="label">Total charged</dt>
              <dd class="mt-1 text-[15px] font-semibold tabular-nums">269,501 stroops</dd>
            </div>
          </dl>
          <p class="mt-5 text-[14px] leading-[1.6] text-muted">
            Buyer 217,443 · provider 31,068 · facilitator 20,990. The close was priced at 29,445
            stroops before any payment and landed at 22,749.
          </p>
        </div>
        <div>
          <div class="card p-3">
            <div id="player" aria-label="Terminal recording of the guided Orbit Testnet demo"></div>
          </div>
          <p class="mt-3 text-[13px] text-dim">
            Recording committed at
            <a
              class="text-muted underline decoration-line underline-offset-4 hover:text-ink"
              href="https://github.com/calpa/orbit/blob/main/docs/evidence/testnet-demo-20261223.cast"
            >docs/evidence/testnet-demo-20261223.cast</a>
            · no secret and no home path appears in it.
          </p>
        </div>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 class="h2">Policy variables</h2>
        <p class="lede">Set on the operator side; the agent loop never holds these keys.</p>
        <ul class="mt-6 divide-y divide-line border-y border-line font-mono text-[13px] text-ink">
          <li v-for="v in policyVars" :key="v" class="py-2.5">{{ v }}</li>
        </ul>
      </div>
      <div>
        <h2 class="h2">Generated by setup:testnet</h2>
        <p class="lede">
          Written to a mode-0600 file outside the checkout. The repository contains names only
          (<code class="font-mono text-[13px]">.env.example</code>), never values.
        </p>
        <ul class="mt-6 grid grid-cols-1 gap-x-6 border-y border-line font-mono text-[13px] text-ink sm:grid-cols-2">
          <li v-for="v in generatedVars" :key="v" class="border-b border-line py-2.5 last:border-b-0">{{ v }}</li>
        </ul>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-14">
      <p class="text-[14px] text-muted">
        The complete run guide lives in the
        <a
          class="font-medium text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/README.md"
        >README</a>
        and
        <a
          class="font-medium text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/docs/judge-pack/judging-notes.md"
        >judging notes</a>.
      </p>
    </div>
  </section>
</template>
