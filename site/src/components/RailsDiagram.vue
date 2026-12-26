<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { gsap } from "gsap";

const root = ref<HTMLDivElement | null>(null);
let ctx: gsap.Context | undefined;

const lanes = [
  { key: "x402", label: "x402 v2 · exact", sub: "one-shot inference / API", dur: 2.4, delay: 0 },
  { key: "mpp", label: "MPP channel · vouchers", sub: "per-delta vouchers → one close", dur: 3.2, delay: 0.4 },
  { key: "escrow", label: "Soroban escrow", sub: "fund → deliver → accept", dur: 2.8, delay: 0.8 },
];

onMounted(() => {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const scope = root.value;
  if (!scope) return;

  ctx = gsap.context(() => {
    lanes.forEach((lane) => {
      const dot = scope.querySelector<HTMLElement>(`[data-lane-dot="${lane.key}"]`);
      if (!dot) return;
      const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.6, delay: lane.delay });
      tl.set(dot, { left: "0%", xPercent: 0, opacity: 0 })
        .to(dot, { opacity: 1, duration: 0.15 })
        .to(dot, { left: "100%", xPercent: -100, duration: lane.dur, ease: "power1.inOut" })
        .to(dot, { opacity: 0, duration: 0.2 });
    });
  }, scope);
});

onBeforeUnmount(() => {
  ctx?.revert();
  ctx = undefined;
});
</script>

<template>
  <div
    ref="root"
    class="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)_minmax(0,0.9fr)] sm:items-center"
  >
    <div class="card h-full p-4">
      <p class="label">Buyer side</p>
      <p class="mt-1.5 text-[15px] font-semibold">Orbit CLI / SDK</p>
      <p class="mt-1 text-[13px] leading-[1.55] text-muted">
        SQLite ledger reserves principal before signing and records the receipt.
      </p>
    </div>

    <div class="space-y-3">
      <div v-for="lane in lanes" :key="lane.key" class="card px-4 py-3">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <span class="text-[13px] font-semibold">{{ lane.label }}</span>
          <span class="font-mono text-[11px] text-dim">{{ lane.sub }}</span>
        </div>
        <div class="relative mt-2.5 h-[7px]">
          <div class="absolute top-1/2 h-px w-full -translate-y-1/2 bg-line"></div>
          <span
            :data-lane-dot="lane.key"
            class="absolute top-1/2 left-0 -mt-[4px] h-[8px] w-[8px] rounded-full bg-brand opacity-0"
          ></span>
        </div>
      </div>
    </div>

    <div class="card h-full p-4">
      <p class="label">Provider + receipt</p>
      <p class="mt-1.5 text-[15px] font-semibold">Stellar settlement</p>
      <p class="mt-1 text-[13px] leading-[1.55] text-muted">
        Confirmed on Testnet; the receipt reconciles against public transfer events.
      </p>
    </div>
  </div>
</template>
