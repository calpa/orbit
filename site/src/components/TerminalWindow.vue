<script setup lang="ts">
defineProps<{ title?: string; badge?: string }>();
</script>

<template>
  <div class="terminal">
    <div class="terminal-bar">
      <div class="terminal-dots" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <span class="font-mono text-[11px] text-[#8b9cba]">{{ title ?? "orbit" }}</span>
      <span v-if="badge" class="ml-auto font-mono text-[10px] tracking-[0.08em] text-[#35e7c2] uppercase">
        {{ badge }}
      </span>
    </div>
    <div class="terminal-body">
      <slot />
    </div>
  </div>
</template>
