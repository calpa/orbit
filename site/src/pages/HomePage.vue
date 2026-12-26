<script setup lang="ts">
import { RouterLink } from "vue-router";
import AuditChainVisual from "../components/AuditChainVisual.vue";
import HeroConsole from "../components/HeroConsole.vue";
import IconGlyph from "../components/IconGlyph.vue";
import PolicyFlowVisual from "../components/PolicyFlowVisual.vue";
import ProofVisual from "../components/ProofVisual.vue";
import RailsDiagram from "../components/RailsDiagram.vue";
import TerminalWindow from "../components/TerminalWindow.vue";
import TxTicker from "../components/TxTicker.vue";
import { VERIFY_RESULT } from "../data/evidence";
import { usePageMotion } from "../lib/motion";

usePageMotion();

const highlights = [
  "27 new enterprise Testnet txs",
  "4 deployed contracts",
  "USDC · SpendPolicy · PolicyVault",
  "Noir UltraHonk verified",
];

const authorities = [
  "Stellar Testnet",
  "x402 v2",
  "OpenZeppelin",
  "Noir UltraHonk",
  "MCP",
  "stellar.expert",
];

const stats = [
  {
    display: `${VERIFY_RESULT.verified} / ${VERIFY_RESULT.totalRecorded}`,
    label: "Testnet txs verified in window",
    detail: `${VERIFY_RESULT.transfersInWindow} transfers matched · ${VERIFY_RESULT.outside} outside window checked on Horizon`,
    color: "bg-[#35e7c2]",
  },
  {
    display: VERIFY_RESULT.transfersInWindow,
    label: "Transfers matched exactly",
    detail: `${VERIFY_RESULT.totalTransfers} expected transfers in the repository`,
    color: "bg-[#938dff]",
  },
  {
    display: String(VERIFY_RESULT.tests),
    label: "Vitest tests green",
    detail: `${VERIFY_RESULT.testFiles} files · ${VERIFY_RESULT.rustTests} Rust contract tests`,
    color: "bg-[#ffbe5c]",
  },
  {
    display: "27",
    label: "New enterprise Testnet txs",
    detail: "USDC · policy vault · audit anchor · ZK proof",
    color: "bg-[#ff7d6b]",
  },
];

const ecosystems = [
  {
    icon: "globe",
    tone: "text-[#635bff] bg-[#f0efff] border-[#dcd8ff]",
    name: "Stellar Testnet",
    role: "Protocol 30, Soroban contracts, XLM + USDC SAC",
    href: "https://stellar.expert/explorer/testnet",
  },
  {
    icon: "bolt",
    tone: "text-[#a55a00] bg-[#fff6e4] border-[#f5e0bb]",
    name: "x402 v2",
    role: "HTTP 402 exact payments with sponsored-fee fallback",
    href: "https://github.com/calpa/orbit/blob/main/docs/decisions/001-x402.md",
  },
  {
    icon: "shield",
    tone: "text-[#067a64] bg-[#e7fbf6] border-[#c5f3e9]",
    name: "OpenZeppelin",
    role: "Stellar Contracts v0.8.0 Ownable + Pausable in PolicyVault",
    href: "https://github.com/OpenZeppelin/stellar-contracts/tree/main/audits",
  },
  {
    icon: "proof",
    tone: "text-[#635bff] bg-[#f0efff] border-[#dcd8ff]",
    name: "Noir UltraHonk",
    role: "rs-soroban-ultrahonk verifier, UltraKeccakZKFlavor (flavour 1)",
    href: "https://github.com/NethermindEth/rs-soroban-ultrahonk",
  },
  {
    icon: "mcp",
    tone: "text-[#a55a00] bg-[#fff6e4] border-[#f5e0bb]",
    name: "Model Context Protocol",
    role: "8 typed stdio tools, no shell and no secret output",
    href: "https://github.com/calpa/orbit/blob/main/docs/mcp.md",
  },
  {
    icon: "fingerprint",
    tone: "text-[#067a64] bg-[#e7fbf6] border-[#c5f3e9]",
    name: "stellar.expert",
    role: "Independent witness and full Horizon history after RPC retention",
    href: "https://stellar.expert/explorer/testnet/contract/CDJXXCUOSKDMA24B6BWH67GOOALQOGJ3NEMR3XI3MX6ZYLXKQ7H6EWBF",
  },
];

const ways = [
  {
    n: "01",
    title: "Keyless simulation",
    body: "No keys, model or network after install. Fully simulated.",
    cmd: "pnpm demo",
    bullets: ["ledger, receipts and budgets", "runs in about 2 seconds"],
    dark: true,
    violet: false,
  },
  {
    n: "02",
    title: "Guided Testnet",
    body: "Fresh Friendbot keys, USDC path payment, channel, SpendPolicy and vault.",
    cmd: "pnpm setup:testnet --asset usdc\npnpm demo:testnet",
    bullets: ["x402 · MPP vouchers · escrow", "on-chain SpendPolicy authorize", "OpenZeppelin PolicyVault"],
    dark: false,
    violet: true,
  },
  {
    n: "03",
    title: "Verify independently",
    body: "Typecheck, lint, tests, Rust contracts and a keyless chain check.",
    cmd: "pnpm verify",
    bullets: ["no signing keys", "59 in-window · 43/43 transfers", "Horizon checks aged-out hashes"],
    dark: false,
    violet: false,
  },
];

const real = [
  "Fresh Testnet keys, channel and contract deployments",
  "x402 payments through the public facilitator",
  "Soroban escrow fund → deliver → accept",
  "On-chain SpendPolicy authorize before payments",
  "5,000 base units through the PolicyVault: deposit, pay and withdraw",
  "28-entry audit bundle anchored on Testnet",
  "Noir UltraHonk proof verified on chain",
];

const limited = [
  "Guided service output is scripted",
  "No specialist marketplace or registry yet",
  "Testnet only, no Mainnet or custody audit",
  "No SEP-58 source-verification record published",
  "Scout static analysis not run",
  "ZK sample proves four synthetic receipts only",
  "Contracts do not extend storage TTL",
];
</script>

<template>
  <!-- HERO -->
  <section class="dark-band relative overflow-hidden">
    <div class="hero-mesh" aria-hidden="true"></div>
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="dark-grain" aria-hidden="true"></div>
    <div class="page relative pt-10 pb-0 sm:pt-14">
      <div class="grid gap-14 lg:grid-cols-[1.03fr_.97fr] lg:items-center">
        <div class="relative z-10">
          <span class="eyebrow-dark">
            <span class="live-dot inline-block size-1.5 rounded-full bg-aqua"></span>
            Stellar Testnet · enterprise upgrade live
          </span>
          <h1 class="hero-title mt-7">
            A budget<br />
            an agent<br />
            <span class="hero-accent">cannot break.</span>
          </h1>
          <p class="mt-7 max-w-[47ch] text-[17px] leading-[1.65] text-night-muted">
            Open-source CLI and TypeScript SDK that reserves budget before every purchase, enforces
            policy on chain, settles on Stellar, and leaves receipts anyone can verify.
          </p>
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <RouterLink class="btn-accent" to="/evidence">
              See Testnet evidence <IconGlyph name="arrow" class="size-4" />
            </RouterLink>
            <a class="btn-outline-light" href="https://github.com/calpa/orbit">Read the README</a>
          </div>
          <ul class="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-[12.5px] text-[#93a5c2]">
            <li v-for="item in highlights" :key="item" class="flex items-center gap-1.5">
              <IconGlyph name="check" class="size-3.5 text-aqua" />{{ item }}
            </li>
          </ul>
        </div>
        <HeroConsole />
      </div>

      <div class="mt-16 border-t border-white/10 py-6">
        <div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <p class="label-light shrink-0">Built on / integrated with</p>
          <div class="flex flex-wrap items-center gap-x-7 gap-y-2.5 text-[13.5px] font-semibold text-[#b6c5df]">
            <span v-for="item in authorities" :key="item" class="inline-flex items-center gap-2">
              <span class="size-1.5 rounded-full bg-brand-bright/80"></span>{{ item }}
            </span>
          </div>
        </div>
      </div>
    </div>
    <TxTicker />
  </section>

  <!-- STATS RIBBON -->
  <section class="relative bg-bg">
    <div class="page pt-8 pb-2">
      <div class="grid gap-px overflow-hidden rounded-[18px] border border-line bg-line shadow-lg sm:grid-cols-2 lg:grid-cols-4">
        <article v-for="stat in stats" :key="stat.label" class="bg-surface px-5 py-5 sm:px-6">
          <span class="flex items-center gap-2">
            <span class="size-2 rounded-full" :class="stat.color"></span>
            <span class="label">{{ stat.label }}</span>
          </span>
          <p class="mt-3 font-display text-[30px] leading-none font-bold tracking-[-0.04em] text-ink">
            {{ stat.display }}
          </p>
          <p class="mt-2 text-[12px] leading-[1.5] text-dim">{{ stat.detail }}</p>
        </article>
      </div>
    </div>
  </section>

  <!-- BENTO TRUST STACK -->
  <section class="relative bg-bg py-16 sm:py-24">
    <div class="page">
      <div class="max-w-[720px]">
        <span class="eyebrow">The trust stack</span>
        <h2 class="h2 mt-4">
          One budgeted loop.<br />
          <span class="text-brand-deep">Three rails. Hard stops.</span>
        </h2>
        <p class="lede">
          Local caps tell the client what to spend. On-chain policy, custody and proofs make sure the
          agent cannot quietly ignore them.
        </p>
      </div>

      <div class="mt-10 grid gap-4 lg:grid-cols-12">
        <!-- SpendPolicy -->
        <article class="tile tile-dark lg:col-span-7 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile-dark"><IconGlyph name="shield" class="size-5" /></span>
            <span class="badge badge-glass">ON-CHAIN POLICY</span>
          </div>
          <h3 class="mt-5 max-w-[18ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em]">
            The contract says no before the signature exists.
          </h3>
          <p class="mt-3 max-w-[52ch] text-[14px] leading-[1.6] text-night-muted">
            Every x402 payment, voucher and escrow hire confirms
            <code class="font-mono text-[12px] text-[#c7c3ff]">authorize()</code> on chain first. Caps,
            UTC-day bucket, provider allowlist and emergency stop are enforced by the deployed
            SpendPolicy, not just local SQLite.
          </p>
          <PolicyFlowVisual class="mt-6" />
        </article>

        <!-- PolicyVault -->
        <article class="tile tile-violet lg:col-span-5 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph name="vault" class="size-5" /></span>
            <span class="badge badge-brand">OPENZEPPELIN v0.8.0</span>
          </div>
          <h3 class="mt-5 max-w-[18ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em] text-ink">
            Custody separated from the hot key.
          </h3>
          <p class="mt-3 text-[14px] leading-[1.6] text-[#3e4475]">
            PolicyVault holds SEP-41 funds. The owner sets policy, pause and withdrawal; the operator
            key can only pay allowlisted providers inside caps.
          </p>
          <div class="mt-6 rounded-2xl border border-white/70 bg-white/65 p-4 shadow-sm">
            <div class="flex items-end justify-between gap-3">
              <div>
                <p class="label text-[10px]">Vault balance</p>
                <p class="mt-1 font-display text-[30px] leading-none font-bold tracking-[-0.04em]">0.0005 USDC</p>
              </div>
              <span class="badge badge-success text-[11px]">deposit live</span>
            </div>
            <div class="mt-4 flex h-2 overflow-hidden rounded-full bg-white">
              <span class="h-full w-[2%] bg-[#635bff]"></span>
              <span class="h-full w-[98%] bg-[#00d4aa]"></span>
            </div>
            <div class="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
              <div class="rounded-lg bg-white/80 px-2.5 py-2">
                <p class="font-mono text-[9.5px] text-dim uppercase">operator</p>
                <p class="mt-0.5 font-semibold">pay 0.00001 USDC</p>
              </div>
              <div class="rounded-lg bg-white/80 px-2.5 py-2">
                <p class="font-mono text-[9.5px] text-dim uppercase">owner</p>
                <p class="mt-0.5 font-semibold">withdraw 0.00049 USDC</p>
              </div>
            </div>
            <p class="mt-3 font-mono text-[10px] text-[#4c528a]">CDBKZJFT…XICV · ownable + pausable</p>
          </div>
        </article>

        <!-- Rails -->
        <article class="tile lg:col-span-7 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile"><IconGlyph name="rails" class="size-5" /></span>
            <span class="badge badge-brand">USDC · XLM · SEP-41</span>
          </div>
          <h3 class="mt-5 max-w-[20ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em]">
            Pay x402, MPP or escrow from one budget.
          </h3>
          <p class="mt-3 max-w-[55ch] text-[14px] leading-[1.6] text-muted">
            One job can pay inference through x402, stream through cumulative vouchers and hire through
            Soroban escrow. Pending obligations reserve before signing; retries never double-spend.
          </p>
          <RailsDiagram class="mt-6" />
        </article>

        <!-- Noir ZK -->
        <article class="tile tile-dark lg:col-span-5 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile-dark"><IconGlyph name="proof" class="size-5" /></span>
            <span class="badge badge-dark">NOIR ULTRAHONK</span>
          </div>
          <h3 class="mt-5 max-w-[18ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em]">
            A policy proof without exposing the batch.
          </h3>
          <p class="mt-3 text-[14px] leading-[1.6] text-night-muted">
            A Noir circuit proves caps, allowlist membership and a receipts commitment. The deployed
            verifier uses UltraKeccakZKFlavor (flavour 1), hiding the witness.
          </p>
          <ProofVisual class="mt-6" />
        </article>

        <!-- Audit -->
        <article class="tile tile-mint lg:col-span-7 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile-mint"><IconGlyph name="audit" class="size-5" /></span>
            <span class="badge badge-success">ANCHORED ON TESTNET</span>
          </div>
          <h3 class="mt-5 max-w-[20ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em]">
            Every ledger export hashes end to end.
          </h3>
          <p class="mt-3 max-w-[55ch] text-[14px] leading-[1.6] text-[#285a54]">
            Canonical JSON entries chain with SHA-256; edits, deletions and reordering fail
            verification. The head is anchored on Stellar Testnet in a ManageData transaction.
          </p>
          <AuditChainVisual class="mt-6" />
        </article>

        <!-- MCP + CLI -->
        <article class="tile lg:col-span-5 p-6 sm:p-8">
          <div class="flex items-center justify-between gap-3">
            <span class="icon-tile-amber"><IconGlyph name="mcp" class="size-5" /></span>
            <span class="badge badge-brand">MCP · CLI</span>
          </div>
          <h3 class="mt-5 max-w-[16ch] font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.02] font-bold tracking-[-0.04em]">
            Typed tools, no shell.
          </h3>
          <p class="mt-3 text-[14px] leading-[1.6] text-muted">
            An MCP server exposes eight tools over stdio through the same SDK and ledger policy.
          </p>
          <div class="code-block mt-5 font-mono text-[11.5px]">
            <div><span class="term-prompt">$</span> pnpm -s mcp</div>
            <div class="mt-1.5 text-[#8fa1bd]">registry: 8 tools · stdio</div>
            <div class="mt-1 grid grid-cols-2 gap-x-2 text-[#c7d4ec]">
              <span>orbit_stats</span><span>orbit_policy</span>
              <span>orbit_pay</span><span>orbit_infer</span>
              <span>orbit_run</span><span>orbit_receipt</span>
              <span>orbit_audit_export</span><span>orbit_audit_verify</span>
            </div>
          </div>
          <p class="mt-3 font-mono text-[10px] text-dim">no shell tool · no absolute paths · no env output</p>
        </article>
      </div>

      <p class="mt-6">
        <RouterLink class="link-arrow" to="/architecture">
          Read the full architecture <IconGlyph name="arrow" class="size-4" />
        </RouterLink>
      </p>
    </div>
  </section>

  <!-- PRODUCT SHOWCASE -->
  <section class="dark-band relative overflow-hidden py-16 sm:py-24">
    <div class="hero-mesh" aria-hidden="true"></div>
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="dark-grain" aria-hidden="true"></div>
    <div class="page relative grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
      <div>
        <span class="eyebrow-dark">
          <span class="live-dot inline-block size-1.5 rounded-full bg-aqua"></span>
          VERIFY, DON'T TRUST
        </span>
        <h2 class="mt-5 font-display text-[clamp(2.1rem,4.2vw,3.4rem)] leading-[1] font-bold tracking-[-0.05em] text-white">
          Receipts you can <span class="whitespace-nowrap">re-run.</span><br />
          <span class="text-gradient">No screenshots required.</span>
        </h2>
        <p class="mt-5 max-w-[46ch] text-[15.5px] leading-[1.65] text-night-muted">
          One command runs the typecheck, lint, 211 Vitest tests, 13 Rust tests, secret scan and the
          read-only Testnet verifier.
        </p>
        <ul class="mt-7 space-y-3">
          <li class="flex items-start gap-3">
            <span class="icon-tile-dark shrink-0"><IconGlyph name="check" class="size-4 text-aqua" /></span>
            <span>
              <span class="block text-[14px] font-semibold text-white">59 in-window txs verified</span>
              <span class="block text-[13px] text-night-muted">43 of 43 transfers matched exactly against scripts/transfers.ts.</span>
            </span>
          </li>
          <li class="flex items-start gap-3">
            <span class="icon-tile-dark shrink-0"><IconGlyph name="fingerprint" class="size-4 text-aqua" /></span>
            <span>
              <span class="block text-[14px] font-semibold text-white">Aged-out hashes cannot hide</span>
              <span class="block text-[13px] text-night-muted">Horizon confirms 13 plain transfers, 40 envelope-tied calls and catches missing or failed hashes.</span>
            </span>
          </li>
          <li class="flex items-start gap-3">
            <span class="icon-tile-dark shrink-0"><IconGlyph name="lock" class="size-4 text-aqua" /></span>
            <span>
              <span class="block text-[14px] font-semibold text-white">No signing keys needed</span>
              <span class="block text-[13px] text-night-muted">Read-only RPC + Horizon checks; every hash links to stellar.expert.</span>
            </span>
          </li>
        </ul>
        <div class="mt-8 flex flex-wrap gap-3">
          <RouterLink class="btn-accent" to="/evidence">Open evidence <IconGlyph name="arrow" class="size-4" /></RouterLink>
          <a class="btn-outline-light" href="https://github.com/calpa/orbit/blob/main/docs/verification.md">
            Verification guide
          </a>
        </div>
      </div>

      <div class="relative">
        <TerminalWindow class="relative z-10" title="orbit — zsh" badge="live testnet">
          <div><span class="term-prompt">$</span> pnpm setup:testnet --asset usdc</div>
          <div class="term-ok">✓ Friendbot accounts · USDC trustlines · DEX path payment</div>
          <div class="term-ok">✓ channel CCHEGZIF…PJ5GN deployed and funded with 100 base units</div>
          <div class="term-ok">✓ SpendPolicy CAVRDZJT…KB7 deployed + initialized</div>
          <div class="mt-2"><span class="term-prompt">$</span> pnpm demo:testnet</div>
          <div class="term-ok">✓ 7 × SpendPolicy.authorize · x402 · escrow · 4 vouchers · close</div>
          <div class="term-dim">  reconcile: 10 checked · 0 mismatches · spend 7 base units</div>
          <div class="mt-2"><span class="term-prompt">$</span> pnpm verify</div>
          <div class="term-violet">→ TypeScript · Biome · 211 tests · 13 Rust · audit:local</div>
          <div class="term-ok">→ 59 in-window verified · 43 of 43 transfers matched · exit 0</div>
        </TerminalWindow>

        <div
          class="glass-dark relative z-20 mt-4 rounded-2xl p-4 sm:absolute sm:-right-6 sm:-bottom-32 sm:mt-0 sm:w-[292px]"
        >
          <div class="flex items-center justify-between">
            <span class="font-mono text-[11px] text-[#c6d1e6]">pnpm verify</span>
            <span class="badge badge-dark font-mono text-[10px]">EXIT 0</span>
          </div>
          <div class="mt-3 space-y-1.5 font-mono text-[10.5px]">
            <div class="flex items-center justify-between text-[#d9e6fa]">
              <span>in-window verified</span><span class="text-aqua">59</span>
            </div>
            <div class="flex items-center justify-between text-[#d9e6fa]">
              <span>transfers matched</span><span class="text-aqua">43 / 43</span>
            </div>
            <div class="flex items-center justify-between text-[#a9b7d0]">
              <span>Horizon plain transfers</span><span>13</span>
            </div>
            <div class="flex items-center justify-between text-[#a9b7d0]">
              <span>envelope-tied / unmatched</span><span>40 / 2</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ECOSYSTEM -->
  <section class="relative overflow-hidden border-y border-line bg-surface">
    <div class="page py-16 sm:py-24">
      <div class="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div class="max-w-[620px]">
          <span class="eyebrow">Open standards, real deployments</span>
          <h2 class="h2 mt-4">Built on primitives people already trust.</h2>
          <p class="lede">
            No invented logos or fake customers. These are the protocols, libraries and indexes
            Orbit actually integrates with on Testnet.
          </p>
        </div>
        <RouterLink class="link-arrow shrink-0" to="/trust">
          See trust boundaries <IconGlyph name="arrow" class="size-4" />
        </RouterLink>
      </div>
      <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <a
          v-for="item in ecosystems"
          :key="item.name"
          class="card group flex items-start gap-4 p-5"
          :href="item.href"
        >
          <span class="flex size-11 shrink-0 items-center justify-center rounded-xl border" :class="item.tone">
            <IconGlyph :name="item.icon" class="size-5" />
          </span>
          <span class="min-w-0">
            <span class="flex items-center gap-2 text-[15.5px] font-semibold text-ink">
              {{ item.name }}
              <span class="text-dim transition-transform group-hover:translate-x-0.5">↗</span>
            </span>
            <span class="mt-1 block text-[13px] leading-[1.55] text-muted">{{ item.role }}</span>
          </span>
        </a>
      </div>
      <p class="mt-5 text-[12.5px] leading-[1.55] text-dim">
        Honesty note: no SEP-58 source-verification record or CoinFabrik Scout result is published yet,
        and Orbit's own contracts have not received an independent audit.
      </p>
    </div>
  </section>

  <!-- THREE WAYS -->
  <section class="bg-bg py-16 sm:py-24">
    <div class="page">
      <span class="eyebrow">Three ways to evaluate</span>
      <h2 class="h2 mt-4">Start simulated. Go on chain. Check everything.</h2>
      <p class="lede">Pick the depth you want; every path starts from the same repository.</p>
      <div class="mt-10 grid gap-4 lg:grid-cols-3">
        <article
          v-for="way in ways"
          :key="way.title"
          class="tile flex flex-col p-6 sm:p-7"
          :class="way.dark ? 'tile-dark' : way.violet ? 'tile-violet' : ''"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="font-mono text-[11px] font-semibold" :class="way.dark ? 'text-aqua' : 'text-brand-deep'">
              {{ way.n }}
            </span>
            <IconGlyph
              :name="way.dark ? 'terminal' : way.violet ? 'rails' : 'audit'"
              class="size-5"
              :class="way.dark ? 'text-[#c7c3ff]' : 'text-brand-deep'"
            />
          </div>
          <h3
            class="mt-5 font-display text-[24px] leading-[1.05] font-bold tracking-[-0.035em]"
            :class="way.dark ? 'text-white' : 'text-ink'"
          >{{ way.title }}</h3>
          <p
            class="mt-2.5 text-[14px] leading-[1.6]"
            :class="way.dark ? 'text-night-muted' : way.violet ? 'text-[#3e4475]' : 'text-muted'"
          >{{ way.body }}</p>
          <pre class="code-block"><code>{{ way.cmd }}</code></pre>
          <ul class="mt-4 space-y-1.5 text-[13px]">
            <li v-for="b in way.bullets" :key="b" class="flex gap-2">
              <span :class="way.dark ? 'text-aqua' : 'text-accent-deep'">✓</span>
              <span :class="way.dark ? 'text-[#c6d1e6]' : way.violet ? 'text-[#363b68]' : 'text-muted'">{{ b }}</span>
            </li>
          </ul>
          <RouterLink
            v-if="way.violet"
            class="mt-6 inline-flex text-[13.5px] font-semibold text-brand-deep hover:text-ink"
            to="/run"
          >USDC run guide →</RouterLink>
        </article>
      </div>
      <p class="mt-6">
        <RouterLink class="link-arrow" to="/run">
          Full run guide and recording <IconGlyph name="arrow" class="size-4" />
        </RouterLink>
      </p>
    </div>
  </section>

  <!-- REAL VS NOT -->
  <section class="border-y border-line bg-surface py-16 sm:py-24">
    <div class="page">
      <span class="eyebrow">Honest ledger</span>
      <h2 class="h2 mt-4">What is real, and what is not.</h2>
      <p class="lede">Chain settlement is real and verifiable; guided service output and limits are labelled.</p>
      <div class="mt-10 grid gap-4 md:grid-cols-2">
        <article class="tile tile-mint p-6 sm:p-8">
          <div class="flex items-center gap-3">
            <span class="icon-tile-mint"><IconGlyph name="check" class="size-5" /></span>
            <h3 class="text-[18px] font-semibold text-ink">Real on Testnet</h3>
          </div>
          <ul class="mt-5 grid gap-2.5 text-[14px] leading-[1.55] text-[#254c48] sm:grid-cols-2">
            <li v-for="item in real" :key="item" class="flex gap-2">
              <span class="mt-[3px] text-accent-deep">✓</span><span>{{ item }}</span>
            </li>
          </ul>
        </article>
        <article class="tile tile-amber p-6 sm:p-8">
          <div class="flex items-center gap-3">
            <span class="icon-tile-amber"><IconGlyph name="lock" class="size-5" /></span>
            <h3 class="text-[18px] font-semibold text-ink">Scripted or limited</h3>
          </div>
          <ul class="mt-5 grid gap-2.5 text-[14px] leading-[1.55] text-[#6b4a1b] sm:grid-cols-2">
            <li v-for="item in limited" :key="item" class="flex gap-2">
              <span class="mt-[3px] text-[#a55a00]">•</span><span>{{ item }}</span>
            </li>
          </ul>
        </article>
      </div>
    </div>
  </section>

  <!-- FINAL CTA -->
  <section class="dark-band relative overflow-hidden py-20 sm:py-28">
    <div class="hero-mesh" aria-hidden="true"></div>
    <div class="hero-grid" aria-hidden="true"></div>
    <div class="dark-grain" aria-hidden="true"></div>
    <svg
      class="pointer-events-none absolute -right-36 -bottom-40 size-[620px] opacity-60"
      viewBox="0 0 620 620"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="310" cy="310" r="250" stroke="rgba(147,141,255,0.2)" stroke-width="1" />
      <circle cx="310" cy="310" r="180" stroke="rgba(53,231,194,0.16)" stroke-width="1" stroke-dasharray="4 10" />
      <circle cx="310" cy="60" r="7" fill="#35e7c2" />
    </svg>
    <div class="page relative text-center">
      <span class="eyebrow-dark">
        <span class="live-dot inline-block size-1.5 rounded-full bg-aqua"></span>
        MIT OPEN SOURCE · STELLAR TESTNET
      </span>
      <h2 class="mx-auto mt-6 max-w-[14ch] font-display text-[clamp(2.9rem,6.8vw,5.6rem)] leading-[0.94] font-bold tracking-[-0.055em] text-white">
        Run it <span class="text-gradient">yourself.</span>
      </h2>
      <p class="mx-auto mt-5 max-w-[52ch] text-[16px] leading-[1.65] text-night-muted">
        Keyless demo in seconds. Guided USDC Testnet run in one command. Independent verification
        with no signing keys.
      </p>
      <div class="mt-8 flex flex-wrap justify-center gap-3">
        <RouterLink class="btn-accent" to="/run">
          Open the run guide <IconGlyph name="arrow" class="size-4" />
        </RouterLink>
        <a class="btn-outline-light" href="https://github.com/calpa/orbit">Read the source ↗</a>
      </div>
      <div class="mx-auto mt-9 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#071021]/80 px-4 py-3 font-mono text-[12px] text-[#dce9ff] sm:text-[13px]">
        <span class="term-prompt">$</span> pnpm setup:testnet --asset usdc
        <span class="term-dim">&amp;&amp;</span> pnpm demo:testnet
      </div>
      <nav class="mt-9 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] font-medium text-[#8fa1bd]" aria-label="More">
        <RouterLink class="hover:text-white" to="/trust">Trust model</RouterLink>
        <RouterLink class="hover:text-white" to="/evidence">Evidence</RouterLink>
        <RouterLink class="hover:text-white" to="/progress">Build log</RouterLink>
        <a class="hover:text-white" href="https://github.com/calpa/orbit/blob/main/docs/verification.md">Verification guide</a>
      </nav>
    </div>
  </section>
</template>
