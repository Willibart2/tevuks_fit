// Turns a workout from workouts.json into a concrete plan for one session:
// which exercises, how many sets, rest times, circuit timeline, cardio minutes.
// Pure functions, no database access (see tests).
import type {
  CardioSplit,
  CircuitLevel,
  Exercise,
  Intervals,
  ItemRole,
  Phase,
  PlanFile,
  Workout,
  WorkoutItem,
} from '../data/types';
import type { TimerStep } from './timer';

export type SessionVariant = 'short' | 'normal' | 'more';

export interface PlanContext {
  plan: PlanFile;
  phase: Phase;
  week: number;
  weekInPhase: number;
  lightWeek: boolean;
  variant: SessionVariant;
  /** Current step per ladder id (default 0). */
  ladderSteps?: Record<string, number>;
  /** Ladder uses the fallback exercise of its step (e.g. floor press). */
  ladderFallback?: Record<string, boolean>;
  includeOptional?: boolean;
}

export interface StrengthBlock {
  exerciseId: string;
  variantId?: string;
  ladderId?: string;
  role: ItemRole;
  sets: number;
  restSec: number;
}

export interface StrengthPlan {
  kind: 'strength';
  warmupMin: number;
  blocks: StrengthBlock[];
}

/** Number of working sets for an exercise role in this session. */
export function setsFor(role: ItemRole, ctx: PlanContext): number {
  if (ctx.variant === 'short') return 1;
  const s = ctx.phase.sets;
  let sets: number;
  switch (role) {
    case 'main':
      sets = s.main;
      break;
    case 'core':
      sets = s.core;
      break;
    case 'accessory':
    case 'finisher':
      sets = s.accessory;
      break;
    default:
      sets = s.standard;
  }
  // Lateral raises, curls and tibialis raises stay at two sets (SPEC).
  if (role === 'accessory' || role === 'finisher') sets = Math.min(sets, 2);
  if (ctx.lightWeek) sets -= ctx.plan.lightWeek.setsMinus;
  if (ctx.variant === 'more' && role !== 'accessory' && role !== 'finisher') sets += 1;
  return Math.max(1, sets);
}

export function resolveItem(
  item: WorkoutItem,
  ctx: PlanContext,
): { exerciseId: string; variantId?: string; ladderId?: string } {
  if (item.ladder) {
    const ladder = ctx.plan.ladders[item.ladder];
    const idx = Math.min(ctx.ladderSteps?.[item.ladder] ?? 0, ladder.steps.length - 1);
    const step = ladder.steps[idx];
    if (step.fallback && ctx.ladderFallback?.[item.ladder]) return { exerciseId: step.fallback, ladderId: item.ladder };
    return { exerciseId: step.exercise, variantId: step.variant, ladderId: item.ladder };
  }
  return { exerciseId: item.exercise!, variantId: item.variant };
}

export function buildStrengthPlan(
  workout: Workout,
  ctx: PlanContext,
  getExercise: (id: string) => Exercise | undefined,
): StrengthPlan {
  const items = workout.items.filter((i) => {
    if (!i.optional) return true;
    // Short version drops all optional exercises; otherwise the user decides.
    return ctx.variant !== 'short' && !!ctx.includeOptional;
  });
  const blocks: StrengthBlock[] = items.map((item) => {
    const r = resolveItem(item, ctx);
    const ex = getExercise(r.exerciseId);
    return { ...r, role: item.role, sets: setsFor(item.role, ctx), restSec: ex?.restSec ?? 60 };
  });
  return { kind: 'strength', warmupMin: ctx.variant === 'short' ? 0 : (workout.warmup?.minutes ?? 0), blocks };
}

// ---------------------------------------------------------------- circuit

export interface CircuitPlan {
  kind: 'circuit';
  level: number;
  rounds: number;
  workSec: number;
  restSec: number;
  roundRestSec: number;
  stations: { exerciseId: string; variantId?: string; halfTimePerSide?: boolean }[];
}

export const CIRCUIT_PREPARE_SEC = 10;

export function circuitLevel(plan: PlanFile, level: number): CircuitLevel {
  return plan.circuitLevels.find((l) => l.level === level) ?? plan.circuitLevels[0];
}

export function buildCircuitPlan(workout: Workout, level: number, ctx: PlanContext): CircuitPlan {
  const lvl = circuitLevel(ctx.plan, level);
  let rounds = lvl.rounds[0];
  if (ctx.variant === 'short') rounds = 2;
  else {
    if (ctx.lightWeek) rounds -= ctx.plan.lightWeek.circuitRoundsMinus;
    if (ctx.variant === 'more') rounds += 1;
  }
  rounds = Math.max(1, rounds);
  const stations = workout.items
    .filter((i) => !i.optional || (ctx.variant !== 'short' && !!ctx.includeOptional))
    .map((i) => ({ ...resolveItem(i, ctx), halfTimePerSide: i.halfTimePerSide }));
  return {
    kind: 'circuit',
    level: lvl.level,
    rounds,
    workSec: lvl.workSec,
    restSec: lvl.restSec,
    roundRestSec: lvl.roundRestSec,
    stations,
  };
}

/** Prepare → (work → rest)… → round rest → … → last work. */
export function circuitSteps(p: CircuitPlan): TimerStep[] {
  const steps: TimerStep[] = [{ kind: 'prepare', durationMs: CIRCUIT_PREPARE_SEC * 1000, data: { round: 1, station: 0 } }];
  for (let r = 0; r < p.rounds; r++) {
    p.stations.forEach((s, i) => {
      steps.push({ kind: 'work', durationMs: p.workSec * 1000, data: { round: r + 1, station: i, exerciseId: s.exerciseId } });
      const lastStation = i === p.stations.length - 1;
      const lastRound = r === p.rounds - 1;
      if (!lastStation) {
        steps.push({ kind: 'rest', durationMs: p.restSec * 1000, data: { round: r + 1, station: i + 1 } });
      } else if (!lastRound) {
        steps.push({ kind: 'roundRest', durationMs: p.roundRestSec * 1000, data: { round: r + 2, station: 0 } });
      }
    });
  }
  return steps;
}

// ---------------------------------------------------------------- cardio

export type CardioIntensity = 'easy' | 'long' | 'intervals';

export interface LastCardio {
  plannedMin: number;
  effort?: number;
  /** The last session was in the same calendar week (no new +5 then). */
  sameWeek: boolean;
}

/**
 * Planned minutes for a cardio session. Within a phase +5 min per week up to
 * the upper value, if the last session was rated at most 6 (SPEC). Light
 * weeks ×0.7, short version from workouts.json, "more" adds 5 minutes.
 */
export function cardioMinutes(intensity: CardioIntensity, ctx: PlanContext, shortMin: number, last?: LastCardio): number {
  if (ctx.variant === 'short') return shortMin;
  const c = ctx.phase.cardio;
  if (intensity === 'intervals') {
    const iv = c.intervals;
    return iv ? intervalsTotalMin(iv) : c.easy[0];
  }
  const [lo, hi] = intensity === 'long' ? c.long : c.easy;
  let min = lo;
  if (last && last.plannedMin >= lo) {
    const easy = last.effort === undefined || last.effort <= ctx.plan.cardioProgression.maxEffort;
    min = Math.min(hi, last.plannedMin + (easy && !last.sameWeek ? ctx.plan.cardioProgression.stepMin : 0));
  }
  if (ctx.lightWeek) min = Math.round((min * ctx.plan.lightWeek.cardioFactor) / 5) * 5;
  if (ctx.variant === 'more') min += 5;
  return Math.max(5, min);
}

export function intervalsTotalMin(iv: Intervals): number {
  return iv.warmupMin + iv.reps * iv.workMin + (iv.reps - 1) * iv.restMin + iv.cooldownMin;
}

export interface CardioSegment {
  equipment: string;
  minutes: number;
}

/** Splits the total minutes according to a split from workouts.json (whole minutes). */
export function splitCardio(split: CardioSplit, totalMin: number, anyChoice?: string): CardioSegment[] {
  if (split.segments.length === 0) {
    return [{ equipment: anyChoice ?? split.anyOf?.[0] ?? 'rower', minutes: totalMin }];
  }
  const repeat = split.repeat ?? 1;
  const partsTotal = split.segments.reduce((s, x) => s + x.parts, 0) * repeat;
  const out: CardioSegment[] = [];
  let used = 0;
  let partsSoFar = 0;
  for (let r = 0; r < repeat; r++) {
    for (const seg of split.segments) {
      partsSoFar += seg.parts;
      const end = Math.round((totalMin * partsSoFar) / partsTotal);
      out.push({ equipment: seg.equipment, minutes: end - used });
      used = end;
    }
  }
  return out.filter((s) => s.minutes > 0);
}

export function cardioSteps(segments: CardioSegment[]): TimerStep[] {
  return segments.map((s, i) => ({ kind: 'segment', durationMs: s.minutes * 60_000, data: { equipment: s.equipment, index: i } }));
}

export function intervalSteps(iv: Intervals, equipment: string): TimerStep[] {
  const steps: TimerStep[] = [{ kind: 'warmup', durationMs: iv.warmupMin * 60_000, data: { equipment } }];
  for (let i = 0; i < iv.reps; i++) {
    steps.push({ kind: 'work', durationMs: iv.workMin * 60_000, data: { equipment, rep: i + 1, reps: iv.reps } });
    if (i < iv.reps - 1) steps.push({ kind: 'recover', durationMs: iv.restMin * 60_000, data: { equipment, rep: i + 1 } });
  }
  steps.push({ kind: 'cooldown', durationMs: iv.cooldownMin * 60_000, data: { equipment } });
  return steps;
}

// ---------------------------------------------------------------- mobility

export const MOBILITY_STATION_SEC = 30;
export const MOBILITY_SWITCH_SEC = 5;

export function mobilitySteps(exerciseIds: string[], variant: SessionVariant): TimerStep[] {
  // Short version: all exercises once (~3–4 min); normal: two rounds (~7 min).
  const rounds = variant === 'short' ? 1 : 2;
  const steps: TimerStep[] = [];
  for (let r = 0; r < rounds; r++) {
    exerciseIds.forEach((id, i) => {
      steps.push({ kind: 'work', durationMs: MOBILITY_STATION_SEC * 1000, data: { exerciseId: id, round: r + 1 } });
      const last = r === rounds - 1 && i === exerciseIds.length - 1;
      if (!last) steps.push({ kind: 'rest', durationMs: MOBILITY_SWITCH_SEC * 1000, data: {} });
    });
  }
  return steps;
}

// ---------------------------------------------------------------- completion

/**
 * SPEC: a session counts for the weekly goal only when at least half of its
 * work is done; then it counts as a short version.
 */
export function countsForGoal(doneFraction: number): boolean {
  return doneFraction >= 0.5 - 1e-9;
}

export function plannedStrengthSets(p: StrengthPlan): number {
  return p.blocks.reduce((s, b) => s + b.sets, 0);
}
