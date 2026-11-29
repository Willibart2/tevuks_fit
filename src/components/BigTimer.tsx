import { formatClock } from '../logic/timer';

/** Huge countdown, readable from 2 m, with a progress ring. */
export function BigTimer({ remainingMs, totalMs, label }: { remainingMs: number; totalMs: number; label?: string }) {
  const r = 120;
  const c = 2 * Math.PI * r;
  const frac = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0;
  return (
    <div className="big-timer" role="timer" aria-live="off" aria-label={label}>
      <svg viewBox="0 0 280 280" aria-hidden="true">
        <circle cx="140" cy="140" r={r} className="ring-bg" />
        <circle
          cx="140"
          cy="140"
          r={r}
          className="ring-fg"
          strokeDasharray={`${c * frac} ${c}`}
          transform="rotate(-90 140 140)"
        />
      </svg>
      <div className="big-timer-text">
        <span className="big-timer-digits">{formatClock(remainingMs)}</span>
        {label && <span className="big-timer-label">{label}</span>}
      </div>
    </div>
  );
}
