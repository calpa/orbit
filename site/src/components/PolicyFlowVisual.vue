<script setup lang="ts">
import IconGlyph from "./IconGlyph.vue";
</script>

<template>
  <div class="rounded-2xl border border-line bg-white/80 p-4 shadow-sm">
    <div class="flex flex-col gap-3 sm:grid sm:grid-cols-[0.85fr_auto_1.3fr_auto_0.85fr] sm:items-center">
      <div class="rounded-xl border border-line bg-bg/70 p-3">
        <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.05em] text-dim uppercase">
          <IconGlyph name="terminal" class="size-3.5 text-brand-deep" /> Agent
        </span>
        <p class="mt-1.5 text-[12.5px] font-semibold text-ink">Reserve first</p>
        <p class="mt-0.5 font-mono text-[10px] text-dim">1 base unit · 20261226</p>
      </div>
      <div class="flow-line mx-1 hidden w-8 sm:block"></div>
      <div class="rounded-xl border border-[#cfcaff] bg-tint p-3 shadow-[0_10px_30px_rgba(99,91,255,0.08)]">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono text-[10px] tracking-[0.05em] text-brand-deep uppercase">SpendPolicy.authorize</span>
          <IconGlyph name="shield" class="size-4 text-brand-deep" />
        </div>
        <p class="mt-1.5 text-[12.5px] font-semibold text-ink">Caps · allowlist · stop</p>
        <p class="mt-0.5 font-mono text-[10px] text-brand-deep">owner signature · day bucket</p>
      </div>
      <div class="flow-line mx-1 hidden w-8 sm:block"></div>
      <div class="rounded-xl border border-[#c5f3e9] bg-accent-soft p-3">
        <span class="flex items-center gap-2 font-mono text-[10px] tracking-[0.05em] text-dim uppercase">
          <IconGlyph name="check" class="size-3.5 text-accent-deep" /> Chain
        </span>
        <p class="mt-1.5 text-[12.5px] font-semibold text-accent-deep">SUCCESS</p>
        <p class="mt-0.5 font-mono text-[10px] text-dim">tx 21690861…2529</p>
      </div>
    </div>
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 font-mono text-[10.5px] text-muted">
      <span class="text-brand-deep">$</span>
      <span>authorize(owner, provider, 1, 20261226)</span>
      <span class="ml-auto rounded-full border border-line bg-white px-2 py-0.5 text-[9.5px] text-dim">
        7 confirmed calls in the live run
      </span>
    </div>
  </div>
</template>
