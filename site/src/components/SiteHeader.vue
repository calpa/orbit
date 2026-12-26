<script setup lang="ts">
import { RouterLink } from "vue-router";

const links = [
  { to: "/", label: "Overview" },
  { to: "/architecture", label: "Architecture" },
  { to: "/run", label: "Run" },
  { to: "/evidence", label: "Evidence" },
  { to: "/progress", label: "Build log" },
];
</script>

<template>
  <header class="sticky top-0 z-20 border-b border-line bg-bg">
    <div class="page flex h-16 items-center justify-between">
      <RouterLink
        to="/"
        class="flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.01em] text-ink"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11.5" cy="12.5" r="7.5" stroke="#0075DE" stroke-width="2" />
          <g class="logo-orbit">
            <circle cx="19" cy="6.5" r="2.4" fill="#0a0a0a" />
          </g>
        </svg>
        Orbit
      </RouterLink>
      <nav class="hidden items-center gap-7 text-[14px] text-muted md:flex" aria-label="Primary">
        <RouterLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="hover:text-ink"
          active-class="text-ink"
          exact-active-class="text-ink"
        >{{ link.label }}</RouterLink>
      </nav>
      <div class="flex items-center gap-3">
        <a
          class="hidden text-[14px] text-muted hover:text-ink sm:inline"
          href="https://github.com/calpa/orbit"
        >GitHub ↗</a>
        <RouterLink
          class="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[14px] font-medium text-white hover:bg-brand-deep"
          to="/run"
        >Run the demo</RouterLink>
      </div>
    </div>
    <div class="page flex gap-5 overflow-x-auto border-t border-line py-2 text-[13px] text-muted md:hidden">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        class="shrink-0 hover:text-ink"
        active-class="text-ink font-medium"
        exact-active-class="text-ink font-medium"
      >{{ link.label }}</RouterLink>
    </div>
  </header>
</template>
