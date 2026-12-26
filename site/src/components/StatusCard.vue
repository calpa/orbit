<script setup lang="ts">
import { VERIFY_RESULT } from "../data/evidence";
</script>

<template>
  <aside class="card overflow-hidden">
    <div class="flex items-center justify-between border-b border-line px-5 py-4">
      <span class="font-mono text-[13px] font-medium text-ink">pnpm verify</span>
      <span class="badge badge-success">
        <span class="live-dot inline-block size-1.5 rounded-full bg-accent"></span>
        Testnet
      </span>
    </div>
    <ul class="divide-y divide-line text-[14px]">
      <li class="flex items-center justify-between gap-4 px-5 py-3">
        <span class="text-muted">
          Types · Biome · <span :data-count="VERIFY_RESULT.tests">{{ VERIFY_RESULT.tests }}</span> tests
        </span>
        <span class="flex items-center gap-1.5 font-medium text-ink tabular-nums">
          <span class="text-accent-deep">✓</span> pass
        </span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3">
        <span class="text-muted">Rust tests · {{ VERIFY_RESULT.rustTests }}</span>
        <span class="flex items-center gap-1.5 font-medium text-ink tabular-nums">
          <span class="text-accent-deep">✓</span> pass
        </span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3">
        <span class="text-muted">Recorded Testnet txs verified</span>
        <span class="font-semibold text-ink tabular-nums" :data-count="VERIFY_RESULT.verified">
          {{ VERIFY_RESULT.verified }}
        </span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3">
        <span class="text-muted">Transfers matched in window</span>
        <span class="font-semibold text-ink tabular-nums">{{ VERIFY_RESULT.transfersInWindow }}</span>
      </li>
    </ul>
    <p class="border-t border-line bg-bg/60 px-5 py-3 text-[12px] leading-relaxed text-dim">
      Checked {{ VERIFY_RESULT.date }} · ~7-day Soroban RPC window
    </p>
  </aside>
</template>
