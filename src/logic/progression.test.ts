import { describe, expect, test } from 'vitest';
import { getExercise, plan } from '../data';
import {
  circuitLevelUp,
  currentCircuitLevel,
  ladderStepOf,
  nextCardioMinutes,
  restartWeight,
  suggestFor,
  type PastExerciseSession,
  type PastSet,
} from './progression';
import { dumbbellOptions } from './weights';

const eq = plan.equipmentDefaults.dumbbell;
const one = dumbbellOptions(eq.handleKg, eq.plates, 1); // 2–18 kg
const two = dumbbellOptions(eq.handleKg, eq.plates, 2); // 2–10 kg
const ex = (id: string) => getExercise(id)!;
const set = (reps: number, weightKg?: number, clean = true, variantId?: string): PastSet => ({ reps, weightKg, clean, variantId });
const ses = (date: string, ...sets: PastSet[]): PastExerciseSession => ({ date, sets });

describe('double progression (SPEC)', () => {
  test('all sets clean at the top → next possible weight', () => {
    const s = suggestFor(plan, ex('goblet_squat'), [ses('d2', set(20, 12), set(20, 12))], one);
    expect(s).toEqual({ kind: 'increase', exerciseId: 'goblet_squat', fromKg: 12, toKg: 14, sets: 2, reps: 20 });
  });

  test('one unclean set at the top → no increase (only clean sets count)', () => {
    expect(suggestFor(plan, ex('goblet_squat'), [ses('d2', set(20, 12), set(20, 12, false))], one)).toBeNull();
  });

  test('not all sets at the top → keep the weight (target +1)', () => {
    expect(suggestFor(plan, ex('goblet_squat'), [ses('d2', set(20, 12), set(18, 12))], one)).toBeNull();
  });

  test('two dumbbells: next weight follows the shared plates (8 → 10 kg)', () => {
    const s = suggestFor(plan, ex('lateral_raise'), [ses('d', set(25, 8), set(25, 8))], two);
    expect(s).toMatchObject({ kind: 'increase', fromKg: 8, toKg: 10 });
  });

  test('heaviest possible weight reached → slower tempo instead of more weight', () => {
    const s = suggestFor(plan, ex('lateral_raise'), [ses('d', set(25, 10), set(25, 10))], two);
    expect(s).toEqual({ kind: 'atMax', exerciseId: 'lateral_raise', kg: 10, reps: 25 });
  });

  test('deadlifts top out at 15 reps', () => {
    const s = suggestFor(plan, ex('db_romanian_deadlift'), [ses('d', set(15, 6), set(15, 6))], two);
    expect(s).toMatchObject({ kind: 'increase', fromKg: 6, toKg: 8 });
  });

  test('several unclean sets → one weight lighter', () => {
    const s = suggestFor(plan, ex('goblet_squat'), [ses('d', set(14, 12, false), set(13, 12, false))], one);
    expect(s).toEqual({ kind: 'decrease', exerciseId: 'goblet_squat', fromKg: 12, toKg: 10, reason: 'unclean' });
  });

  test('two sessions in a row below the range → one weight lighter', () => {
    const hist = [ses('d2', set(10, 14), set(9, 14)), ses('d1', set(11, 14), set(10, 14))];
    expect(suggestFor(plan, ex('goblet_squat'), hist, one)).toMatchObject({ kind: 'decrease', toKg: 12, reason: 'belowMin' });
  });

  test('only one session below the range → wait', () => {
    const hist = [ses('d2', set(10, 14), set(9, 14)), ses('d1', set(14, 12), set(13, 12))];
    expect(suggestFor(plan, ex('goblet_squat'), hist, one)).toBeNull();
  });
});

describe('ladders', () => {
  test('push-up: all sets 15 clean → next variant, target back to 8', () => {
    const s = suggestFor(plan, ex('push_up'), [ses('d', set(15, undefined, true, 'high_incline'), set(15, undefined, true, 'high_incline'))], []);
    expect(s).toMatchObject({ kind: 'ladder', toExerciseId: 'push_up', toVariantId: 'low_incline', safetyCheck: false });
  });

  test('push-up on the floor → dumbbell bench press', () => {
    const s = suggestFor(plan, ex('push_up'), [ses('d', set(15, undefined, true, 'floor'), set(16, undefined, true, 'floor'))], []);
    expect(s).toMatchObject({ kind: 'ladder', toExerciseId: 'db_bench_press' });
  });

  test('dumbbell bench → barbell only with the heaviest dumbbells and 20 clean reps, with safety question', () => {
    expect(suggestFor(plan, ex('db_bench_press'), [ses('d', set(20, 8), set(20, 8))], two)).toMatchObject({ kind: 'increase', toKg: 10 });
    const s = suggestFor(plan, ex('db_bench_press'), [ses('d', set(20, 10), set(20, 10))], two);
    expect(s).toMatchObject({ kind: 'ladder', toExerciseId: 'barbell_bench_press', safetyCheck: true });
  });

  test('ladder lookup', () => {
    expect(ladderStepOf(plan, 'push_up', 'floor')).toEqual({ ladderId: 'press', step: 2 });
    expect(ladderStepOf(plan, 'goblet_squat')).toBeNull();
  });

  test('side plank: 40 s on knees → on feet, back to 20 s', () => {
    const s = suggestFor(plan, ex('side_plank'), [ses('d', { seconds: 40, clean: true, variantId: 'knees' }, { seconds: 42, clean: true, variantId: 'knees' })], []);
    expect(s).toEqual({ kind: 'timeVariant', exerciseId: 'side_plank', toVariantId: 'feet', seconds: 40, restartSec: 20 });
    expect(suggestFor(plan, ex('side_plank'), [ses('d', { seconds: 30, clean: true, variantId: 'knees' })], [])).toBeNull();
  });
});

describe('circuit levels', () => {
  test('level up after two completed circuits with effort ≤ 7', () => {
    expect(circuitLevelUp(plan, [{ level: 1, status: 'done', effort: 6 }, { level: 1, status: 'done', effort: 7 }])).toBe(2);
    expect(circuitLevelUp(plan, [{ level: 1, status: 'done', effort: 8 }, { level: 1, status: 'done', effort: 6 }])).toBeNull();
    expect(circuitLevelUp(plan, [{ level: 1, status: 'partial' }, { level: 1, status: 'done' }])).toBeNull();
    expect(circuitLevelUp(plan, [{ level: 4, status: 'done' }, { level: 4, status: 'done' }])).toBeNull();
  });
  test('current level, one lower after a break', () => {
    expect(currentCircuitLevel(plan, undefined, [], false)).toBe(1);
    expect(currentCircuitLevel(plan, 3, [], false)).toBe(3);
    expect(currentCircuitLevel(plan, 3, [], true)).toBe(2);
  });
});

describe('cardio and restart', () => {
  test('cardio: +5 min per session if effort ≤ 6, up to the top of the phase', () => {
    expect(nextCardioMinutes(plan, [30, 35], undefined)).toBe(30);
    expect(nextCardioMinutes(plan, [30, 35], { plannedMin: 30, effort: 5 })).toBe(35);
    expect(nextCardioMinutes(plan, [30, 35], { plannedMin: 30, effort: 8 })).toBe(30);
    expect(nextCardioMinutes(plan, [30, 35], { plannedMin: 35 })).toBe(35);
    expect(nextCardioMinutes(plan, [30, 35], { plannedMin: 20 })).toBe(30);
  });
  test('restart: 90 % of the last weight, rounded down to a possible weight', () => {
    expect(restartWeight(plan, one, 14)).toBe(12);
    expect(restartWeight(plan, two, 10)).toBe(8);
    expect(restartWeight(plan, two, 2)).toBe(2);
  });
});
