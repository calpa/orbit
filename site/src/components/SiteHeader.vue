<script setup lang="ts">
import { RouterLink } from "vue-router";
import IconGlyph from "./IconGlyph.vue";

const links = [
  { to: "/", label: "Overview" },
  { to: "/architecture", label: "Architecture" },
  { to: "/run", label: "Run" },
  { to: "/evidence", label: "Evidence" },
  { to: "/progress", label: "Build log" },
  { to: "/trust", label: "Trust" },
];
</script>

<template>
  <header class="site-header sticky top-0 z-30">
    <div class="page flex h-[68px] items-center justify-between gap-4">
      <RouterLink
        to="/"
        class="flex items-center gap-3 font-display text-[19px] font-bold tracking-[-0.03em] text-ink"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="header-orbit" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop stop-color="#635BFF" />
              <stop offset="1" stop-color="#00A88A" />
            </linearGradient>
          </defs>
          <circle cx="11.5" cy="12.5" r="7.5" stroke="url(#header-orbit)" stroke-width="2" />
          <g>
            <circle cx="19" cy="6.5" r="2.6" fill="#00A88A" />
          </g>
        </svg>
        Orbit
      </RouterLink>
      <nav class="hidden items-center gap-7 text-[13.5px] font-medium lg:flex" aria-label="Primary">
        <RouterLink v-for="link in links" :key="link.to" :to="link.to" class="nav-link py-1">
          {{ link.label }}
        </RouterLink>
      </nav>
      <div class="flex items-center gap-3">
        <span
          class="hidden items-center gap-1.5 rounded-full border border-[#c5f3e9] bg-accent-soft px-2.5 py-1 font-mono text-[10px] font-medium text-accent-deep md:inline-flex"
        >
          <span class="live-dot size-1.5 rounded-full bg-accent"></span> TESTNET LIVE
        </span>
        <a
          class="hidden items-center gap-1 text-[13.5px] font-medium text-muted transition-colors hover:text-ink sm:inline-flex"
          href="https://github.com/calpa/orbit"
        >GitHub <IconGlyph name="arrow-up-right" class="size-3.5" /></a>
        <RouterLink
          class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[13.5px] font-semibold text-white shadow-[0_6px_20px_rgba(99,91,255,0.22)] transition-colors hover:bg-brand-deep"
          to="/run"
        ><IconGlyph name="play" class="size-3.5" />Run the demo</RouterLink>
      </div>
    </div>
    <div
      class="page flex gap-5 overflow-x-auto border-t border-line py-2 text-[12.5px] font-medium lg:hidden"
    >
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="nav-link shrink-0 py-0.5"
      >{{ link.label }}</RouterLink>
    </div>
  </header>
</template>
