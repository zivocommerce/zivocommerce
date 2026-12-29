export const jobIntervalsMs = {
  orders: 10 * 60_000,
} as const;

export type Job = {
  name: string;
  intervalMs: number;
  run: () => Promise<void>;
};

// Each job has its own timer. Skip overlapping ticks while a run is pending.
export function schedule(job: Job) {
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      await job.run();
    } catch {
      console.error(job.name, "failed. Retrying on the next tick.");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(tick, job.intervalMs);
  void tick();
  return () => clearInterval(timer);
}

export function nextStatsTime(now: Date) {
  const next = new Date(now);
  next.setUTCHours(0, 10, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}
export function scheduleStats(run: (scheduledTime: Date) => Promise<void>) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  function arm() {
    const now = new Date();
    const next = nextStatsTime(now);
    timer = setTimeout(async () => {
      try {
        await run(next);
      } catch {
        console.error(
          "Daily aggregation failed. Replay the missed date with jobs:aggregate-stats.",
        );
      } finally {
        if (!stopped) arm();
      }
    }, next.getTime() - now.getTime());
  }
  arm();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
