<script setup lang="ts">
import { VERIFY_RESULT } from "../data/evidence";
</script>

<template>
  <aside class="card">
    <div class="flex items-center justify-between border-b border-line px-5 py-3.5">
      <span class="font-mono text-[13px] font-medium text-ink">pnpm verify</span>
      <span class="rounded-full bg-tint px-2.5 py-0.5 text-[12px] font-medium text-brand-deep">
        Testnet
      </span>
    </div>
    <ul class="divide-y divide-line text-[14px]">
      <li class="flex items-center justify-between gap-4 px-5 py-3.5">
        <span class="text-muted">
          Types · Biome · <span data-count="160">{{ VERIFY_RESULT.tests }}</span> tests
        </span>
        <span class="font-medium text-ink tabular-nums">pass</span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3.5">
        <span class="text-muted">Rust contract tests</span>
        <span class="font-medium text-ink tabular-nums">pass</span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3.5">
        <span class="text-muted">Recorded Testnet txs verified</span>
        <span class="font-medium text-ink tabular-nums" data-count="32">
          {{ VERIFY_RESULT.verified }}
        </span>
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-3.5">
        <span class="text-muted">Expected transfers in window</span>
        <span class="font-medium text-ink tabular-nums">{{ VERIFY_RESULT.transfersInWindow }}</span>
      </li>
    </ul>
    <p class="border-t border-line px-5 py-3.5 text-[12px] leading-relaxed text-dim">
      Checked {{ VERIFY_RESULT.date }}. Hashes older than the public Soroban RPC's ~7-day retention
      window are counted separately and remain visible on stellar.expert.
    </p>
  </aside>
</template>
