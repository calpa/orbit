<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import IconGlyph from "../components/IconGlyph.vue";
import PageHero from "../components/PageHero.vue";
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
    theme: "solarized-light",
    fit: "width",
  });
});

onBeforeUnmount(() => {
  player?.dispose?.();
  player = null;
});

const prereqs = [
  "Node.js 24.x and pnpm 12.29.0 via Corepack",
  "Network access to Stellar Testnet (Friendbot, Horizon, Soroban RPC)",
  "Stellar CLI 30.1.0 and Rust 1.100.1 with wasm32v1-none for the live path and full verify",
  "No Rust? pnpm verify:ts runs the TypeScript gate and secret audit",
];

const steps = [
  {
    n: "01",
    icon: "terminal",
    title: "Install and simulate",
    body: "Keyless, no network after install. Runs the ledger and budget lifecycle with simulated proofs.",
    cmd: "corepack enable\npnpm install --frozen-lockfile\npnpm demo",
  },
  {
    n: "02",
    icon: "rocket",
    title: "Guided Testnet demo",
    body: "Fresh keys, USDC trustlines and DEX path payment, pinned channel, SpendPolicy deployment; real x402, MPP and escrow settlement.",
    cmd: "pnpm setup:testnet --asset usdc\npnpm demo:testnet",
  },
  {
    n: "03",
    icon: "shield",
    title: "Verify and inspect",
    body: "Typecheck, Biome, Vitest, Rust tests, secret audit and keyless Testnet verification; witness contracts on stellar.expert and export a tamper-evident audit bundle.",
    cmd: "pnpm verify\npnpm witness\npnpm audit:export --out audit.json",
  },
  {
    n: "04",
    icon: "server",
    title: "Real-model backend (optional)",
    body: "Route the guided demo to an OpenAI-compatible /v1 server instead of the scripted backend. Tested only with local MLX Qwen3-0.6B.",
    cmd: "pnpm demo:testnet --backend http://localhost:8080",
  },
];

const policyVars = [
  "ORBIT_TX_CAP",
  "ORBIT_DAY_CAP",
  "ORBIT_PROVIDERS",
  "ORBIT_STOP",
  "ORBIT_SPEND_POLICY",
];

const generatedVars = [
  "ORBIT_SECRET_KEY",
  "ORBIT_PROVIDER_SECRET",
  "ORBIT_MPP_SECRET",
  "ORBIT_COMMITMENT_SECRET",
  "ORBIT_CHANNEL",
  "ORBIT_ESCROW",
  "ORBIT_SPEND_POLICY",
  "ORBIT_DB",
];
</script>

<template>
  <PageHero
    eyebrow="Run"
    index="02"
    title="Run it"
    accent="yourself."
    lede="Every command runs from the repository root. Start keyless, then try the guided Testnet path."
  />

  <section class="bg-bg">
    <div class="page py-14 sm:py-16">
      <div class="card p-6">
        <h2 class="flex items-center gap-2 text-[15.5px] font-semibold">
          <IconGlyph name="list" class="size-4 text-brand-deep" />Prerequisites
        </h2>
        <ul class="mt-4 grid gap-2 text-[14px] leading-[1.55] text-muted sm:grid-cols-2">
          <li v-for="item in prereqs" :key="item" class="flex gap-2">
            <span class="text-accent-deep">✓</span><span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <article v-for="step in steps" :key="step.n" class="tile p-6">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph :name="step.icon" class="size-5" /></span>
            <span class="font-mono text-[12px] font-medium text-brand">{{ step.n }}</span>
          </div>
          <h2 class="mt-4 text-[16px] font-semibold">{{ step.title }}</h2>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">{{ step.body }}</p>
          <pre class="code-block"><code>{{ step.cmd }}</code></pre>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <div class="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-14">
        <div>
          <div class="flex items-center gap-3">
            <span class="icon-tile shrink-0"><IconGlyph name="circle-play" class="size-5" /></span>
            <h2 class="h2">Replay: 2026-12-23 run</h2>
          </div>
          <p class="lede">
            Guided run from main <code class="font-mono text-[13px] text-ink">09c551a78c80</code> —
            scripted output, real settlement.
          </p>
          <dl class="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6">
            <div>
              <dt class="label">Setup</dt>
              <dd class="mt-1 text-[18px] font-semibold tabular-nums">20.97 s</dd>
            </div>
            <div>
              <dt class="label">Demo</dt>
              <dd class="mt-1 text-[18px] font-semibold tabular-nums">52.79 s</dd>
            </div>
            <div>
              <dt class="label">Recording</dt>
              <dd class="mt-1 text-[18px] font-semibold tabular-nums">73.8 s</dd>
            </div>
            <div>
              <dt class="label">Charged</dt>
              <dd class="mt-1 text-[18px] font-semibold tabular-nums">269,501 stroops</dd>
            </div>
          </dl>
          <p class="mt-4 text-[13.5px] leading-[1.55] text-muted">
            Buyer 217,443 · provider 31,068 · facilitator 20,990. Close priced at 29,445 stroops,
            landed at 22,749.
          </p>
        </div>
        <div>
          <div class="card p-3">
            <div id="player" aria-label="Terminal recording of the guided Orbit Testnet demo"></div>
          </div>
          <p class="mt-3 text-[12.5px] text-dim">
            Committed at
            <a
              class="text-muted underline decoration-line underline-offset-4 hover:text-ink"
              href="https://github.com/calpa/orbit/blob/main/docs/evidence/testnet-demo-20261223.cast"
            >docs/evidence/testnet-demo-20261223.cast</a>
            · no secret or home path appears in it.
          </p>
        </div>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <div class="flex items-center gap-3">
          <span class="icon-tile shrink-0"><IconGlyph name="key" class="size-5" /></span>
          <h2 class="h2">Policy variables</h2>
        </div>
        <p class="lede">Operator-side limits; the agent loop never holds these keys.</p>
        <ul class="mt-6 divide-y divide-line rounded-[12px] border border-line bg-surface px-4 font-mono text-[12.5px] text-ink">
          <li v-for="v in policyVars" :key="v" class="py-2.5">{{ v }}</li>
        </ul>
      </div>
      <div>
        <div class="flex items-center gap-3">
          <span class="icon-tile shrink-0"><IconGlyph name="files" class="size-5" /></span>
          <h2 class="h2">Generated by setup:testnet</h2>
        </div>
        <p class="lede">
          Written to a mode-0600 file outside the checkout. Names only in the repo.
        </p>
        <ul class="mt-6 grid grid-cols-1 gap-x-6 rounded-[12px] border border-line bg-surface px-4 font-mono text-[12.5px] text-ink sm:grid-cols-2">
          <li v-for="v in generatedVars" :key="v" class="border-b border-line py-2.5 last:border-b-0">{{ v }}</li>
        </ul>
      </div>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-12">
      <p class="text-[14px] text-muted">
        Full run guide in the
        <a
          class="font-semibold text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/README.md"
        >README</a>
        and
        <a
          class="font-semibold text-brand hover:text-brand-deep"
          href="https://github.com/calpa/orbit/blob/main/docs/judge-pack/judging-notes.md"
        >judging notes</a>.
      </p>
    </div>
  </section>
</template>
