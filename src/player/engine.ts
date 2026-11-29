// State of a running workout and the pure functions that move it forward.
// The whole state is stored in IndexedDB after every change (db/sessions.ts),
// so closing the app or locking the phone never loses progress.
import { getExercise, plan as planData, workouts } from '../data';
import type { Exercise, Location, Workout } from '../data/types';
import type { SetRecord } from '../db/db';
import {
  buildCircuitPlan,
  buildStrengthPlan,
  cardioSteps,
  circuitSteps,
  intervalSteps,
  mobilitySteps,
  plannedStrengthSets,
  type CardioSegment,
  type CircuitPlan,
  type PlanContext,
  type SessionVariant,
  type StrengthPlan,
} from '../logic/sessionPlan';
import { snapshot, startTimer, totalDurationMs, type TimerState, type TimerStep } from '../logic/timer';

interface ActiveBase {
  sessionId: string;
  workoutId: string;
  variant: SessionVariant;
  startedAt: number;
  date: string;
  location: Location;
  /** Paused by the user (whole workout). */
  paused: boolean;
  /** Restart after ≥10 days off: lighter weights (SPEC). */
  restart?: boolean;
  ampel?: 'green' | 'yellow' | 'red';
  ampelReason?: 'sleep' | 'back' | 'energy';
}

export type StrengthStage = 'warmup' | 'set' | 'hold' | 'rest';

export interface StrengthActive extends ActiveBase {
  kind: 'strength';
  plan: StrengthPlan;
  blockIdx: number;
  setIdx: number;
  stage: StrengthStage;
  timer: TimerState | null;
  doneSets: number;
  skippedBlocks: number[];
  /** Value measured by the hold timer (seconds), offered as the set's result. */
  heldSeconds?: number;
}

export interface CircuitActive extends ActiveBase {
  kind: 'circuit';
  plan: CircuitPlan;
  timer: TimerState;
  /** Reps per station in round 1 (optional). */
  round1Reps: Record<number, number>;
}

export interface CardioActive extends ActiveBase {
  kind: 'cardio';
  segments: CardioSegment[];
  intervals: boolean;
  timer: TimerState;
}

export interface MobilityActive extends ActiveBase {
  kind: 'mobility';
  mode: 'video' | 'builtin';
  videoUrl?: string;
  exerciseIds: string[];
  timer: TimerState | null;
}

export type Active = StrengthActive | CircuitActive | CardioActive | MobilityActive;

export function workoutById(id: string): Workout | undefined {
  return workouts.find((w) => w.id === id);
}

// ------------------------------------------------------------------ start

interface StartBase {
  sessionId: string;
  workoutId: string;
  ctx: PlanContext;
  now: number;
  date: string;
  location: Location;
  restart?: boolean;
  ampel?: 'green' | 'yellow' | 'red';
  ampelReason?: 'sleep' | 'back' | 'energy';
}

function base(s: StartBase): ActiveBase {
  return {
    sessionId: s.sessionId,
    workoutId: s.workoutId,
    variant: s.ctx.variant,
    startedAt: s.now,
    date: s.date,
    location: s.location,
    paused: false,
    restart: s.restart,
    ampel: s.ampel,
    ampelReason: s.ampelReason,
  };
}

export function startStrength(s: StartBase): StrengthActive {
  const plan = buildStrengthPlan(workoutById(s.workoutId)!, s.ctx, getExercise);
  const warm = plan.warmupMin > 0;
  return {
    ...base(s),
    kind: 'strength',
    plan,
    blockIdx: 0,
    setIdx: 0,
    stage: warm ? 'warmup' : 'set',
    timer: warm ? startTimer([{ kind: 'warmup', durationMs: plan.warmupMin * 60_000 }], s.now) : null,
    doneSets: 0,
    skippedBlocks: [],
  };
}

export function startCircuit(s: StartBase, level: number): CircuitActive {
  const plan = buildCircuitPlan(workoutById(s.workoutId)!, level, s.ctx);
  return { ...base(s), kind: 'circuit', plan, timer: startTimer(circuitSteps(plan), s.now), round1Reps: {} };
}

export function startCardio(s: StartBase, segments: CardioSegment[], intervalsEquipment?: string): CardioActive {
  const iv = s.ctx.phase.cardio.intervals;
  const steps: TimerStep[] =
    intervalsEquipment && iv && s.ctx.variant !== 'short' ? intervalSteps(iv, intervalsEquipment) : cardioSteps(segments);
  return { ...base(s), kind: 'cardio', segments, intervals: !!intervalsEquipment && !!iv, timer: startTimer(steps, s.now) };
}

export function startMobility(s: StartBase, mode: 'video' | 'builtin', videoUrl?: string): MobilityActive {
  const ids = workoutById(s.workoutId)!.items.map((i) => i.exercise!);
  return {
    ...base(s),
    kind: 'mobility',
    mode,
    videoUrl,
    exerciseIds: ids,
    timer: mode === 'builtin' ? startTimer(mobilitySteps(ids, s.ctx.variant), s.now) : null,
  };
}

// ------------------------------------------------------------------ strength flow

export function currentBlock(a: StrengthActive) {
  return a.plan.blocks[a.blockIdx];
}

/** Next block index that was not skipped, or -1 at the end. */
function nextBlockIdx(a: StrengthActive, from: number): number {
  for (let i = from; i < a.plan.blocks.length; i++) if (!a.skippedBlocks.includes(i)) return i;
  return -1;
}

export function isLastSetOfWorkout(a: StrengthActive): boolean {
  const b = currentBlock(a);
  return a.setIdx >= b.sets - 1 && nextBlockIdx(a, a.blockIdx + 1) === -1;
}

/** After a set was logged: rest, or end of workout (returns null). */
export function afterSet(a: StrengthActive, now: number): StrengthActive | null {
  const b = currentBlock(a);
  const doneSets = a.doneSets + 1;
  let blockIdx = a.blockIdx;
  let setIdx = a.setIdx + 1;
  if (setIdx >= b.sets) {
    blockIdx = nextBlockIdx(a, a.blockIdx + 1);
    setIdx = 0;
    if (blockIdx === -1) return null;
  }
  const restMs = (b.restSec || 60) * 1000;
  return {
    ...a,
    doneSets,
    blockIdx,
    setIdx,
    stage: 'rest',
    heldSeconds: undefined,
    timer: startTimer([{ kind: 'rest', durationMs: restMs }], now),
  };
}

export function skipBlock(a: StrengthActive): StrengthActive | null {
  const skippedBlocks = [...a.skippedBlocks, a.blockIdx];
  const next = nextBlockIdx({ ...a, skippedBlocks }, a.blockIdx + 1);
  if (next === -1) return null;
  return { ...a, skippedBlocks, blockIdx: next, setIdx: 0, stage: 'set', timer: null, heldSeconds: undefined };
}

export function swapExercise(a: StrengthActive, exerciseId: string, variantId?: string): StrengthActive {
  const ex = getExercise(exerciseId);
  const blocks = a.plan.blocks.map((b, i) =>
    i === a.blockIdx ? { ...b, exerciseId, variantId, restSec: ex?.restSec ?? b.restSec } : b,
  );
  return { ...a, plan: { ...a.plan, blocks }, stage: 'set', timer: null, heldSeconds: undefined };
}

/** Swap choices: alternatives, other variants and unlocked steps of the same ladder. */
export function swapOptions(a: StrengthActive): { exerciseId: string; variantId?: string }[] {
  const b = currentBlock(a);
  const ex = getExercise(b.exerciseId);
  const out: { exerciseId: string; variantId?: string }[] = [];
  const add = (exerciseId: string, variantId?: string) => {
    if (exerciseId === b.exerciseId && variantId === b.variantId) return;
    if (getExercise(exerciseId)?.locked) return;
    if (!out.some((o) => o.exerciseId === exerciseId && o.variantId === variantId)) out.push({ exerciseId, variantId });
  };
  if (b.ladderId) for (const step of planData.ladders[b.ladderId].steps) add(step.exercise, step.variant);
  for (const v of ex?.variants ?? []) add(b.exerciseId, v.id);
  for (const alt of ex?.alternatives ?? []) add(alt);
  return out;
}

// ------------------------------------------------------------------ targets

/**
 * Suggested value for the next set: last time's value for that set + 1 rep
 * (or +5 s for timed exercises), within the exercise's range. Stage 3 adds the
 * full progression rules (weight increase, deload).
 */
export function suggestedTarget(ex: Exercise, setIdx: number, last: SetRecord[], currentKg?: number, variantId?: string): number {
  const unit = ex.reps.unit ?? 'reps';
  const prev = last.find((s) => s.setIndex === setIdx) ?? last[last.length - 1];
  const prevValue = prev ? (unit === 'seconds' ? prev.seconds : unit === 'meters' ? prev.meters : prev.reps) : undefined;
  if (prevValue === undefined) return ex.reps.min;
  // New variant (ladder step) or heavier weight: back to the lower end (SPEC).
  if (variantId !== undefined && prev?.variantId !== undefined && variantId !== prev.variantId) return ex.reps.min;
  if (currentKg !== undefined && prev?.weightKg !== undefined) {
    if (currentKg > prev.weightKg + 1e-9) return ex.reps.min;
    if (currentKg < prev.weightKg - 1e-9) return Math.min(ex.reps.max, Math.max(ex.reps.min, prevValue));
  }
  const step = unit === 'seconds' ? (ex.progression.timeStepSec ?? 5) : unit === 'meters' ? 0 : 1;
  return Math.min(ex.reps.max, Math.max(ex.reps.min, prevValue + step));
}

export function suggestedWeight(last: SetRecord[]): number | undefined {
  return last.find((s) => s.weightKg !== undefined)?.weightKg;
}

// ------------------------------------------------------------------ completion

export function doneFraction(a: Active, now: number): number {
  switch (a.kind) {
    case 'strength': {
      const planned = plannedStrengthSets(a.plan);
      return planned === 0 ? 1 : Math.min(1, a.doneSets / planned);
    }
    case 'circuit': {
      const snap = snapshot(a.timer, now);
      const work = a.timer.steps.filter((s) => s.kind === 'work').length;
      const done = snap.finished
        ? work
        : a.timer.steps.slice(0, snap.index).filter((s) => s.kind === 'work').length;
      return work === 0 ? 1 : done / work;
    }
    case 'cardio': {
      const total = totalDurationMs(a.timer.steps);
      const snap = snapshot(a.timer, now);
      return total === 0 ? 1 : Math.min(1, (total - snap.totalRemainingMs) / total);
    }
    case 'mobility': {
      if (a.mode === 'video' || !a.timer) return 1;
      const total = totalDurationMs(a.timer.steps);
      return Math.min(1, (total - snapshot(a.timer, now).totalRemainingMs) / total);
    }
  }
}

export function elapsedMinutes(a: Active, now: number): number {
  return Math.round((now - a.startedAt) / 60_000);
}
