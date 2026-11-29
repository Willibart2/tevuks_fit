import { describe, expect, test } from 'vitest';
import { getExercise, plan, workouts, cardioSplits } from '../data';
import {
  buildCircuitPlan,
  buildStrengthPlan,
  cardioMinutes,
  circuitSteps,
  countsForGoal,
  mobilitySteps,
  plannedStrengthSets,
  setsFor,
  splitCardio,
  type PlanContext,
  type SessionVariant,
} from './sessionPlan';
import { isLightWeek, phaseForWeek, weekInPhase } from './week';
import { totalDurationMs } from './timer';

const w = (id: string) => workouts.find((x) => x.id === id)!;
const split = (id: string) => cardioSplits.find((x) => x.id === id)!;

function ctx(week: number, variant: SessionVariant = 'normal', extra: Partial<PlanContext> = {}): PlanContext {
  const phase = phaseForWeek(plan, week);
  return { plan, phase, week, weekInPhase: weekInPhase(phase, week), lightWeek: isLightWeek(plan, week), variant, ...extra };
}

describe('sets per phase (SPEC)', () => {
  test('weeks 1–4 two sets, from week 5 three, from week 13 main exercises four', () => {
    expect(setsFor('main', ctx(1))).toBe(2);
    expect(setsFor('main', ctx(5))).toBe(3);
    expect(setsFor('main', ctx(13))).toBe(4);
    expect(setsFor('standard', ctx(13))).toBe(3);
  });
  test('lateral raises, curls and tibialis stay at two sets', () => {
    expect(setsFor('accessory', ctx(13))).toBe(2);
    expect(setsFor('accessory', ctx(13, 'more'))).toBe(2);
  });
  test('light week: one set less (never below one)', () => {
    expect(isLightWeek(plan, 4)).toBe(true);
    expect(setsFor('main', ctx(4))).toBe(1);
    expect(setsFor('main', ctx(8))).toBe(2);
  });
  test('short = one set, more = one set extra', () => {
    expect(setsFor('main', ctx(6, 'short'))).toBe(1);
    expect(setsFor('main', ctx(6, 'more'))).toBe(4);
  });
});

describe('strength plan', () => {
  test('strength A in week 1 starts with goblet squat and the push-up ladder', () => {
    const p = buildStrengthPlan(w('strength_a'), ctx(1), getExercise);
    expect(p.blocks.map((b) => b.exerciseId)).toEqual([
      'goblet_squat', 'push_up', 'db_deadlift', 'one_arm_db_row', 'dead_bug', 'lateral_raise', 'biceps_curl',
    ]);
    expect(p.blocks[1].variantId).toBe('high_incline');
    expect(p.blocks[0].restSec).toBe(90);
    expect(p.warmupMin).toBe(8);
    expect(plannedStrengthSets(p)).toBe(14);
  });
  test('optional exercises only when chosen, never in the short version', () => {
    expect(buildStrengthPlan(w('strength_a'), ctx(1, 'normal', { includeOptional: true }), getExercise).blocks.at(-1)?.exerciseId).toBe('farmers_walk');
    expect(buildStrengthPlan(w('strength_a'), ctx(1, 'short', { includeOptional: true }), getExercise).blocks.some((b) => b.exerciseId === 'farmers_walk')).toBe(false);
  });
  test('ladder step is respected', () => {
    const p = buildStrengthPlan(w('strength_a'), ctx(6, 'normal', { ladderSteps: { press: 3 } }), getExercise);
    expect(p.blocks[1].exerciseId).toBe('db_bench_press');
  });
  test('side plank follows its ladder (knees → feet), floor press as fallback without a rack', () => {
    const b = buildStrengthPlan(w('strength_b'), ctx(1, 'normal', { ladderSteps: { side_plank: 1 } }), getExercise);
    expect(b.blocks.find((x) => x.exerciseId === 'side_plank')?.variantId).toBe('feet');
    const a = buildStrengthPlan(w('strength_a'), ctx(20, 'normal', { ladderSteps: { press: 4 }, ladderFallback: { press: true } }), getExercise);
    expect(a.blocks[1].exerciseId).toBe('barbell_floor_press');
  });

  test('strength B ends with tibialis raise', () => {
    expect(buildStrengthPlan(w('strength_b'), ctx(1), getExercise).blocks.at(-1)?.exerciseId).toBe('tibialis_raise');
  });
});

describe('circuit', () => {
  test('level 1: 7 stations, 2 rounds, 30/15 s, 90 s round rest ≈ 12 min', () => {
    const p = buildCircuitPlan(w('circuit'), 1, ctx(3));
    expect(p.stations).toHaveLength(7);
    expect(p.rounds).toBe(2);
    const steps = circuitSteps(p);
    expect(steps.filter((s) => s.kind === 'work')).toHaveLength(14);
    expect(steps.filter((s) => s.kind === 'roundRest')).toHaveLength(1);
    expect(steps.at(-1)?.kind).toBe('work');
    const minutes = totalDurationMs(steps) / 60_000;
    expect(minutes).toBeGreaterThan(10);
    expect(minutes).toBeLessThan(14);
  });
  test('short = 2 rounds, light week one round less, more one round extra', () => {
    expect(buildCircuitPlan(w('circuit'), 2, ctx(6, 'short')).rounds).toBe(2);
    expect(buildCircuitPlan(w('circuit'), 2, ctx(8)).rounds).toBe(2);
    expect(buildCircuitPlan(w('circuit'), 2, ctx(6, 'more')).rounds).toBe(4);
  });
});

describe('cardio minutes', () => {
  test('phase 1 easy: 20 min first, +5 in a new week if the last one was easy, up to 25', () => {
    expect(cardioMinutes('easy', ctx(1), 15)).toBe(20);
    expect(cardioMinutes('easy', ctx(2), 15, { plannedMin: 20, effort: 5, sameWeek: false })).toBe(25);
    expect(cardioMinutes('easy', ctx(2), 15, { plannedMin: 20, effort: 5, sameWeek: true })).toBe(20);
    expect(cardioMinutes('easy', ctx(2), 15, { plannedMin: 20, effort: 8, sameWeek: false })).toBe(20);
    expect(cardioMinutes('easy', ctx(3), 15, { plannedMin: 25, sameWeek: false })).toBe(25);
  });
  test('a new phase starts at its lower value', () => {
    expect(cardioMinutes('easy', ctx(5), 15, { plannedMin: 25, sameWeek: false })).toBe(30);
  });
  test('light week ×0.7, short version, more +5', () => {
    expect(cardioMinutes('easy', ctx(4), 15, { plannedMin: 25, sameWeek: false })).toBe(20); // 25 × 0.7 ≈ 17.5 → 20
    expect(cardioMinutes('long', ctx(6), 30, { plannedMin: 40, sameWeek: false })).toBe(45);
    expect(cardioMinutes('easy', ctx(6, 'short'), 15)).toBe(15);
    expect(cardioMinutes('easy', ctx(1, 'more'), 15)).toBe(25);
  });
  test('intervals in phase 3: 10 + 6×1 + 5×2 + 5 = 31 min', () => {
    expect(cardioMinutes('intervals', ctx(9), 30)).toBe(31);
  });
  test('splits scale with the total', () => {
    expect(splitCardio(split('row_bike'), 30)).toEqual([
      { equipment: 'rower', minutes: 20 },
      { equipment: 'bike', minutes: 10 },
    ]);
    const alt = splitCardio(split('alternate'), 30);
    expect(alt).toHaveLength(6);
    expect(alt.reduce((s, x) => s + x.minutes, 0)).toBe(30);
    expect(splitCardio(split('hotel_gym'), 25, 'elliptical')).toEqual([{ equipment: 'elliptical', minutes: 25 }]);
  });
});

describe('mobility and completion', () => {
  test('built-in mobility: 6 × 30 s, two rounds normally', () => {
    const ids = w('mobility').items.map((i) => i.exercise!);
    expect(mobilitySteps(ids, 'short').filter((s) => s.kind === 'work')).toHaveLength(6);
    expect(mobilitySteps(ids, 'normal').filter((s) => s.kind === 'work')).toHaveLength(12);
  });
  test('a session counts from half of the work', () => {
    expect(countsForGoal(0.49)).toBe(false);
    expect(countsForGoal(0.5)).toBe(true);
    expect(countsForGoal(7 / 14)).toBe(true);
  });
});
