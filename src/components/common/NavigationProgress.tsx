"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  completeNavigationProgress,
  shouldHoldRouteCompletion,
  startNavigationProgress,
} from "@/utils/navigationProgress";

function isInternalNavigation(anchor: HTMLAnchorElement): boolean {
  const href = anchor.getAttribute("href");
  if (
    !href ||
    href.startsWith("#") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  ) {
    return false;
  }
  if (anchor.target === "_blank" || anchor.hasAttribute("download")) {
    return false;
  }

  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) {
      return false;
    }
    const current = window.location.pathname + window.location.search;
    const next = url.pathname + url.search;
    return current !== next;
  } catch {
    return false;
  }
}

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (shouldHoldRouteCompletion()) return;
    completeNavigationProgress();
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;

      const target = event.target as Element | null;
      if (!target) return;

      // Buttons / inputs inside a Link (e.g. product-card add-to-cart) are not navigation.
      if (
        target.closest(
          "button, [role='button'], input, select, textarea, label",
        )
      ) {
        return;
      }

      const anchor = target.closest("a");
      if (!anchor || !isInternalNavigation(anchor)) return;

      startNavigationProgress();
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return null;
}

export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}
