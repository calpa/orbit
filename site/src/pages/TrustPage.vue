<script setup lang="ts">
import { usePageMotion } from "../lib/motion";
import { CONTRACT_ID, explorerContract, short } from "../data/evidence";

usePageMotion();

const assets = [
  {
    code: "XLM",
    tag: "Native SAC",
    contract: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    role: "Fees · guided default · voucher channel",
    why: "No issuer or trustline; Friendbot funds it; smallest unit makes per-token pricing cheap.",
  },
  {
    code: "USDC",
    tag: "SEP-41 SAC",
    contract: "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
    role: "Enterprise settlement · setup --asset usdc",
    why: "Default asset of x402 on Stellar; same SEP-41 interface as Mainnet USDC.",
  },
];

const contracts = [
  {
    name: "task-escrow",
    tag: "Deployed Testnet",
    body: `Fund → deliver → accept with explicit refunds. Deadlines, roles and single-use ids are checked before any move; failed token transfers roll back state and event. ${short(CONTRACT_ID)}.`,
    limit: "Buyer acceptance required; no provider-side claim after delivery. No TTL extension.",
  },
  {
    name: "spend-policy",
    tag: "Deployed Testnet · wired",
    body: "Owner-auth per-tx cap, daily cap with rollover, allowlist and emergency stop. Every payment confirms authorize() on chain before signing when ORBIT_SPEND_POLICY is set.",
    limit: "Holds no funds; the owner key signs each authorize.",
  },
  {
    name: "policy-vault",
    tag: "Deployed · OpenZeppelin v0.8.0",
    body: "SEP-41 custody vault on OpenZeppelin Ownable + Pausable, deployed on Testnet and exercised deposit → pay → withdraw. Owner controls policy, operator rotation, pause and withdraw; the operator key can only pay allowlisted providers inside caps.",
    limit: "Not upgradeable; compatibility build not independently audited; fee-on-transfer tokens unsupported.",
  },
  {
    name: "One-way MPP channel",
    tag: "Upstream pinned",
    body: "Cumulative vouchers settled by one close, with refund windows and buyer reclaim. Deployed fresh from a pinned upstream commit.",
    limit: "Upstream contract is unaudited and unmodified.",
  },
];

const authorities = [
  {
    name: "OpenZeppelin Stellar Contracts v0.8.0",
    detail: "Audited Ownable and Pausable building blocks (v0.8.0 audit Oct 2026). The audit covers the library, not Orbit.",
    href: "https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits",
    label: "OpenZeppelin audits ↗",
  },
  {
    name: "stellar.expert Explorer API",
    detail: "Independent keyless Testnet index. pnpm witness reads creator, wasm hash, invocations, events and errors.",
    href: "https://stellar.expert/explorer/testnet",
    label: "stellar.expert ↗",
  },
  {
    name: "Soroban Verifier · SEP-58",
    detail: "Sandboxed rebuild-and-compare source verification for deployed Wasm, pinned by SHA-256. No verified source record has been published for Orbit yet.",
    href: "https://sv.blocksmith.co",
    label: "Soroban Verifier ↗",
  },
  {
    name: "Noir UltraHonk on Soroban",
    detail: "Deployed rs-soroban-ultrahonk verifier with UltraKeccakZKFlavor (flavour 1) accepted a proof on Testnet. The sample covers four synthetic receipts and hides the witness.",
    href: "https://github.com/NethermindEth/rs-soroban-ultrahonk",
    label: "rs-soroban-ultrahonk ↗",
  },
];

const controls = [
  "Reserve before signing — caps and allowlist checked before any signature.",
  "On-chain SpendPolicy authorize confirmed before x402, voucher and escrow payments.",
  "Unique proof refs and conflicting-replay rejection in one transactional ledger.",
  "SHA-256 audit export chain with optional Stellar memo anchor; drafts excluded.",
  "Typed MCP tools only — no arbitrary shell, no secret output.",
  "Keys outside the checkout (0600); secret-shaped scan in every verify.",
];

const limits = [
  "Testnet only — no Mainnet deployment or production custody.",
  "No third-party audit of Orbit's own contracts; upstream channel unaudited; OpenZeppelin compatibility build not independently audited.",
  "Guided service output is scripted; pnpm demo is fully simulated.",
  "Contracts do not extend storage TTL; Testnet-only limitation.",
  "ZK sample proves four synthetic receipts; no settlement or completeness proof. No Soroban Verifier record published.",
];
</script>

<template>
  <section class="page pt-14 pb-16 sm:pt-20">
    <span class="eyebrow">Trust &amp; security</span>
    <h1 class="mt-5 max-w-[18ch] text-[34px] leading-[1.08] font-bold tracking-[-0.03em] sm:text-[44px]">
      Trust, made checkable.
    </h1>
    <p class="mt-5 max-w-[54ch] text-[17px] leading-[1.6] text-muted">
      Caps in the client and on chain, audited OpenZeppelin blocks, and independent verification
      instead of self-attestation alone.
    </p>
    <div class="mt-7 flex flex-wrap gap-4 text-[14px] font-semibold">
      <a class="text-brand hover:text-brand-deep" href="https://github.com/calpa/orbit/blob/main/docs/security.md">
        Security &amp; trust model ↗
      </a>
      <a class="text-brand hover:text-brand-deep" href="https://github.com/calpa/orbit/blob/main/docs/verification.md">
        How to verify ↗
      </a>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">SEP-41, not ERC-20</h2>
      <p class="lede">
        Stellar tokens implement SEP-41; classic XLM and USDC use a Stellar Asset Contract. Orbit
        contracts accept any token address.
      </p>
      <div class="mt-10 grid gap-4 md:grid-cols-2">
        <article v-for="item in assets" :key="item.code" class="card p-6">
          <div class="flex items-baseline justify-between gap-4">
            <h3 class="text-[18px] font-semibold">{{ item.code }}</h3>
            <span class="badge badge-brand">{{ item.tag }}</span>
          </div>
          <p class="mt-3 text-[14px] text-muted">
            <span class="font-medium text-ink">{{ item.role }}</span>
          </p>
          <p class="mt-1.5 text-[13.5px] leading-[1.55] text-muted">{{ item.why }}</p>
          <p class="mt-4 font-mono text-[11px] break-all text-dim">{{ item.contract }}</p>
        </article>
      </div>
      <p class="mt-4 text-[13px] text-dim">
        Fees are always XLM stroops, separate from principal caps; amounts are atomic i128 (7 decimals).
      </p>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Contracts</h2>
      <p class="lede">Every money-moving claim maps to a file in contracts/.</p>
      <div class="mt-10 grid gap-4 md:grid-cols-2">
        <article v-for="item in contracts" :key="item.name" class="card p-6">
          <span class="badge badge-brand">{{ item.tag }}</span>
          <h3 class="mt-3 text-[17px] font-semibold">{{ item.name }}</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">{{ item.body }}</p>
          <p class="mt-3 border-t border-line pt-3 text-[13px] leading-[1.5] text-dim">
            <span class="font-medium text-muted">Limit:</span> {{ item.limit }}
          </p>
        </article>
      </div>
      <div
        class="mt-6 flex flex-col gap-3 rounded-[12px] border border-line bg-surface px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p class="label">Escrow contract</p>
          <p class="mt-1 font-mono text-[12px] break-all text-ink">{{ CONTRACT_ID }}</p>
        </div>
        <a
          class="shrink-0 text-[14px] font-semibold text-brand hover:text-brand-deep"
          :href="explorerContract(CONTRACT_ID)"
        >stellar.expert ↗</a>
      </div>
    </div>
  </section>

  <section class="border-t border-line bg-surface">
    <div class="page py-16 sm:py-20">
      <h2 class="h2">Independent authorities</h2>
      <p class="lede">Audited libraries, a second chain index and source rebuild checks.</p>
      <div class="mt-10 grid gap-4 sm:grid-cols-2">
        <article v-for="item in authorities" :key="item.name" class="card p-6">
          <h3 class="text-[16px] font-semibold">{{ item.name }}</h3>
          <p class="mt-2 text-[14px] leading-[1.55] text-muted">{{ item.detail }}</p>
          <a
            class="mt-4 inline-block text-[13.5px] font-semibold text-brand hover:text-brand-deep"
            :href="item.href"
          >{{ item.label }}</a>
        </article>
      </div>
    </div>
  </section>

  <section class="border-t border-line">
    <div class="page grid gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 class="h2">Controls we implement</h2>
        <ul class="mt-6 space-y-3 text-[14.5px] leading-[1.55] text-muted">
          <li v-for="item in controls" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-accent"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2 class="h2">Limits and non-claims</h2>
        <ul class="mt-6 space-y-3 text-[14.5px] leading-[1.55] text-muted">
          <li v-for="item in limits" :key="item" class="flex gap-3">
            <span class="mt-2 size-1.5 shrink-0 rounded-full bg-accent-warn"></span>
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
