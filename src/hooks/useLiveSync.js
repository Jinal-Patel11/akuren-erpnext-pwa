import { useEffect, useRef } from 'react';

export const LIVE_SYNC_EVENT = 'akuren:live-sync';

export function triggerLiveSync(detail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LIVE_SYNC_EVENT, { detail }));
}

/**
 * Re-run data fetches whenever data mutates, the tab gains focus, connectivity returns,
 * or periodic background sync fires so changes sync across all devices.
 */
export function useLiveSync(callback) {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    const handler = (event) => cbRef.current?.(event?.detail || {});
    window.addEventListener(LIVE_SYNC_EVENT, handler);
    return () => window.removeEventListener(LIVE_SYNC_EVENT, handler);
  }, []);
}
