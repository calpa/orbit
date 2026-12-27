<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { explorerTx, short } from "../data/evidence";

const root = ref<HTMLDivElement | null>(null);
let observer: IntersectionObserver | undefined;

onMounted(() => {
  const el = root.value;
  if (!el || typeof window === "undefined" || !("IntersectionObserver" in window)) return;
  observer = new IntersectionObserver(
    (entries) => {
      el.classList.toggle("ticker-paused", !entries[0]?.isIntersecting);
    },
    { threshold: 0 },
  );
  observer.observe(el);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = undefined;
});

const items = [
  { label: "SpendPolicy init", hash: "180b38e85d67fc00eaf758ab155c5bc438071b984fc5e326ce1e75c287e08540" },
  { label: "Policy authorize", hash: "2169086189be4ac765b2be6e9d0e167f70d51a6863650cb4ac3e9f837be42529" },
  { label: "x402 inference", hash: "fcffa282ae8afa53c509e6d3574cac2aa408eba19ce1166783293dba27a248ef" },
  { label: "Escrow accept", hash: "7587eb616296d59a8c54517e49ae67465aac71473a0f1abe963fb18f41e465e3" },
  { label: "PolicyVault pay", hash: "27ac61b37ff1cf4015ef6e863d081e4bd11265343dd0064ee5601c63e72a28dc" },
  { label: "Audit anchor", hash: "97ff2e350b8b29e110a1eba3a8f6dc786d4ce64b336d0ee78c74d2844fde68ea" },
  { label: "Noir proof verified", hash: "0d595a231fa0a15e54e77f966891b3ec119814537b92aaf6c4d98ba72d0d240d" },
  { label: "Channel close", hash: "2c25ee8dd7d176cfe531653b5661029ff153043e2b91d7069b78e084a817f3dc" },
];
</script>

<template>
  <div ref="root" class="ticker" aria-label="Verified Testnet transactions">
    <div class="ticker-track">
      <template v-for="group in 2" :key="group">
        <span
          class="mr-4 px-1 font-mono text-[10px] tracking-[0.16em] text-dim uppercase"
          :aria-hidden="group === 2"
        >
          {{ group === 1 ? "Verified on Testnet" : "" }}
        </span>
        <a
          v-for="item in items"
          :key="`${group}-${item.hash}`"
          class="ticker-item"
          :href="explorerTx(item.hash)"
          :aria-hidden="group === 2"
          :tabindex="group === 2 ? -1 : 0"
        >
          <span class="ticker-dot"></span>
          <span>{{ item.label }}</span>
          <span class="text-dim">{{ short(item.hash) }} ↗</span>
        </a>
      </template>
    </div>
  </div>
</template>
