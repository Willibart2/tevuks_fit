// Timestamp-based step timer. It never counts ticks: every value is computed from
// Date.now()-style timestamps, so it stays correct after the screen was locked,
// the app was in the background or the page was reloaded (state is persisted).

export interface TimerStep {
  /** Free-form kind, e.g. 'work' | 'rest' | 'roundRest' | 'segment' | 'prepare'. */
  kind: string;
  durationMs: number;
  /** Anything the UI needs to show for this step (exercise id, label …). */
  data?: Record<string, unknown>;
}

export interface TimerState {
  steps: TimerStep[];
  /** Index of the current step (steps.length when finished). */
  index: number;
  /** Timestamp at which the current step started (shifted by pauses and added time). */
  stepStartedAt: number;
  /** Timestamp at which the timer was paused, or null while running. */
  pausedAt: number | null;
}

export interface TimerSnapshot {
  state: TimerState;
  index: number;
  step: TimerStep | null;
  elapsedMs: number;
  remainingMs: number;
  finished: boolean;
  /** Total remaining time over all steps. */
  totalRemainingMs: number;
}

export function startTimer(steps: TimerStep[], now: number): TimerState {
  return { steps, index: 0, stepStartedAt: now, pausedAt: null };
}

/** Moves the state forward over all steps that have already ended. */
export function advance(state: TimerState, now: number): TimerState {
  const t = state.pausedAt ?? now;
  let { index, stepStartedAt } = state;
  while (index < state.steps.length) {
    const end = stepStartedAt + state.steps[index].durationMs;
    if (t < end) break;
    stepStartedAt = end;
    index++;
  }
  if (index === state.index && stepStartedAt === state.stepStartedAt) return state;
  return { ...state, index, stepStartedAt };
}

export function snapshot(state: TimerState, now: number): TimerSnapshot {
  const s = advance(state, now);
  const t = s.pausedAt ?? now;
  const finished = s.index >= s.steps.length;
  const step = finished ? null : s.steps[s.index];
  const elapsedMs = finished ? 0 : Math.max(0, t - s.stepStartedAt);
  const remainingMs = finished || !step ? 0 : Math.max(0, step.durationMs - elapsedMs);
  let totalRemainingMs = remainingMs;
  for (let i = s.index + 1; i < s.steps.length; i++) totalRemainingMs += s.steps[i].durationMs;
  return { state: s, index: s.index, step, elapsedMs, remainingMs, finished, totalRemainingMs };
}

export function pause(state: TimerState, now: number): TimerState {
  if (state.pausedAt !== null) return state;
  return { ...advance(state, now), pausedAt: now };
}

export function resume(state: TimerState, now: number): TimerState {
  if (state.pausedAt === null) return state;
  return { ...state, stepStartedAt: state.stepStartedAt + (now - state.pausedAt), pausedAt: null };
}

/** Ends the current step now and starts the next one. */
export function skipStep(state: TimerState, now: number): TimerState {
  const s = advance(state, now);
  if (s.index >= s.steps.length) return s;
  const t = s.pausedAt ?? now;
  return { ...s, index: s.index + 1, stepStartedAt: t };
}

/**
 * Adds (or with a negative value removes) time to the current step by making
 * the step longer. (Shifting the start time instead would be clipped when more
 * time is added than has already passed.)
 */
export function addTime(state: TimerState, ms: number, now: number): TimerState {
  const s = advance(state, now);
  if (s.index >= s.steps.length) return s;
  const steps = s.steps.map((st, i) => (i === s.index ? { ...st, durationMs: Math.max(0, st.durationMs + ms) } : st));
  return { ...s, steps };
}

export function totalDurationMs(steps: TimerStep[]): number {
  return steps.reduce((sum, s) => sum + s.durationMs, 0);
}

/**
 * Which signal to play between two snapshots: a short beep when 3, 2 or 1
 * whole seconds remain, a long one when a step ended. Comparing snapshots
 * (instead of counting ticks) means a missed tick never causes a double beep,
 * and after a long pause (locked screen) only one end signal is played.
 */
export type Cue = 'tick' | 'end' | null;

export function cueBetween(prev: TimerSnapshot | null, next: TimerSnapshot): Cue {
  if (!prev) return null;
  if (next.index !== prev.index) return 'end';
  if (next.finished) return null;
  const before = Math.ceil(prev.remainingMs / 1000);
  const after = Math.ceil(next.remainingMs / 1000);
  if (after < before && after >= 1 && after <= 3) return 'tick';
  return null;
}

/** "1:05" style formatting (minutes may exceed 59). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
