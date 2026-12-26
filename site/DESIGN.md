# Orbit site design system

> Adapted from the hackathon DESIGN.md (Notion-style system). Rule from the owner, 2026-12-04:
> no gradients, no glows, no grids, no neon. White paper, black ink, one blue, gray borders.

## Principles

- **Quiet by default.** White page (`#ffffff`), black text, gray 1px borders, lots of whitespace.
  Colour marks the one thing you can click or the one number that matters.
- **Flat.** Cards have a 1px `line` border, 10px radius and no shadow. No background images or radial
  lighting. The previous page used a blue→green gradient headline, radial glows and a dark command
  center; all removed.
- **Content first.** Every block earns its place: what Orbit is, how it works, three ways to evaluate,
  the recording, the evidence, the honest limits.
- **One type system.** Inter when installed, otherwise the system stack; one mono family for commands,
  hashes and code. Numbers use `tabular-nums`.
- **Honest numbers.** The hero card shows the `pnpm verify` result of the last run (2026-12-26) and
  says that hashes older than the Soroban RPC's ~7-day retention window are counted separately.

## Colours (Tailwind 4 `@theme`, in `src/style.css`)

| Token | Hex | Use |
| --- | --- | --- |
| `bg` | `#ffffff` | page and cards |
| `surface` | `#f6f5f4` | stat strip, inline code blocks, contract card |
| `tint` / `tint-strong` | `#f2f9ff` / `#e6f3fe` | small Testnet pill, selection |
| `ink` | `#0a0a0a` | primary text |
| `muted` | `#615d59` | secondary text (6.7:1 on white) |
| `dim` | `#736e69` | labels and small print (4.7:1) |
| `brand` / `brand-deep` | `#0075de` / `#005bab` | links, primary button, focus ring |
| `line` | `#e8e7e4` | borders and dividers |
| `accent` | `#ffb110` | reserved; not used on the page |

## Type scale

- Hero `h1`: 42px mobile → 58px desktop, 700, tracking −0.035em, line-height 1.04, max 13ch.
- Section `h2`: 30px → 34px, 700, tracking −0.025em.
- Card `h3`: 16px, 600.
- Body: 16–17px, 400, line-height 1.6–1.65.
- Secondary: 14–15px, `muted`.
- Labels: 12px, 500, `dim`.
- Commands and hashes: `font-mono`, 12–13px.

## Components

- **Header**: 64px, sticky, white, 1px bottom border; brand mark (blue ring + black dot) + wordmark,
  5 text nav links, GitHub link and a small blue button.
- **Primary button**: `brand` fill, white text, 40px high, 8px radius, hover `brand-deep`.
- **Secondary button**: white fill, 1px `line` border, `ink` text, hover `surface`.
- **Card**: white, 1px `line`, 10px radius, padding 20–24px, no shadow.
- **Evidence rows**: numbered `ol` rows, hover `surface`, title + one-line description, short mono hash
  on the right linking to stellar.expert.
- **Code block**: `surface` fill, 1px `line`, 6px radius, `font-mono` 13px, horizontal scroll only.
- **Player**: bordered white card with 12px padding around the asciinema player.

## Layout

- Container `max-w-[1120px]`, 20–24px horizontal padding.
- Sections separated by full-width 1px `line` borders and 80–96px vertical padding.
- Grids collapse to one column on mobile (`sm`/`md`/`lg` breakpoints).

## Motion (GSAP)

GSAP 3 + ScrollTrigger only; no other animation library, no gradients or glow effects.

- **Hero entrance:** eyebrow, `h1`, lede, buttons and stats rise 26px and fade in one timeline
  (`power3.out`, 0.08 s stagger).
- **Scroll reveals:** section headings and `.lede` fade up; `.card` and list rows enter in small
  staggered batches with `ScrollTrigger.batch(..., { once: true })`.
- **Count-up numbers:** any element with `data-count` (optional `data-count-prefix` /
  `data-count-suffix`) animates from 0 to target over 1.1 s.
- **Hero diagram:** `RailsDiagram.vue` loops a brand-blue dot along each of the three rails
  (x402, MPP, Soroban escrow) to show money moving from the buyer ledger to settlement.
- **Logo:** the black dot orbits the blue ring continuously (CSS keyframe, 16 s).
- **Hover:** link and article cards lift 2px with a slightly darker border (CSS transition).
- **Reduced motion:** with `prefers-reduced-motion: reduce` every animation is skipped (GSAP is not
  initialised, the logo stops, hover transforms are off) and all content renders statically.

## Files

- `index.html` — SPA shell (`#app`, asciinema CSS/JS from the pinned CDN bundle).
- `src/style.css` — Tailwind 4 import, `@theme` tokens, base and component classes.
- `src/main.ts`, `src/App.vue`, `src/router.ts` — Vue 3 app, five routes, page titles.
- `src/components/` — `SiteHeader.vue` (sticky header, desktop + mobile nav), `SiteFooter.vue`,
  `StatusCard.vue` (the `pnpm verify` card).
- `src/pages/` — `HomePage.vue`, `ArchitecturePage.vue`, `RunPage.vue` (mounts the asciinema player),
  `EvidencePage.vue`, `ProgressPage.vue`.
- `src/data/evidence.ts` — the single source of tx hashes, contract id and verifier numbers used by
  the pages.
- `worker/index.ts` — minimal fallback worker (static assets are served by Cloudflare directly).
- `cloudflare.config.ts` — Worker `orbit-site`, SPA fallback, custom domain `orbit.calpa.me`.
