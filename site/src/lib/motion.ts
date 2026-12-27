import { onBeforeUnmount, onMounted } from "vue";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

const REVEAL_SELECTOR =
  "main section h2, main section .lede, main .card, main .tile, main ol > li, main details";

/**
 * Lightweight page motion: hero entrance is CSS only; below-the-fold headings,
 * cards, tiles and rows get a one-off IntersectionObserver reveal, and
 * [data-count] elements count up once when first seen. No GSAP, no scroll
 * listeners, no layout-triggering animation.
 */
export function usePageMotion(): void {
  let revealObserver: IntersectionObserver | undefined;
  let countObserver: IntersectionObserver | undefined;
  const revealed = new Set<HTMLElement>();
  const counterFrames = new Map<HTMLElement, number>();

  const finishCount = (el: HTMLElement, target: number): void => {
    const prefix = el.dataset.countPrefix ?? "";
    const suffix = el.dataset.countSuffix ?? "";
    el.textContent = `${prefix}${target.toLocaleString("en-US")}${suffix}`;
  };

  const startCount = (el: HTMLElement, target: number): void => {
    if (counterFrames.has(el)) return;
    const prefix = el.dataset.countPrefix ?? "";
    const suffix = el.dataset.countSuffix ?? "";
    const started = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      el.textContent = `${prefix}${Math.round(target * eased).toLocaleString("en-US")}${suffix}`;
      if (progress < 1) {
        counterFrames.set(el, requestAnimationFrame(tick));
      } else {
        counterFrames.delete(el);
        finishCount(el, target);
      }
    };
    counterFrames.set(el, requestAnimationFrame(tick));
  };

  onMounted(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return;

    const viewportLimit = window.innerHeight * 0.92;
    const targets = Array.from(document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)).filter(
      (el) => {
        if (el.closest("main > section:first-of-type")) return false;
        const rect = el.getBoundingClientRect();
        if (rect.top < viewportLimit) return false;
        el.classList.add("reveal");
        revealed.add(el);
        return true;
      },
    );

    if (targets.length > 0 && "IntersectionObserver" in window) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          let index = 0;
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            el.style.transitionDelay = `${Math.min(index * 55, 220)}ms`;
            el.classList.add("is-visible");
            index += 1;
            revealObserver?.unobserve(el);
            const cleanup = (event: TransitionEvent) => {
              if (event.target !== el || event.propertyName !== "opacity") return;
              el.removeEventListener("transitionend", cleanup);
              el.classList.remove("reveal", "is-visible");
              el.style.transitionDelay = "";
              revealed.delete(el);
            };
            el.addEventListener("transitionend", cleanup);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      for (const el of targets) revealObserver.observe(el);
    }

    const counters = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
    if (counters.length > 0 && "IntersectionObserver" in window) {
      for (const el of counters) {
        const target = Number(el.dataset.count ?? "");
        if (!Number.isFinite(target)) continue;
        el.textContent = `${el.dataset.countPrefix ?? ""}0${el.dataset.countSuffix ?? ""}`;
      }
      countObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            countObserver?.unobserve(el);
            const target = Number(el.dataset.count ?? "");
            if (Number.isFinite(target)) startCount(el, target);
          }
        },
        { threshold: 0.35 },
      );
      for (const el of counters) countObserver.observe(el);
    }
  });

  onBeforeUnmount(() => {
    revealObserver?.disconnect();
    revealObserver = undefined;
    countObserver?.disconnect();
    countObserver = undefined;
    for (const frame of counterFrames.values()) cancelAnimationFrame(frame);
    counterFrames.clear();
    for (const el of revealed) {
      el.classList.remove("reveal", "is-visible");
      el.style.transitionDelay = "";
    }
    revealed.clear();
  });
}
