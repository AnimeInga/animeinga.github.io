interface Scheduler {
  setInterval: (callback: () => void, interval: number) => number;
  clearInterval: (id: number) => void;
}

interface TvPollerConfig {
  refresh: () => void;
  scheduler: Scheduler;
  intervalMs?: number;
}

export function createTvPoller({refresh, scheduler, intervalMs = 15000}: TvPollerConfig) {
  let timer: number | null = null;
  return {
    start() {
      if (timer !== null) return;
      timer = scheduler.setInterval(refresh, intervalMs);
    },
    stop() {
      if (timer === null) return;
      scheduler.clearInterval(timer);
      timer = null;
    },
    isRunning: () => timer !== null,
  };
}
