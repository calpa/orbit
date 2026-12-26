# Orbit site — https://orbit.calpa.me

Source for the Orbit evidence page. Static HTML + Tailwind CSS 4 + Vite, deployed as a Cloudflare
Worker (`orbit-site`) with static assets and the custom domain `orbit.calpa.me`.

This folder is independent of the root pnpm workspace: `pnpm install` at the repository root does
not touch it, so the judge path is unchanged.

## Develop

```sh
cd site
npm install
npm run dev
```

## Build and deploy

```sh
cd site
npm run build   # vite build -> .cloudflare/output
npm run deploy  # npm run build && cf deploy (needs the Cloudflare CLI logged in)
```

`cloudflare.config.ts` pins the Worker name, the account, the static-assets handling and
`domains: ["orbit.calpa.me"]`. `workersDev` is off: the only public entry is the custom domain.

## Content

- `index.html` — hero, how it works, three ways to evaluate, replay, evidence, limits, footer.
- `src/style.css` — Tailwind 4 theme tokens (see `DESIGN.md`).
- `src/main.ts` — mounts the asciinema player on the 2026-12-23 recording.
- `public/evidence/testnet-demo-20261223.cast` — copy of the committed terminal recording.

Evidence facts in the page (tx hashes, counts, timings) must match `README.md`, `docs/progress.md`
and `docs/evidence/testnet-demo-20261223.md` in the repository root. Update all three together.
