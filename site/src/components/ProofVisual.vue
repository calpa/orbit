<script setup lang="ts">
import IconGlyph from "./IconGlyph.vue";
</script>

<template>
  <div class="relative overflow-hidden rounded-2xl border border-[#c5f3e9] bg-white/85 p-4 shadow-sm">
    <svg class="pointer-events-none absolute -top-14 -right-14 size-44 opacity-80" viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <circle cx="80" cy="80" r="62" stroke="rgba(0,135,108,0.22)" stroke-width="1" />
      <circle cx="80" cy="80" r="46" stroke="rgba(0,135,108,0.18)" stroke-width="1" stroke-dasharray="3 6" />
      <circle cx="80" cy="80" r="30" stroke="rgba(99,91,255,0.28)" stroke-width="1" />
      <circle cx="80" cy="18" r="4" fill="#00a88a" />
      <circle cx="126" cy="110" r="3" fill="#635bff" />
    </svg>
    <div class="relative flex items-start justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="flex size-9 items-center justify-center rounded-xl border border-[#c5f3e9] bg-accent-soft text-accent-deep">
          <IconGlyph name="proof" class="size-5" />
        </span>
        <div>
          <p class="text-[13px] font-semibold text-ink">Proof verified</p>
          <p class="font-mono text-[10px] text-dim">rs-soroban-ultrahonk</p>
        </div>
      </div>
      <span class="badge badge-brand font-mono text-[10px]">FLAVOUR 1 · ZK</span>
    </div>
    <dl class="relative mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 font-mono text-[10px]">
      <div>
        <dt class="text-dim">tx_cap</dt>
        <dd class="mt-0.5 text-ink">400000</dd>
      </div>
      <div>
        <dt class="text-dim">day_cap</dt>
        <dd class="mt-0.5 text-ink">1000000</dd>
      </div>
      <div class="col-span-2">
        <dt class="text-dim">allowlist_root</dt>
        <dd class="mt-0.5 truncate text-brand-deep">0x564fd719…ccffc2</dd>
      </div>
      <div class="col-span-2">
        <dt class="text-dim">receipts_commitment</dt>
        <dd class="mt-0.5 truncate text-brand-deep">0xc8ca8a4f…91434c</dd>
      </div>
    </dl>
    <p class="relative mt-3 font-mono text-[10px] text-dim">
      tx 0d595a23…240d · 4 synthetic receipts · witness hidden
    </p>
  </div>
</template>
