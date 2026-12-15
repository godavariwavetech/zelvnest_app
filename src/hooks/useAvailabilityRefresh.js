import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

// How often an open product screen re-asks the backend for availability. Shops
// open/close and product time windows start/end on the minute, so a screen left
// open shows the change within about a minute.
export const AVAILABILITY_REFRESH_MS = 60 * 1000;

/**
 * Re-runs `refresh` every AVAILABILITY_REFRESH_MS while `active` is true and the
 * app is in the foreground, and once more whenever the app comes back to the
 * foreground. The screen's refresh should reload silently (no full-screen
 * spinner); the backend recomputes every status on each call, so nothing is
 * calculated on the phone.
 */
export function useAvailabilityRefresh(active, refresh, intervalMs = AVAILABILITY_REFRESH_MS) {
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!active) return undefined;
    let appState = AppState.currentState;
    const run = () => {
      if (appState === 'active' && refreshRef.current) refreshRef.current();
    };
    const timer = setInterval(run, intervalMs);
    const sub = AppState.addEventListener('change', next => {
      const cameBack = appState !== 'active' && next === 'active';
      appState = next;
      if (cameBack) run();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [active, intervalMs]);
}
