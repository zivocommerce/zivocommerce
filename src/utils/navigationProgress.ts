import NProgress from "nprogress";

let holdUntilComplete = false;
let progressGeneration = 0;

NProgress.configure({
  showSpinner: false,
  trickleSpeed: 120,
  minimum: 0.12,
  easing: "ease",
  speed: 280,
});

/**
 * Start the top progress bar. Use `hold: true` when async work continues after the route change.
 * Returns a token so callers can tell whether a later start replaced this one.
 */
export function startNavigationProgress(options?: { hold?: boolean }): number {
  if (options?.hold) {
    holdUntilComplete = true;
  }
  progressGeneration += 1;
  // start() schedules another trickle loop every call; keep a single loop.
  if (!NProgress.isStarted()) {
    NProgress.start();
  }
  return progressGeneration;
}

/** True when `token` is still the latest startNavigationProgress call. */
export function isCurrentNavigationProgress(token: number): boolean {
  return token === progressGeneration;
}

/** Finish the progress bar and release any route hold. */
export function completeNavigationProgress() {
  holdUntilComplete = false;
  NProgress.done();
}

/** Whether NavigationProgress should skip auto-complete on pathname change. */
export function shouldHoldRouteCompletion() {
  return holdUntilComplete;
}

/**
 * Run an async admin mutation with the top progress bar visible.
 * Use for long saves where the submit button may be off-screen.
 */
export async function withNavigationProgress<T>(
  work: () => Promise<T>,
): Promise<T> {
  startNavigationProgress({ hold: true });
  try {
    return await work();
  } finally {
    completeNavigationProgress();
  }
}
