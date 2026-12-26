<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ name: string }>();

const paths: Record<string, string[]> = {
  shield: [
    "M12 3l7 3v5.2c0 4.4-2.9 7.9-7 9.8-4.1-1.9-7-5.4-7-9.8V6l7-3z",
    "m9 12.2 2 2 4-4.2",
  ],
  vault: [
    "M4 6.5h16v11H4z",
    "M8 6.5v11",
    "M16 6.5v11",
    "M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  ],
  rails: [
    "M4 7h16",
    "M4 12h16",
    "M4 17h16",
    "M8 5v4",
    "M16 10v4",
    "M11 15v4",
  ],
  audit: [
    "M5 4h9l5 5v11H5z",
    "M14 4v5h5",
    "M8.5 13h7",
    "M8.5 16.5h4.5",
  ],
  proof: [
    "M12 3l7.5 4.3v8.6L12 20.2 4.5 15.9V7.3L12 3z",
    "m8.8 12.1 2.2 2.2 4.3-4.5",
  ],
  mcp: ["M4 6h16v12H4z", "m7.5 9.5 2.5 2.5-2.5 2.5", "M12.5 14h4"],
  bolt: ["M13 2 4.5 13.5H11l-1 8.5 9.5-12H13z"],
  lock: ["M6 10h12v10H6z", "M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10"],
  check: ["m5 12 4.2 4.2L19 6.5"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  terminal: ["M4 5h16v14H4z", "m7 9 2.5 2.5L7 14", "M12.5 14h4"],
  spark: ["M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z"],
  globe: [
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    "M3.5 12h17",
    "M12 3c2.5 2.5 3.7 5.5 3.7 9s-1.2 6.5-3.7 9c-2.5-2.5-3.7-5.5-3.7-9S9.5 5.5 12 3z",
  ],
  layers: ["m12 3 9 5-9 5-9-5 9-5z", "m3 13 9 5 9-5", "m3 16.5 9 5 9-5"],
  pulse: ["M3 12h4l2.2-6 4 12 2.3-6H21"],
  fingerprint: [
    "M12 4a8 8 0 0 0-8 8",
    "M20 12a8 8 0 0 0-8-8",
    "M7.5 20a11 11 0 0 0 1.5-5.5A3 3 0 0 1 12 11.5a3 3 0 0 1 3 3c0 2 .5 4 1.5 5.5",
    "M5.5 16.5A8 8 0 0 0 7 12a5 5 0 0 1 10 0",
  ],
  orbit: [
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    "M4.4 15.2C2.6 17 2 18.8 3.2 19.9c2 2 7.6-1.4 12.5-6.3S22 3.3 20 1.3c-1.1-1.1-3-.5-4.7 1.3",
  ],
};

const icon = computed(() => paths[props.name] ?? paths.spark);
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="d in icon" :key="d" :d="d" />
  </svg>
</template>
