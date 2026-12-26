<script setup lang="ts">
import IconGlyph from "./IconGlyph.vue";

const rails = [
  { label: "x402 v2", meta: "1 base unit", color: "#938dff" },
  { label: "MPP channel", meta: "4 + 96", color: "#35e7c2" },
  { label: "Soroban escrow", meta: "1 base unit", color: "#ffbe5c" },
];

const rows = [
  {
    icon: "bolt",
    tone: "text-aqua",
    title: "x402 inference",
    meta: "policy ✓ · 21690861",
    hash: "2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529",
    amount: "−1 base unit",
  },
  {
    icon: "globe",
    tone: "text-[#bcb6ff]",
    title: "x402 API call",
    meta: "policy ✓ · ae367960",
    hash: "ae3679602aa852bdee29db876924f506f7a599a6e419fed4b62f127588add893",
    amount: "−1 base unit",
  },
  {
    icon: "layers",
    tone: "text-amber-bright",
    title: "Escrow accept",
    meta: "policy ✓ · 188af4fe",
    hash: "7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3",
    amount: "−1 base unit",
  },
  {
    icon: "rails",
    tone: "text-aqua",
    title: "Channel close",
    meta: "4 vouchers · 2c25ee8d",
    hash: "2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc",
    amount: "+96 base units → buyer",
  },
];
</script>

<template>
  <div class="relative mx-auto w-full max-w-[540px]">
    <!-- Orbital rings -->
    <svg
      class="pointer-events-none absolute -inset-x-24 -inset-y-16 -z-0 h-[calc(100%+8rem)] w-[calc(100%+12rem)] opacity-90"
      viewBox="0 0 720 680"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="orbit-ring-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#938dff" stop-opacity="0.75" />
          <stop offset="0.5" stop-color="#635bff" stop-opacity="0.18" />
          <stop offset="1" stop-color="#35e7c2" stop-opacity="0.65" />
        </linearGradient>
        <radialGradient id="orbit-core" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#938dff" stop-opacity="0.28" />
          <stop offset="1" stop-color="#050916" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="360" cy="340" r="250" fill="url(#orbit-core)" />
      <g class="spin-slow" style="transform-origin: 360px 340px">
        <ellipse cx="360" cy="340" rx="300" ry="118" stroke="url(#orbit-ring-a)" stroke-width="1.3" />
        <circle cx="606" cy="286" r="6" fill="#35e7c2" />
        <circle cx="138" cy="404" r="4" fill="#938dff" />
      </g>
      <g class="spin-slow-reverse" style="transform-origin: 360px 340px">
        <ellipse
          cx="360"
          cy="340"
          rx="330"
          ry="170"
          transform="rotate(32 360 340)"
          stroke="rgba(147,141,255,0.28)"
          stroke-width="1"
          stroke-dasharray="3 9"
        />
        <circle cx="520" cy="122" r="5" fill="#ffbe5c" />
      </g>
      <circle cx="360" cy="340" r="205" stroke="rgba(164,184,255,0.1)" stroke-width="1" />
    </svg>

    <!-- Main mission control card -->
    <div class="glass-dark relative z-10 rounded-[22px] p-4 sm:p-5">
      <div class="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div class="flex items-center gap-2.5">
          <div class="terminal-dots" aria-hidden="true"><span></span><span></span><span></span></div>
          <span class="font-mono text-[11px] tracking-[0.02em] text-[#9fb0cc]">orbit · mission control</span>
        </div>
        <span class="badge badge-dark font-mono text-[10px]">TESTNET LIVE</span>
      </div>

      <div class="mt-4 grid grid-cols-2 gap-2.5">
        <div class="rounded-xl border border-white/10 bg-white/[0.035] p-3.5">
          <div class="flex items-center justify-between">
            <span class="label-light text-[10px]">Daily policy</span>
            <IconGlyph name="shield" class="size-4 text-aqua" />
          </div>
          <p class="mt-2 font-display text-[24px] leading-none font-semibold tracking-[-0.03em] text-white">
            7 <span class="text-[14px] font-medium text-night-dim">/ 100 base units</span>
          </p>
          <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div class="h-full w-[7%] rounded-full bg-gradient-to-r from-[#938dff] to-aqua"></div>
          </div>
          <p class="mt-2 font-mono text-[10px] text-[#7d90b2]">tx cap 1 / 10 · day 20261226</p>
        </div>
        <div class="rounded-xl border border-white/10 bg-white/[0.035] p-3.5">
          <div class="flex items-center justify-between">
            <span class="label-light text-[10px]">Settlement rails</span>
            <IconGlyph name="rails" class="size-4 text-[#bcb6ff]" />
          </div>
          <div class="mt-2.5 space-y-1.5">
            <div
              v-for="rail in rails"
              :key="rail.label"
              class="flex items-center justify-between gap-2 text-[11px] text-[#c6d1e6]"
            >
              <span class="inline-flex items-center gap-1.5">
                <span class="size-1.5 rounded-full" :style="{ backgroundColor: rail.color }"></span>
                {{ rail.label }}
              </span>
              <span class="font-mono text-[10px] text-[#7d90b2]">{{ rail.meta }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-2.5 rounded-xl border border-white/10 bg-[#071021]/70 p-3.5">
        <div class="flex items-center justify-between">
          <span class="label-light text-[10px]">Ledger · 2026-12-27</span>
          <span class="font-mono text-[10px] text-[#7d90b2]">7 lines · 92 transfers</span>
        </div>
        <ul class="mt-2 divide-y divide-white/5">
          <li v-for="row in rows" :key="row.title" class="flex items-center gap-2.5 py-2">
            <span class="flex size-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
              <IconGlyph :name="row.icon" class="size-3.5" :class="row.tone" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[12px] font-medium text-[#e9effa]">{{ row.title }}</span>
              <span class="block truncate font-mono text-[10px] text-[#7487aa]">{{ row.meta }}</span>
            </span>
            <span class="shrink-0 font-mono text-[10.5px] text-[#b9c8e4]">{{ row.amount }}</span>
          </li>
        </ul>
      </div>

      <div
        class="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-300/15 bg-emerald-400/[0.07] px-3.5 py-2.5"
      >
        <span class="flex items-center gap-2 text-[11.5px] font-medium text-[#c9f8ee]">
          <span class="live-dot size-1.5 rounded-full bg-aqua"></span>
          43 / 43 transfers matched
        </span>
        <span class="font-mono text-[10px] text-[#7bf7df]">verify exit 0</span>
      </div>
    </div>

    <!-- Floating evidence cards -->
    <div
      class="glass-dark float-slower absolute -top-7 -right-3 z-20 hidden w-[196px] rounded-2xl p-3.5 lg:block"
    >
      <div class="flex items-center gap-2">
        <span class="flex size-7 items-center justify-center rounded-lg bg-[#938dff]/18 text-[#c7c3ff]">
          <IconGlyph name="proof" class="size-4" />
        </span>
        <span class="font-mono text-[10px] tracking-[0.04em] text-[#9fb0cc] uppercase">Noir UltraHonk</span>
      </div>
      <p class="mt-2 text-[12.5px] font-semibold text-white">Proof verified on chain</p>
      <p class="mt-0.5 font-mono text-[10px] text-[#7d90b2]">flavour 1 · 0d595a23…240d</p>
    </div>

    <div
      class="glass-dark float-slow absolute -right-5 -bottom-8 z-20 hidden w-[192px] rounded-2xl p-3.5 lg:block"
    >
      <div class="flex items-center gap-2">
        <span class="flex size-7 items-center justify-center rounded-lg bg-amber-bright/15 text-amber-bright">
          <IconGlyph name="vault" class="size-4" />
        </span>
        <span class="font-mono text-[10px] tracking-[0.04em] text-[#9fb0cc] uppercase">PolicyVault</span>
      </div>
      <p class="mt-2 text-[12.5px] font-semibold text-white">0.0005 USDC custody</p>
      <p class="mt-0.5 font-mono text-[10px] text-[#7d90b2]">OpenZeppelin v0.8.0</p>
    </div>
  </div>
</template>
