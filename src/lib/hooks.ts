import { useEffect, useRef, useState } from 'react';
import { cueBetween, snapshot, type TimerSnapshot, type TimerState } from '../logic/timer';
import { signalEnd, signalTick, type FeedbackPrefs } from './feedback';

/** Current time, refreshed several times per second while `active`. */
export function useNow(active = true, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, intervalMs);
    // Recompute immediately when coming back from the lock screen.
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    tick();
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active, intervalMs]);
  return now;
}

/** Keeps the screen on while a workout runs (where supported). */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* denied, e.g. battery saver */
      }
    };
    void request();
    // The lock is released when the page is hidden; take it again on return.
    const onVisible = () => {
      if (!cancelled && document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [enabled]);
}

/**
 * Snapshot of a timer at `now` plus sound/vibration on 3-2-1 and step ends.
 * `onStepChange` fires once when the timer moved to another step or finished.
 */
export function useTimer(
  timer: TimerState | null,
  now: number,
  prefs: FeedbackPrefs,
  onStepChange?: (snap: TimerSnapshot) => void,
): TimerSnapshot | null {
  const snap = timer ? snapshot(timer, now) : null;
  const prev = useRef<TimerSnapshot | null>(null);
  const timerRef = useRef<TimerState | null>(null);
  useEffect(() => {
    if (!snap) {
      prev.current = null;
      timerRef.current = null;
      return;
    }
    // A new timer (e.g. a new rest) starts without a cue.
    if (timerRef.current !== timer && (timerRef.current?.steps !== timer?.steps)) {
      timerRef.current = timer;
      prev.current = snap;
      return;
    }
    timerRef.current = timer;
    const cue = cueBetween(prev.current, snap);
    if (cue === 'tick') signalTick(prefs);
    if (cue === 'end') {
      signalEnd(prefs);
      onStepChange?.(snap);
    }
    prev.current = snap;
  });
  return snap;
}
