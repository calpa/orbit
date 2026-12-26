import { onBeforeUnmount, onMounted } from "vue";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let registered = false;

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function registerScrollTrigger(): void {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger);
  registered = true;
}

/**
 * Page-level motion for every route: hero entrance timeline, scroll-triggered
 * section headings and card batches, count-up numbers ([data-count]) and a
 * subtle parallax-free reveal for list rows. Skipped entirely when the user
 * prefers reduced motion, and fully reverted when the route unmounts.
 */
export function usePageMotion(): void {
  let ctx: gsap.Context | undefined;

  onMounted(() => {
    if (typeof window === "undefined" || reducedMotion()) return;
    registerScrollTrigger();

    ctx = gsap.context(() => {
      // 1. Hero entrance: eyebrow, h1, lede, buttons and stats slide up as one timeline.
      const heroParts = gsap.utils.toArray<HTMLElement>(
        "main > section:first-of-type .eyebrow, main > section:first-of-type .eyebrow-dark, main > section:first-of-type h1, main > section:first-of-type .lede, main > section:first-of-type .btn-primary, main > section:first-of-type .btn-secondary, main > section:first-of-type .btn-accent, main > section:first-of-type .btn-outline-light, main > section:first-of-type dl",
      );
      if (heroParts.length > 0) {
        gsap.from(heroParts, {
          y: 26,
          opacity: 0,
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.08,
        });
      }

      // 2. Section headings and ledes fade up as they enter the viewport.
      ScrollTrigger.batch("main section h2, main section .lede", {
        start: "top 88%",
        once: true,
        onEnter: (batch) =>
          gsap.from(batch, {
            y: 20,
            opacity: 0,
            duration: 0.65,
            stagger: 0.06,
            ease: "power2.out",
            overwrite: true,
          }),
      });

      // 3. Cards and bento tiles reveal in small staggered batches.
      ScrollTrigger.batch("main .card, main .tile", {
        start: "top 90%",
        once: true,
        onEnter: (batch) =>
          gsap.from(batch, {
            y: 20,
            opacity: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: "power2.out",
            overwrite: true,
          }),
      });

      // 4. Evidence rows, timeline items and ADR rows slide in left-to-right.
      ScrollTrigger.batch("main ol > li, main details", {
        start: "top 92%",
        once: true,
        onEnter: (batch) =>
          gsap.from(batch, {
            x: -14,
            opacity: 0,
            duration: 0.5,
            stagger: 0.05,
            ease: "power2.out",
            overwrite: true,
          }),
      });

      // 5. Count-up numbers where a page marks them with data-count.
      gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
        const target = Number(el.dataset.count ?? "");
        if (!Number.isFinite(target)) return;
        const prefix = el.dataset.countPrefix ?? "";
        const suffix = el.dataset.countSuffix ?? "";
        const state = { value: 0 };
        gsap.to(state, {
          value: target,
          duration: 1.1,
          ease: "power2.out",
          scrollTrigger: { trigger: el, start: "top 95%", once: true },
          onStart: () => {
            el.textContent = `${prefix}0${suffix}`;
          },
          onUpdate: () => {
            el.textContent = `${prefix}${Math.round(state.value).toLocaleString("en-US")}${suffix}`;
          },
          onComplete: () => {
            el.textContent = `${prefix}${target.toLocaleString("en-US")}${suffix}`;
          },
        });
      });
    });
  });

  onBeforeUnmount(() => {
    ctx?.revert();
    ctx = undefined;
  });
}
