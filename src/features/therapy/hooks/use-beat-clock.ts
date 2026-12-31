import { useEffect, useState } from 'react';

import type { ClockSnapshot } from '@/features/therapy/hooks/use-session-audio';

const POLL_INTERVAL_MS = 32;

export function useBeatClock(
  getSnapshot: () => ClockSnapshot | null,
  beatMs: number,
  active: boolean
): number {
  const [beatIndex, setBeatIndex] = useState(-1);

  useEffect(() => {
    if (!active || beatMs <= 0) return;

    let epoch = Number.NaN;
    let wraps = 0;
    let previousMs = 0;
    let lastIndex = -1;

    const timer = setInterval(() => {
      const snapshot = getSnapshot();
      if (!snapshot) {
        if (lastIndex !== -1) {
          lastIndex = -1;
          setBeatIndex(-1);
        }
        return;
      }

      if (snapshot.epoch !== epoch) {
        epoch = snapshot.epoch;
        wraps = 0;
        previousMs = snapshot.timeMs;
      }

      if (snapshot.loops && snapshot.timeMs < previousMs - beatMs * 0.5) {
        wraps += 1;
      }
      previousMs = snapshot.timeMs;

      const index =
        (snapshot.loops ? wraps : 0) + Math.floor(snapshot.timeMs / beatMs + 0.0001);
      if (index !== lastIndex) {
        lastIndex = index;
        setBeatIndex(index);
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [active, beatMs, getSnapshot]);

  return beatIndex;
}
