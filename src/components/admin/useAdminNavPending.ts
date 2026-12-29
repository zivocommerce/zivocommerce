"use client";

import { useState, type MouseEvent } from "react";
import { startNavigationProgress } from "@/utils/navigationProgress";

export function isModifiedClick(event: MouseEvent) {
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}

/** Shared click pending + top progress bar for admin list navigation. */
export function useAdminNavPending() {
  const [pending, setPending] = useState(false);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (isModifiedClick(event)) return;
    if (pending) {
      event.preventDefault();
      return;
    }
    setPending(true);
    startNavigationProgress();
  };

  return { pending, handleClick };
}
