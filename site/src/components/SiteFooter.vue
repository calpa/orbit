<template>
  <footer class="border-t border-line bg-surface">
    <div
      class="page flex flex-col gap-4 py-9 text-[13px] text-dim sm:flex-row sm:items-center sm:justify-between"
    >
      <p class="flex items-center gap-2">
        <span class="live-dot inline-block size-1.5 rounded-full bg-accent"></span>
        Orbit is Testnet-only in this submission. Not audited; not Mainnet.
      </p>
      <nav class="flex flex-wrap gap-x-5 gap-y-2 font-medium" aria-label="Repository">
        <a class="hover:text-ink" href="https://github.com/calpa/orbit">GitHub</a>
        <a class="hover:text-ink" href="https://github.com/calpa/orbit/blob/main/README.md">README</a>
        <a class="hover:text-ink" href="https://github.com/calpa/orbit/blob/main/docs/security.md">
          Security
        </a>
        <a class="hover:text-ink" href="https://github.com/calpa/orbit/blob/main/docs/progress.md">
          Build log
        </a>
        <a class="hover:text-ink" href="https://github.com/calpa/orbit/blob/main/LICENSE">MIT</a>
      </nav>
    </div>
  </footer>
</template>
