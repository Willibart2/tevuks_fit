import { describe, expect, test } from 'vitest';
import { getExercise, plan } from '../data';
import { isLightWeek, phaseForWeek, weekInPhase } from '../logic/week';
import type { PlanContext } from '../logic/sessionPlan';
import { skipStep } from '../logic/timer';
import {
  afterSet, doneFraction, skipBlock, startCircuit, startStrength, suggestedTarget, swapExercise, swapOptions,
  type StrengthActive,
} from './engine';

const T0 = 1_000_000;
function ctx(week = 1): PlanContext {
  const phase = phaseForWeek(plan, week);
  return { plan, phase, week, weekInPhase: weekInPhase(phase, week), lightWeek: isLightWeek(plan, week), variant: 'normal' };
}
const start = (workoutId = 'strength_a') =>
  startStrength({ sessionId: 's', workoutId, ctx: ctx(), now: T0, date: '2026-12-01', location: 'home' });

describe('strength flow', () => {
  test('starts with the warm-up, then sets and rests in order', () => {
    let a: StrengthActive | null = start();
    expect(a.stage).toBe('warmup');
    a = { ...a, stage: 'set', timer: null };
    a = afterSet(a, T0)!; // goblet squat set 1 done
    expect([a.blockIdx, a.setIdx, a.stage]).toEqual([0, 1, 'rest']);
    expect(a.timer?.steps[0].durationMs).toBe(90_000);
    a = afterSet({ ...a, stage: 'set' }, T0)!; // set 2 done → next exercise
    expect([a.blockIdx, a.setIdx]).toEqual([1, 0]);
    expect(a.doneSets).toBe(2);
  });

  test('the last set ends the workout', () => {
    let a: StrengthActive | null = { ...start(), stage: 'set' as const, timer: null };
    let guard = 0;
    while (a && guard++ < 100) a = afterSet({ ...a, stage: 'set' }, T0);
    expect(a).toBeNull();
    expect(guard).toBe(14);
  });

  test('skipping exercises lowers the done fraction', () => {
    let a: StrengthActive | null = { ...start(), stage: 'set' as const, timer: null };
    for (let i = 0; i < 4; i++) a = skipBlock(a!);
    a = afterSet(a!, T0)!;
    a = afterSet({ ...a, stage: 'set' }, T0)!;
    // 2 of 14 planned sets
    expect(doneFraction(a, T0)).toBeCloseTo(2 / 14);
  });

  test('swap options for the push-up step include the ladder and alternatives, never locked exercises', () => {
    const a = { ...start(), blockIdx: 1, stage: 'set' as const };
    const opts = swapOptions(a);
    expect(opts).toContainEqual({ exerciseId: 'push_up', variantId: 'floor' });
    expect(opts).toContainEqual({ exerciseId: 'db_bench_press', variantId: undefined });
    expect(opts.some((o) => o.exerciseId === 'barbell_bench_press')).toBe(false);
    const swapped = swapExercise(a, 'db_bench_press');
    expect(swapped.plan.blocks[1].exerciseId).toBe('db_bench_press');
    expect(swapped.plan.blocks[1].restSec).toBe(60);
  });
});

describe('suggested targets', () => {
  const goblet = getExercise('goblet_squat')!;
  const plank = getExercise('side_plank')!;
  const set = (setIndex: number, v: Partial<{ reps: number; seconds: number }>) =>
    ({ id: 'x', updatedAt: 0, sessionId: 'p', date: '2026-12-01', exerciseId: 'e', setIndex, clean: true, ...v });

  test('first time: lower end of the range', () => {
    expect(suggestedTarget(goblet, 0, [])).toBe(12);
  });
  test('then last time + 1, capped at the maximum', () => {
    expect(suggestedTarget(goblet, 1, [set(0, { reps: 14 }), set(1, { reps: 13 })])).toBe(14);
    expect(suggestedTarget(goblet, 0, [set(0, { reps: 20 })])).toBe(20);
  });
  test('heavier weight or a new variant: back to the lower end; lighter: same reps', () => {
    const w = (setIndex: number, reps: number, weightKg: number) => ({ ...set(setIndex, { reps }), weightKg });
    expect(suggestedTarget(goblet, 0, [w(0, 20, 12)], 14)).toBe(12);
    expect(suggestedTarget(goblet, 0, [w(0, 11, 14)], 12)).toBe(12);
    expect(suggestedTarget(goblet, 0, [w(0, 15, 12)], 12)).toBe(16);
    const pu = getExercise('push_up')!;
    expect(suggestedTarget(pu, 0, [{ ...set(0, { reps: 15 }), variantId: 'high_incline' }], undefined, 'low_incline')).toBe(8);
  });

  test('side plank: +5 seconds', () => {
    expect(suggestedTarget(plank, 0, [set(0, { seconds: 25 })])).toBe(30);
  });
});

describe('circuit completion', () => {
  test('fraction follows completed work intervals', () => {
    const c = startCircuit({ sessionId: 's', workoutId: 'circuit', ctx: ctx(3), now: T0, date: '2026-12-15', location: 'home' }, 1);
    expect(doneFraction(c, T0)).toBe(0);
    let t = c.timer;
    for (let i = 0; i < 14; i++) t = skipStep(t, T0); // prepare + 7 × (work, rest/roundRest) …
    expect(doneFraction({ ...c, timer: t }, T0)).toBeCloseTo(7 / 14, 1);
  });
});
