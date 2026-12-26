<script setup lang="ts">
import IconGlyph from "./IconGlyph.vue";
</script>

<template>
  <div class="rounded-2xl border border-white/10 bg-[#071021]/70 p-4">
    <div class="flex flex-col gap-3 sm:grid sm:grid-cols-[0.85fr_auto_1.3fr_auto_0.85fr] sm:items-center">
      <div class="rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.05em] text-night-dim uppercase">
          <IconGlyph name="terminal" class="size-3.5 text-[#bcb6ff]" /> Agent
        </span>
        <p class="mt-1.5 text-[12.5px] font-semibold text-white">Reserve first</p>
        <p class="mt-0.5 font-mono text-[10px] text-[#7d90b2]">100 base units · 20261226</p>
      </div>
      <div class="flow-line mx-1 hidden w-8 sm:block"></div>
      <div class="rounded-xl border border-aqua/35 bg-aqua/[0.08] p-3 shadow-[0_0_40px_rgba(53,231,194,0.08)]">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono text-[10px] tracking-[0.05em] text-aqua uppercase">SpendPolicy.authorize</span>
          <IconGlyph name="shield" class="size-4 text-aqua" />
        </div>
        <p class="mt-1.5 text-[12.5px] font-semibold text-white">Caps · allowlist · stop</p>
        <p class="mt-0.5 font-mono text-[10px] text-[#8fe8d6]">owner signature · day bucket</p>
      </div>
      <div class="flow-line mx-1 hidden w-8 sm:block"></div>
      <div class="rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.05em] text-night-dim uppercase">
          <IconGlyph name="check" class="size-3.5 text-aqua" /> Chain
        </span>
        <p class="mt-1.5 text-[12.5px] font-semibold text-[#c9f8ee]">SUCCESS</p>
        <p class="mt-0.5 font-mono text-[10px] text-[#7d90b2]">tx 21690861…2529</p>
      </div>
    </div>
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 font-mono text-[10.5px] text-[#9fb0cc]">
      <span class="text-aqua">$</span>
      <span>authorize(owner, provider, 1_000_000, 20261226)</span>
      <span class="ml-auto rounded-full border border-white/10 px-2 py-0.5 text-[9.5px] text-[#7d90b2]">
        7 confirmed calls in the live run
      </span>
    </div>
  </div>
</template>
