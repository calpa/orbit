<script setup lang="ts">
import { RouterLink } from "vue-router";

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
        class="flex items-center gap-3 font-display text-[19px] font-bold tracking-[-0.03em] text-white"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="header-orbit" x1="2" y1="22" x2="22" y2="2" gradientUnits="userSpaceOnUse">
              <stop stop-color="#35E7C2" />
              <stop offset="1" stop-color="#938DFF" />
            </linearGradient>
          </defs>
          <circle cx="11.5" cy="12.5" r="7.5" stroke="url(#header-orbit)" stroke-width="2" />
          <g class="logo-orbit">
            <circle cx="19" cy="6.5" r="2.6" fill="#35E7C2" />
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
          class="hidden items-center gap-1.5 rounded-full border border-emerald-300/15 bg-emerald-400/[0.07] px-2.5 py-1 font-mono text-[10px] text-[#8fe8d6] md:inline-flex"
        >
          <span class="live-dot size-1.5 rounded-full bg-aqua"></span> TESTNET LIVE
        </span>
        <a
          class="hidden text-[13.5px] font-medium text-night-muted transition-colors hover:text-white sm:inline"
          href="https://github.com/calpa/orbit"
        >GitHub ↗</a>
        <RouterLink
          class="inline-flex h-9 items-center rounded-lg bg-[#635bff] px-3.5 text-[13.5px] font-semibold text-white shadow-[0_6px_24px_rgba(99,91,255,0.32)] transition-colors hover:bg-[#4f46e5]"
          to="/run"
        >Run the demo</RouterLink>
      </div>
    </div>
    <div
      class="page flex gap-5 overflow-x-auto border-t border-white/[0.08] py-2 text-[12.5px] font-medium lg:hidden"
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
