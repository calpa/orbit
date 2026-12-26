<script setup lang="ts">
import { VERIFY_RESULT } from "../data/evidence";
</script>

<template>
  <footer class="dark-band border-t border-white/10">
    <div class="hero-mesh opacity-70" aria-hidden="true"></div>
    <div class="hero-grid opacity-30" aria-hidden="true"></div>
    <div class="page relative py-12 sm:py-14">
      <div class="grid gap-10 lg:grid-cols-[1.35fr_.65fr_.65fr_.65fr]">
        <div>
          <p class="flex items-center gap-2 font-display text-[19px] font-bold tracking-[-0.03em] text-white">
            <span class="inline-block size-2.5 rounded-full bg-aqua"></span> Orbit
          </p>
          <p class="mt-3 max-w-[34ch] text-[13.5px] leading-[1.6] text-night-muted">
            Open-source CLI and SDK that makes autonomous agent spending verifiable on Stellar.
          </p>
          <p class="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] text-[#8fa1bd]">
            <span class="live-dot size-1.5 rounded-full bg-accent-warn"></span>
            Testnet only · not audited · not Mainnet
          </p>
        </div>
        <div>
          <p class="label-light">Product</p>
          <ul class="mt-3 space-y-2 text-[13.5px] text-night-muted">
            <li><a class="transition-colors hover:text-white" href="/architecture">Architecture</a></li>
            <li><a class="transition-colors hover:text-white" href="/run">Run the demo</a></li>
            <li><a class="transition-colors hover:text-white" href="/evidence">Evidence</a></li>
            <li><a class="transition-colors hover:text-white" href="/trust">Trust model</a></li>
            <li><a class="transition-colors hover:text-white" href="/progress">Build log</a></li>
          </ul>
        </div>
        <div>
          <p class="label-light">Docs</p>
          <ul class="mt-3 space-y-2 text-[13.5px] text-night-muted">
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/README.md">README</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/security.md">Security</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/verification.md">Verification</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/zk.md">Noir ZK</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/mcp.md">MCP</a></li>
          </ul>
        </div>
        <div>
          <p class="label-light">Repository</p>
          <ul class="mt-3 space-y-2 text-[13.5px] text-night-muted">
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit">GitHub ↗</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/pull/7">PR #7 ↗</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/decisions/">14 ADRs ↗</a></li>
            <li><a class="transition-colors hover:text-white" href="https://github.com/calpa/orbit/blob/main/LICENSE">MIT License ↗</a></li>
          </ul>
        </div>
      </div>
      <div class="mt-10 flex flex-col gap-3 border-t border-white/10 pt-5 text-[12px] text-night-dim sm:flex-row sm:items-center sm:justify-between">
        <p>Built for Stellar Hacks: Full Orbit (2026). Evidence is re-computable from the repository.</p>
        <p class="font-mono">
          TESTNET ONLY · MIT · {{ VERIFY_RESULT.verified }} / {{ VERIFY_RESULT.totalRecorded }} VERIFIED
        </p>
      </div>
    </div>
  </footer>
</template>
