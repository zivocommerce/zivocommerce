"use client";

import { useEffect, useRef, type ReactNode } from "react";

type HomeRevealProps = {
  children: ReactNode;
  className?: string;
  /** Stagger delay in ms once visible */
  delayMs?: number;
};

/**
 * One-shot scroll reveal for home sections. Respects prefers-reduced-motion.
 */
export default function HomeReveal({
  children,
  className = "",
  delayMs = 0,
}: HomeRevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      typeof IntersectionObserver !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    // Server HTML and already visible sections stay readable during hydration.
    let observer: IntersectionObserver | undefined;
    try {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (
              entry.isIntersecting ||
              entry.boundingClientRect.top < window.innerHeight
            ) {
              el.classList.remove("zivo-flag-waiting");
              observer?.disconnect();
              break;
            }
            el.classList.add("zivo-flag-waiting");
          }
        },
        { threshold: 0, rootMargin: "0px 0px -8% 0px" },
      );
      observer.observe(el);
    } catch {
      observer?.disconnect();
      return;
    }

    return () => {
      observer?.disconnect();
      el.classList.remove("zivo-flag-waiting");
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`zivo-start-unveil${className ? ` ${className}` : ""}`}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}
