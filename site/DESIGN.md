# Orbit site — DESIGN.md

Design system for https://orbit.calpa.me, adapted from the **Stripe** spec on
[DesignMD](https://designmd.me/discover/stripe) (extracted from stripe.com). The goal is a calm,
enterprise fintech surface: lots of whitespace, short copy, few words per screen, violet reserved for
primary actions, navy ink for text, teal for positive states. Originality note: tokens and component
rules come from the public DesignMD Stripe spec; copy and components are Orbit's.

## Overview

Stripe's design system centres on trust, clarity and developer sophistication: a navy-to-white palette
with a signature violet primary, Inter typography, 12px cards with soft elevation and a sticky
translucent navigation bar. Orbit applies it to a technical payment product on one light theme only:
pages lead with one idea and a visual, then a short proof line; long explanations live in the repo
docs, not on the site. There are no dark bands, dark cards or dark footer.

## Colors

| Token | Hex | Usage |
|---|---|---|
| `color-brand` | `#635BFF` | Primary CTA, links, active nav, focus rings |
| `color-brand-deep` | `#4F46E5` | Hover/pressed primary |
| `color-ink` | `#0A2540` | Headings, primary text |
| `color-muted` | `#425466` | Body text, secondary copy |
| `color-dim` | `#687A92` | Captions, labels, dim metadata |
| `color-bg` | `#F6F9FC` | Page background |
| `color-surface` | `#FFFFFF` | Cards, panels, code-adjacent surfaces |
| `color-hover` | `#EEF3F9` | Subtle hover fills |
| `color-line` | `#E3E8EE` | Borders and dividers |
| `color-line-strong` | `#CFD9E5` | Hover borders |
| `color-accent` | `#00D4AA` | Positive indicators, live dot, success badges |
| `color-accent-deep` | `#00876C` | Success badge text |
| `color-accent-warn` | `#F5A623` | Warnings and limits markers |
| `color-danger` | `#DF1B41` | Error / destructive |

Two accents per page at most: violet primary + teal positive (plus amber only for limits).

## Typography

Inter (Google Fonts, weights 400/500/600/700) and JetBrains Mono for code and addresses.

| Role | Size | Weight | Line height |
|---|---|---|---|
| Display / hero H1 | 42px mobile → 56px desktop | 700 | 1.06 |
| Section H2 | 26px → 30px | 600 | 1.2 |
| Card title | 16–18px | 600 | 1.3 |
| Body | 16px | 400 | 1.6 |
| Small | 14px | 400–500 | 1.55 |
| Label | 11.5px uppercase | 600 | 1.3 |
| Code | 12.5–14px mono | 400 | 1.6 |

Copy rules: every page has a hero with at most two short sentences; card bodies are one or two short
sentences; no paragraph longer than ~3 lines on desktop. Detail lives in repository docs linked from
the page.

## Spacing and radius

- Scale: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px. Page max width 1120px; section padding 64–80px
  desktop, 56–64px mobile.
- Radius: 8px buttons and inputs, 12px cards and code blocks, 9999px pills.

## Elevation

| Token | Value | Usage |
|---|---|---|
| `shadow-sm` | `0 1px 2px rgba(10,37,64,0.05)` | Cards at rest |
| `shadow-md` | `0 4px 12px rgba(10,37,64,0.08)` | Card hover, buttons, popovers |
| `shadow-lg` | `0 12px 40px rgba(10,37,64,0.12)` | Modals / overlays only |

## Components

- **Header**: sticky 64px, near-opaque white surface (no backdrop blur), 1px bottom border. Logo left, links centre,
  GitHub + violet CTA right; active link is violet with a 2px underline. Mobile gets a scrollable
  second row of links.
- **Hero**: white-to-light canvas with a soft violet/teal radial glow (`.hero-glow`) behind the right
  side; eyebrow pill (white surface, 1px border, shadow-sm) with a small dot; display H1; one short
  lede; primary + secondary buttons; a compact 3-stat row; and the `pnpm verify` status card.
- **Status card**: terminal-like card with mono header `pnpm verify`, a teal "Testnet" badge, divided
  rows of checks, and a one-line caption about the retention window.
- **Cards**: white, 1px `line` border, 12px radius, `shadow-sm`; hover lifts 2px and switches to
  `shadow-md` with a slightly darker border. No heavy shadows, no neon.
- **Buttons**: primary violet 44px high, 8px radius, 20px horizontal padding, 600 weight; secondary
  white with 1px border; hover lifts 1px and adds `shadow-md`.
- **Code blocks**: white-to-cool-gray `#FFFFFF` → `#F7FAFE` surface with a 1px `line` border,
  8px radius, JetBrains Mono 12.5px, navy text `#1F3B5C`. Generous 12–14px padding.
- **Terminal / proof panels**: white cards with light-gray title bars and soft elevation; colored
  status dots and mono accents, never a dark surface.
- **Badges**: pill, 12px 600; success (teal soft) / brand (violet soft).
- **Icons**: Lucide via `@lucide/vue`, mapped through `IconGlyph.vue` with semantic names (`shield`, `vault`,
  `rails`, `audit`, `proof`, `mcp`, `warning`, …). 1.7px stroke, `currentColor`; cards and section
  headings use a 40px `icon-tile` so every page has a consistent visual rhythm.
- **Rails diagram**: three slim cards (x402, MPP channel, Soroban escrow) between buyer and settlement
  cards; one violet dot loops per rail; lines are `line` borders; node copy is one short line.
- **Footer**: white surface, 1px top border, short "Testnet-only, not audited" line with a live teal
  dot, and links to repo docs.

## Motion (CSS + IntersectionObserver)

No GSAP or ScrollTrigger dependency. Motion is CSS and compositor-friendly only (`src/lib/motion.ts`,
`src/components/RailsDiagram.vue`):

- Hero entrance: eyebrow, H1, lede, buttons, highlights and console rise 18px and fade in with a
  one-off CSS `hero-in` animation (0.78s, 0.06s stagger). No scroll library and no CSS transition on
  the same property.
- Scroll reveals: below-the-fold section headings, `.lede`, `.card`, `.tile`, list rows and `details`
  fade up once when 8% visible (IntersectionObserver); the `.reveal` class is removed after the
  transition so card hover transitions stay intact.
- Count-up numbers: elements with `data-count` count 0 → target over 0.9s with `requestAnimationFrame`
  the first time they enter the viewport.
- Rails diagram: three dots glide using only `transform: translate3d()` and a CSS keyframe; the travel
  distance is measured with `ResizeObserver`; the animation pauses when the section is off screen.
- Ticker: the marquee pauses when the ticker is off screen or hovered; it is the only large
  `will-change: transform` layer.
- Logo and SVG rings are static. Only small live dots pulse.
- Hover: cards/tiles lift with the individual `translate` property (2–3px) and `shadow-md/lg`;
  buttons lift 1px. `backdrop-filter` is not used on header or cards.
- Reduced motion: with `prefers-reduced-motion: reduce`, motion setup is skipped and CSS animations,
  reveals and hover translations are disabled.

## Do's and don'ts

- Do use violet sparingly for primary actions and active state; keep all other chrome navy/gray.
- Do keep generous whitespace and short copy; each section should read in a glance.
- Do use Inter at 400/500/600/700; keep code and addresses in JetBrains Mono.
- Don't add more than two accent colours on one page; don't use shadows heavier than `shadow-md` on
  cards; don't place violet text on dark surfaces without contrast; don't reduce body text below
  14px.
- Don't bring back the older all-white flat wireframe look or long paragraph blocks.

## Files

- `src/style.css` — Tailwind 4 tokens (`@theme`) and component classes.
- `src/components/SiteHeader.vue`, `SiteFooter.vue`, `StatusCard.vue`, `RailsDiagram.vue`.
- `src/pages/HomePage.vue`, `ArchitecturePage.vue`, `RunPage.vue`, `EvidencePage.vue`,
  `ProgressPage.vue`, `TrustPage.vue`.
- `src/lib/motion.ts` — IntersectionObserver reveals and count-up; `src/router.ts` — routes and titles.
- `cloudflare.config.ts` — Worker `orbit-site`, SPA fallback, custom domain `orbit.calpa.me`.
