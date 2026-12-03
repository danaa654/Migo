import { useEffect } from 'react';

/** Keeps the screen on while `active`, so the page keeps sending GPS. Silently does nothing where the browser lacks the API. */
export function useWakeLock(active: boolean) {
    useEffect(() => {
        if (!active || !('wakeLock' in navigator)) return;
        let lock: WakeLockSentinel | null = null;
        let cancelled = false;

        const request = async () => {
            try {
                lock = await navigator.wakeLock.request('screen');
                if (cancelled) void lock.release();
            } catch {
                /* denied (e.g. battery saver): not critical */
            }
        };
        // The browser releases the lock when the tab is hidden (for example while using Waze), so ask again on return.
        const onVisible = () => {
            if (document.visibilityState === 'visible') void request();
        };

        void request();
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisible);
            void lock?.release();
        };
    }, [active]);
}
