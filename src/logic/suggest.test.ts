import { describe, expect, test } from 'vitest';
import { plan, workouts } from '../data';
import type { Location } from '../data/types';
import { suggestSession, type SuggestInput } from './suggest';
import type { Goal, WeeklyGoals } from './trainingWeeks';

const goals = (g: Partial<Record<Goal['id'], [number, number, number]>>): WeeklyGoals => ({
  goals: Object.entries(g).map(([id, [lo, hi, done]]) => ({ id: id as Goal['id'], target: [lo, hi], done })),
  missingStrength: 0,
  missingOther: 0,
  completed: false,
  travel: false,
  travelSessions: { target: [2, 3], done: 0 },
});

const base = (over: Partial<SuggestInput> = {}): SuggestInput => ({
  plan,
  workouts,
  now: new Date(2026, 11, 2, 18, 0), // Wednesday 18:00
  location: 'home' as Location,
  quietBeforeHour: 8,
  trainingWeek: 1,
  weekly: goals({ strength: [2, 2, 0], cardio_easy: [2, 2, 0], cardio_long: [1, 1, 0] }),
  todayWorkouts: [],
  yesterdayWorkouts: [],
  lastStrength: null,
  mobilityDoneToday: false,
  ...over,
});

describe('daily suggestion', () => {
  test('evening with strength due: strength A first, then B', () => {
    expect(suggestSession(base())).toEqual({ workoutId: 'strength_a', reason: 'strengthDue' });
    expect(suggestSession(base({ lastStrength: 'strength_a' })).workoutId).toBe('strength_b');
  });

  test('no strength two days in a row → rowing instead', () => {
    expect(suggestSession(base({ yesterdayWorkouts: ['strength_a'], lastStrength: 'strength_a' }))).toEqual({
      workoutId: 'cardio_easy',
      reason: 'noStrengthToday',
    });
  });

  test('morning at home: only quiet sessions (circuit from week 3, else mobility)', () => {
    const morning = new Date(2026, 11, 2, 6, 30);
    expect(suggestSession(base({ now: morning })).workoutId).toBe('mobility');
    const w3 = base({ now: morning, trainingWeek: 3, weekly: goals({ strength: [3, 3, 0], circuit: [2, 3, 0] }) });
    expect(suggestSession(w3)).toEqual({ workoutId: 'circuit', reason: 'quietMorning' });
    expect(suggestSession(base({ now: morning, mobilityDoneToday: true })).workoutId).toBe('walk');
  });

  test('weekend: the long session', () => {
    const saturday = new Date(2026, 11, 5, 10, 0);
    const st = suggestSession(base({ now: saturday, weekly: goals({ strength: [2, 2, 2], cardio_easy: [2, 2, 1], cardio_long: [1, 1, 0] }) }));
    expect(st).toEqual({ workoutId: 'cardio_long', reason: 'weekendLong' });
  });

  test('hotel room: circuit; hotel gym: strength', () => {
    const w3 = { trainingWeek: 3, weekly: goals({ strength: [3, 3, 0], circuit: [2, 3, 0], cardio_easy: [2, 2, 0] }) };
    expect(suggestSession(base({ ...w3, location: 'hotel_room' })).workoutId).toBe('circuit');
    expect(suggestSession(base({ ...w3, location: 'hotel_gym' })).workoutId).toBe('strength_a');
  });

  test('strength already today → cardio as the second session, with the right reason', () => {
    expect(suggestSession(base({ todayWorkouts: ['strength_a'], lastStrength: 'strength_a' }))).toEqual({
      workoutId: 'cardio_easy',
      reason: 'strengthDoneToday',
    });
  });

  test('two sessions today → only walk or mobility', () => {
    expect(suggestSession(base({ todayWorkouts: ['circuit', 'strength_a'] }))).toEqual({ workoutId: 'mobility', reason: 'enoughToday' });
  });

  test('everything done → mobility, then a walk', () => {
    const done = goals({ strength: [2, 2, 2], cardio_easy: [2, 2, 2], cardio_long: [1, 1, 1] });
    expect(suggestSession(base({ weekly: { ...done, completed: true } }))).toEqual({ workoutId: 'mobility', reason: 'allDone' });
    expect(suggestSession(base({ weekly: { ...done, completed: true }, mobilityDoneToday: true }))).toEqual({ workoutId: 'walk', reason: 'allDone' });
  });

  test('intervals only from phase 3', () => {
    const w9 = goals({ strength: [3, 3, 3], cardio_intervals: [1, 1, 0], cardio_easy: [1, 1, 0], cardio_long: [1, 1, 0] });
    expect(suggestSession(base({ trainingWeek: 9, weekly: w9 })).workoutId).toBe('cardio_intervals');
  });
});
