# Orbit site — https://orbit.calpa.me

Source for the Orbit evidence site: **Vue 3 + vue-router SPA + TypeScript + Tailwind CSS 4 + Vite**,
deployed as a Cloudflare Worker (`orbit-site`) with static assets, SPA fallback and the custom
domain `orbit.calpa.me`.

The visual design follows the public **Stripe** DESIGN.md from
[DesignMD](https://designmd.me/discover/stripe): light `#F6F9FC` canvas, navy `#0A2540` ink,
violet `#635BFF` primary, teal `#00D4AA` success, Inter + JetBrains Mono, 12px cards with soft
elevation, generous whitespace and short copy. Tokens and component rules are documented in
`DESIGN.md` and implemented in `src/style.css`.

This folder is independent of the root pnpm workspace: `pnpm install` at the repository root does
not touch it, so the judge path is unchanged.

## Routes

| Path | What it covers |
| --- | --- |
| `/` | Overview: hero, `pnpm verify` status card, how it works, three ways to evaluate, real vs limited, links |
| `/architecture` | One ledger, three rails (x402 v2, MPP channel, Soroban escrow), enterprise upgrade, ledger invariants, recovery, 14 ADRs |
| `/run` | Prerequisites, the four command paths, the 2026-12-23 recording player, policy and generated env variables |
| `/evidence` | Verifier result, the seven 2026-12-23 transactions, escrow contract, extra verified paths, how to check |
| `/progress` | Build-log timeline and honest limits + links to the source documents |
| `/trust` | SEP-41 assets, contracts, OpenZeppelin and independent authorities, controls and non-claims |

Unknown paths redirect to `/`.

## Develop

```sh
cd site
npm install
npm run dev
```

## Check, build and deploy

```sh
cd site
npm run check   # vue-tsc --noEmit
npm run build   # vite build -> .cloudflare/output
npm run deploy  # check && build && cf deploy (needs the Cloudflare CLI logged in)
```

`cloudflare.config.ts` pins the Worker name, the account, the static-assets handling
(`single-page-application` fallback for client routes) and `domains: ["orbit.calpa.me"]`. `workersDev`
is off: the only public entry is the custom domain.

The Vite config also has a tiny `orbit-route-shells` build plugin: after the client build it copies
`index.html` into `architecture/`, `run/`, `evidence/`, `progress/` and `trust/` under the assets
directory, so
deep links answer 200 (or a 307 to the trailing-slash directory) for browsers, curl and link
unfurlers without relying on Worker fallback.

Motion uses GSAP 3 + ScrollTrigger (`src/lib/motion.ts`, `src/components/RailsDiagram.vue`); all of
it is skipped under `prefers-reduced-motion`. See `DESIGN.md#motion-gsap`.

## Content rules

Evidence facts on the site (tx hashes, counts, timings) must match `README.md`, `docs/progress.md`
and `docs/evidence/testnet-demo-20261223.md` in the repository root. Update all of them together.
Design tokens and components are documented in `DESIGN.md`.
