<script setup lang="ts">
import IconGlyph from "./IconGlyph.vue";

const blocks = [
  { n: "01", label: "Genesis", hash: "orbit-audit-v1", caption: "sha256(asset)", tone: "border-white/10 bg-white/[0.04]" },
  { n: "02", label: "Entry #28", hash: "e54d2575…9be838", caption: "prev + canonical JSON", tone: "border-white/10 bg-white/[0.04]" },
  { n: "03", label: "Testnet anchor", hash: "97ff2e35…fde68ea", caption: "ManageData · verified", tone: "border-[#938dff]/45 bg-[#938dff]/15" },
];
</script>

<template>
  <div class="rounded-2xl border border-line bg-white/75 p-4">
    <div class="flex flex-col gap-2 sm:flex-row sm:items-stretch">
      <template v-for="(block, i) in blocks" :key="block.n">
        <div class="flex-1 rounded-xl border p-3" :class="block.tone">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-[10px] font-medium text-brand-deep">{{ block.n }}</span>
            <IconGlyph
              :name="i === 2 ? 'lock' : 'audit'"
              class="size-3.5"
              :class="i === 2 ? 'text-brand-deep' : 'text-dim'"
            />
          </div>
          <p class="mt-1.5 text-[12px] font-semibold text-ink">{{ block.label }}</p>
          <p class="mt-0.5 truncate font-mono text-[10px] text-muted">{{ block.hash }}</p>
          <p class="mt-1 font-mono text-[9.5px] text-dim">{{ block.caption }}</p>
        </div>
        <div v-if="i < blocks.length - 1" class="hidden items-center sm:flex" aria-hidden="true">
          <span class="h-px w-4 bg-line-strong"></span>
        </div>
      </template>
    </div>
    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 font-mono text-[10px] text-muted">
      <span>28 entries · 7 lines · 7 policy checks · SHA-256 chain</span>
      <span class="font-semibold text-brand-deep">--verify --anchor → ok: true</span>
    </div>
  </div>
</template>
