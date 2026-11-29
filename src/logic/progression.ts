// Progression rules (SPEC "Progressionslogik"). Fixed, explainable rules –
// every suggestion carries what it is based on, so the app can say in one
// sentence why it comes.
import type { Exercise, PlanFile } from '../data/types';
import { nextHeavier, nextLighter, type WeightOption } from './weights';

export interface PastSet {
  reps?: number;
  seconds?: number;
  meters?: number;
  weightKg?: number;
  clean: boolean;
  variantId?: string;
}

/** One earlier session of ONE exercise (newest first in arrays). */
export interface PastExerciseSession {
  date: string;
  sets: PastSet[];
}

export type Suggestion =
  | { kind: 'increase'; exerciseId: string; fromKg: number; toKg: number; sets: number; reps: number }
  | { kind: 'decrease'; exerciseId: string; fromKg: number; toKg: number; reason: 'belowMin' | 'unclean' }
  | { kind: 'atMax'; exerciseId: string; kg: number; reps: number }
  | {
      kind: 'ladder';
      exerciseId: string;
      ladderId: string;
      step: number;
      toExerciseId: string;
      toVariantId?: string;
      reps: number;
      safetyCheck: boolean;
    }
  | { kind: 'timeVariant'; exerciseId: string; toVariantId: string; seconds: number; restartSec: number };

const value = (s: PastSet) => s.reps ?? s.seconds ?? s.meters ?? 0;

function sameWeight(sets: PastSet[]): number | undefined {
  const w = sets.map((s) => s.weightKg).filter((x): x is number => x !== undefined);
  return w.length ? Math.max(...w) : undefined;
}

/** Which ladder step (if any) this exercise/variant is. */
export function ladderStepOf(plan: PlanFile, exerciseId: string, variantId?: string): { ladderId: string; step: number } | null {
  for (const [ladderId, ladder] of Object.entries(plan.ladders)) {
    const step = ladder.steps.findIndex((s) => s.exercise === exerciseId && (s.variant ?? undefined) === (variantId ?? undefined));
    if (step >= 0) return { ladderId, step };
  }
  return null;
}

/**
 * Suggestion after the latest session of an exercise (or null: keep going –
 * same weight, target +1 rep per set).
 */
export function suggestFor(
  plan: PlanFile,
  ex: Exercise,
  history: PastExerciseSession[],
  weightOpts: WeightOption[],
): Suggestion | null {
  const last = history[0];
  if (!last || last.sets.length === 0) return null;
  const sets = last.sets;
  const allClean = sets.every((s) => s.clean);
  const unclean = sets.filter((s) => !s.clean).length;
  const variantId = sets[0].variantId;

  // Side plank: +5 s per session up to 40 s, then from knees to feet, restart at 20 s.
  if (ex.progression.type === 'time') {
    const min = Math.min(...sets.map(value));
    const ladder = ladderStepOf(plan, ex.id, variantId);
    if (ladder && allClean) {
      const step = plan.ladders[ladder.ladderId].steps[ladder.step];
      const next = plan.ladders[ladder.ladderId].steps[ladder.step + 1];
      if (next && step.advanceWhen?.allSetsSeconds !== undefined && min >= step.advanceWhen.allSetsSeconds) {
        return { kind: 'timeVariant', exerciseId: ex.id, toVariantId: next.variant!, seconds: min, restartSec: step.restartAt ?? ex.reps.min };
      }
    }
    return null;
  }

  // Ladders: push-up variants → dumbbell bench → barbell; dumbbell → barbell deadlifts.
  const ladder = ladderStepOf(plan, ex.id, variantId);
  if (ladder) {
    const steps = plan.ladders[ladder.ladderId].steps;
    const step = steps[ladder.step];
    const next = steps[ladder.step + 1];
    const need = step.advanceWhen?.allSetsReps;
    if (next && need !== undefined && allClean && sets.every((s) => value(s) >= need)) {
      const heaviest = weightOpts.length ? weightOpts[weightOpts.length - 1].kg : undefined;
      const atMaxOk = !step.advanceWhen?.atMaxWeight || (heaviest !== undefined && (sameWeight(sets) ?? 0) >= heaviest);
      if (atMaxOk) {
        return {
          kind: 'ladder',
          exerciseId: ex.id,
          ladderId: ladder.ladderId,
          step: ladder.step + 1,
          toExerciseId: next.exercise,
          toVariantId: next.variant,
          reps: Math.min(...sets.map(value)),
          safetyCheck: !!next.safetyCheck,
        };
      }
    }
  }

  if (ex.progression.type !== 'double' || weightOpts.length === 0) return null;
  const kg = sameWeight(sets);
  if (kg === undefined) return null;

  // Back off: several unclean sets, or two sessions in a row below the range.
  const belowMin = (ses: PastExerciseSession) => ses.sets.length > 0 && Math.max(...ses.sets.map(value)) < ex.reps.min;
  const prev = history[1];
  const lighter = nextLighter(weightOpts, kg);
  if (lighter && unclean >= 2) return { kind: 'decrease', exerciseId: ex.id, fromKg: kg, toKg: lighter.kg, reason: 'unclean' };
  if (lighter && belowMin(last) && prev && belowMin(prev) && sameWeight(prev.sets) === kg) {
    return { kind: 'decrease', exerciseId: ex.id, fromKg: kg, toKg: lighter.kg, reason: 'belowMin' };
  }

  // Increase: all working sets clean at the top of the range.
  if (allClean && sets.every((s) => value(s) >= ex.reps.max)) {
    const heavier = nextHeavier(weightOpts, kg);
    if (heavier) return { kind: 'increase', exerciseId: ex.id, fromKg: kg, toKg: heavier.kg, sets: sets.length, reps: ex.reps.max };
    return { kind: 'atMax', exerciseId: ex.id, kg, reps: ex.reps.max };
  }
  return null;
}

// ------------------------------------------------------------- circuit

export interface PastCircuit {
  level: number;
  status: 'done' | 'partial' | 'started';
  effort?: number;
}

/** Level up when the last two circuits on this level were completed with effort ≤ 7. */
export function circuitLevelUp(plan: PlanFile, history: PastCircuit[]): number | null {
  const [a, b] = history;
  if (!a || !b || a.level !== b.level) return null;
  const ok = (c: PastCircuit) => c.status === 'done' && (c.effort === undefined || c.effort <= plan.circuitLevelUp.maxEffort);
  if (!ok(a) || !ok(b)) return null;
  const max = Math.max(...plan.circuitLevels.map((l) => l.level));
  return a.level < max ? a.level + 1 : null;
}

/** Current circuit level: accepted level, else the last one done; one lower after a break. */
export function currentCircuitLevel(plan: PlanFile, accepted: number | undefined, history: PastCircuit[], restart: boolean): number {
  const base = accepted ?? history[0]?.level ?? plan.circuitLevels[0].level;
  return restart ? Math.max(1, base - plan.restart.circuitLevelsDown) : base;
}

// ------------------------------------------------------------- cardio

export interface PastCardio {
  plannedMin: number;
  effort?: number;
}

/**
 * Within a phase +5 min per session up to the upper value, if the last
 * session was rated at most 6 (no rating counts as fine).
 */
export function nextCardioMinutes(plan: PlanFile, range: [number, number], last: PastCardio | undefined): number {
  const [lo, hi] = range;
  if (!last || last.plannedMin < lo) return lo;
  const easy = last.effort === undefined || last.effort <= plan.cardioProgression.maxEffort;
  return Math.min(hi, easy ? last.plannedMin + plan.cardioProgression.stepMin : last.plannedMin);
}

// ------------------------------------------------------------- restart

/** After ≥10 days off: 90 % of the last weight, rounded down to a possible weight. */
export function restartWeight(plan: PlanFile, opts: WeightOption[], kg: number): number {
  const target = kg * plan.restart.weightFactor;
  const fit = [...opts].reverse().find((o) => o.kg <= target + 1e-9);
  return fit?.kg ?? opts[0]?.kg ?? kg;
}
