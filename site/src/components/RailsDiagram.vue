<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { gsap } from "gsap";
import IconGlyph from "./IconGlyph.vue";

const root = ref<HTMLDivElement | null>(null);
let ctx: gsap.Context | undefined;

const lanes = [
  {
    key: "x402",
    label: "x402 v2 · exact",
    sub: "one-shot inference / API",
    icon: "bolt",
    amount: "1 base unit",
    color: "#635bff",
    dur: 2.4,
    delay: 0,
  },
  {
    key: "mpp",
    label: "MPP channel",
    sub: "4 vouchers → one close",
    icon: "pulse",
    amount: "4 + 96 base units",
    color: "#00a88a",
    dur: 3.2,
    delay: 0.4,
  },
  {
    key: "escrow",
    label: "Soroban escrow",
    sub: "fund → deliver → accept",
    icon: "layers",
    amount: "1 base unit",
    color: "#d98300",
    dur: 2.8,
    delay: 0.8,
  },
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
    class="light-grid grid grid-cols-1 gap-3 rounded-2xl border border-line bg-bg/70 p-3.5 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,2.2fr)_minmax(0,0.8fr)] sm:items-center sm:p-4"
  >
    <div class="rounded-xl border border-line bg-surface p-3.5 shadow-sm">
      <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.06em] text-dim uppercase">
        <IconGlyph name="terminal" class="size-3.5 text-brand" /> Buyer
      </span>
      <p class="mt-1.5 text-[14px] font-semibold">Orbit CLI / SDK</p>
      <p class="mt-1 text-[12px] leading-[1.5] text-muted">Reserves before signing.</p>
      <span class="mt-3 inline-flex rounded-full bg-tint px-2 py-0.5 font-mono text-[10px] font-medium text-brand-deep">
        local ledger · v5
      </span>
    </div>

    <div class="space-y-2">
      <div v-for="lane in lanes" :key="lane.key" class="rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            class="flex size-7 shrink-0 items-center justify-center rounded-lg"
            :style="{ backgroundColor: `${lane.color}18`, color: lane.color }"
          >
            <IconGlyph :name="lane.icon" class="size-4" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[12.5px] font-semibold leading-tight">{{ lane.label }}</span>
            <span class="block font-mono text-[10px] text-dim">{{ lane.sub }}</span>
          </span>
          <span class="font-mono text-[10px] font-medium text-muted">{{ lane.amount }}</span>
        </div>
        <div class="relative mt-2 h-[5px] rounded-full bg-line/70">
          <span
            :data-lane-dot="lane.key"
            class="absolute top-1/2 left-0 -mt-[4px] h-[8px] w-[8px] rounded-full opacity-0"
            :style="{ backgroundColor: lane.color, boxShadow: `0 0 12px ${lane.color}` }"
          ></span>
        </div>
      </div>
    </div>

    <div class="rounded-xl border border-line bg-surface p-3.5 shadow-sm">
      <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.06em] text-dim uppercase">
        <IconGlyph name="check" class="size-3.5 text-accent-deep" /> Settled
      </span>
      <p class="mt-1.5 text-[14px] font-semibold">Provider + receipt</p>
      <p class="mt-1 text-[12px] leading-[1.5] text-muted">Checked against public events.</p>
      <span class="mt-3 inline-flex rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-medium text-accent-deep">
        43 / 43 matched
      </span>
    </div>
  </div>
</template>
