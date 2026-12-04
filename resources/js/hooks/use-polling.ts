import { useEffect, useRef } from 'react';

type Options = {
    /** Set false to stop polling (for example while there is nothing to watch). Default true. */
    enabled?: boolean;
    /** Skip polling while the tab or phone screen is hidden, and refresh at once when it comes back. Default true. */
    pauseWhenHidden?: boolean;
    /** Run once straight away, then keep polling. Default true. */
    immediate?: boolean;
    /** The longest wait after repeated failures, in ms. Default 30 000. */
    maxBackoffMs?: number;
};

/**
 * Polls `task` in a way that is gentle on the server.
 *
 * Compared with a bare setInterval:
 *  - One request at a time: the next wait only starts when the previous request has finished, so a slow server
 *    is never buried under a pile of requests that all arrived before the first one was answered.
 *  - Self-slowing: if a request took longer than the interval, the next wait is stretched to match.
 *  - Backs off on failure: the task returns false (or throws) when the request failed; the wait then doubles
 *    (up to maxBackoffMs) until it works again. This also covers "429 Too many requests".
 *  - Pauses when the tab is hidden (unless told not to) and refreshes immediately when it is shown again.
 *  - Waits for the connection when the device is offline, and refreshes immediately when it comes back.
 *  - A little random jitter (+/-10%) so many devices that opened the page together do not all hit at once.
 *
 * `task` should return false when the request failed; anything else (true, undefined) counts as success.
 * The latest `task` is always used, so it does not need to be memoised. Changing `intervalMs` restarts the loop.
 */
export function usePolling(
    task: () => Promise<boolean | void>,
    intervalMs: number,
    {
        enabled = true,
        pauseWhenHidden = true,
        immediate = true,
        maxBackoffMs = 30_000,
    }: Options = {},
) {
    const latest = useRef(task);

    useEffect(() => {
        latest.current = task;
    });

    useEffect(() => {
        if (!enabled) return;

        let stopped = false;
        let running = false;
        let failures = 0;
        let lastDurationMs = 0;
        let timer: number | undefined;

        const nextDelay = () => {
            // Give a slow server room: never poll faster than 1.5x how long the last request took.
            const base = Math.max(
                intervalMs,
                Math.min(lastDurationMs * 1.5, maxBackoffMs),
            );
            const wait =
                failures > 0
                    ? Math.min(maxBackoffMs, base * 2 ** failures)
                    : base;

            return wait * (0.9 + Math.random() * 0.2);
        };

        const schedule = () => {
            window.clearTimeout(timer);

            if (!stopped) timer = window.setTimeout(run, nextDelay());
        };

        async function run() {
            if (stopped || running) return;

            // Hidden: do nothing now; the visibilitychange listener below restarts the loop.
            if (pauseWhenHidden && document.hidden) return;

            // Offline: wait; the online listener below restarts the loop.
            if (navigator.onLine === false) return;

            running = true;
            const started = performance.now();
            let ok = true;

            try {
                ok = (await latest.current()) !== false;
            } catch {
                ok = false;
            }

            lastDurationMs = performance.now() - started;
            running = false;
            failures = ok ? 0 : Math.min(failures + 1, 6);
            schedule();
        }

        const restartNow = () => {
            window.clearTimeout(timer);
            void run();
        };

        const onVisible = () => {
            if (!document.hidden) restartNow();
        };

        const onOnline = () => {
            failures = 0;
            restartNow();
        };

        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('online', onOnline);

        if (immediate) void run();
        else schedule();

        return () => {
            stopped = true;
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('online', onOnline);
        };
    }, [enabled, intervalMs, pauseWhenHidden, immediate, maxBackoffMs]);
}