<script setup lang="ts">
defineProps<{
  eyebrow: string;
  index: string;
  title: string;
  accent?: string;
  lede: string;
}>();
</script>

<template>
  <section class="page-hero">
    <div class="hero-mesh" aria-hidden="true"></div>
    <div class="hero-grid" aria-hidden="true"></div>
    <svg class="page-hero-ring" viewBox="0 0 640 640" fill="none" aria-hidden="true">
      <circle cx="320" cy="320" r="250" stroke="rgba(99,91,255,0.16)" stroke-width="1" />
      <circle cx="320" cy="320" r="180" stroke="rgba(0,135,108,0.16)" stroke-width="1" stroke-dasharray="4 9" />
      <circle cx="320" cy="320" r="300" stroke="rgba(99,91,255,0.10)" stroke-width="1" stroke-dasharray="2 10" />
      <circle cx="520" cy="200" r="7" fill="#00a88a" />
      <circle cx="170" cy="430" r="5" fill="#635bff" />
      <circle cx="395" cy="82" r="4" fill="#d98300" />
    </svg>
    <div class="page relative py-14 sm:py-20">
      <div class="grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:items-end">
        <div class="relative z-10">
          <span class="eyebrow hero-enter enter-1">
            <span class="live-dot inline-block size-1.5 rounded-full bg-accent"></span>
            {{ eyebrow }}
          </span>
          <h1 class="hero-enter enter-2 mt-6 max-w-[17ch] font-display text-[clamp(2.6rem,6.2vw,5.2rem)] leading-[0.94] font-bold tracking-[-0.055em] text-ink">
            {{ title }}
            <span v-if="accent" class="text-gradient">{{ accent }}</span>
          </h1>
          <p class="hero-enter enter-3 mt-6 max-w-[56ch] text-[17px] leading-[1.65] text-muted">{{ lede }}</p>
          <div v-if="$slots.default" class="hero-enter enter-4 mt-8">
            <slot />
          </div>
        </div>
        <div class="relative hidden justify-self-end lg:block" aria-hidden="true">
          <span class="font-mono text-[clamp(5.5rem,10vw,9.5rem)] leading-none font-medium tracking-[-0.07em] text-ink/[0.06]">
            {{ index }}
          </span>
          <span class="absolute right-0 -bottom-2 font-mono text-[11px] tracking-[0.2em] whitespace-nowrap text-dim uppercase">
            {{ index }} — Orbit / Testnet
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
