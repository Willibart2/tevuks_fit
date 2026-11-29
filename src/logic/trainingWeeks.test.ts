import { describe, expect, test } from 'vitest';
import { plan } from '../data';
import type { Location } from '../data/types';
import { parseISODate } from './dates';
import {
  computeTrainingState,
  estimatedPhaseEnd,
  weekDays,
  weeklyGoals,
  weeksUntilLight,
  type CountedSession,
  type TrainingInputs,
} from './trainingWeeks';

const START = '2026-11-30'; // Monday
const s = (date: string, workoutId: string, countsForGoal = true, location: Location = 'home'): CountedSession => ({
  date,
  workoutId,
  countsForGoal,
  location,
});
const inputs = (sessions: CountedSession[], extra: Partial<TrainingInputs> = {}): TrainingInputs => ({
  sessions,
  dayLocations: {},
  overrides: {},
  ...extra,
});
/** A completed week starting on the given Monday: 2 × strength + 2 other. */
const fullWeek = (monday: string): CountedSession[] => {
  const d = parseISODate(monday);
  const day = (n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  return [s(day(0), 'strength_a'), s(day(1), 'cardio_easy'), s(day(2), 'strength_b'), s(day(5), 'cardio_long')];
};
const at = (iso: string) => parseISODate(iso);

describe('training weeks', () => {
  test('before the start: week 1, not started', () => {
    const st = computeTrainingState(plan, START, at('2026-11-29'), inputs([]));
    expect(st.started).toBe(false);
    expect(st.trainingWeek).toBe(1);
  });

  test('a completed week advances the plan', () => {
    const st = computeTrainingState(plan, START, at('2026-12-08'), inputs(fullWeek('2026-11-30')));
    expect(st.trainingWeek).toBe(2);
    expect(st.history[0].result).toBe('done');
    expect(st.repeat).toBeNull();
  });

  test('short versions count fully, "started" sessions do not', () => {
    const sessions = [s('2026-11-30', 'strength_a'), s('2026-12-01', 'strength_b'), s('2026-12-02', 'circuit'), s('2026-12-03', 'cardio_easy', false)];
    const st = computeTrainingState(plan, START, at('2026-12-07'), inputs(sessions));
    expect(st.trainingWeek).toBe(1);
    expect(st.history[0].result).toBe('missed');
    expect(st.repeat).toBe('missed');
  });

  test('walks and mobility never count for the week', () => {
    const sessions = [s('2026-11-30', 'strength_a'), s('2026-12-01', 'strength_b'), s('2026-12-02', 'walk'), s('2026-12-03', 'mobility')];
    expect(computeTrainingState(plan, START, at('2026-12-07'), inputs(sessions)).trainingWeek).toBe(1);
  });

  test('not completed: the same training week again, nothing is made up', () => {
    const sessions = [...fullWeek('2026-11-30'), s('2026-12-07', 'strength_a')];
    const st = computeTrainingState(plan, START, at('2026-12-14'), inputs(sessions));
    expect(st.trainingWeek).toBe(2);
    expect(st.history.map((h) => h.result)).toEqual(['done', 'missed']);
  });

  test('travel week (≥3 hotel days) moves the plan without counting as missed', () => {
    const dayLocations: Record<string, Location> = { '2026-12-08': 'hotel_room', '2026-12-09': 'hotel_room', '2026-12-10': 'hotel_gym' };
    const sessions = [...fullWeek('2026-11-30'), s('2026-12-08', 'circuit', true, 'hotel_room')];
    const st = computeTrainingState(plan, START, at('2026-12-14'), inputs(sessions, { dayLocations }));
    expect(st.history[1].result).toBe('travel');
    expect(st.trainingWeek).toBe(2);
    expect(st.repeat).toBe('travel');
  });

  test('a travel week that still meets the normal goal counts as done', () => {
    const dayLocations: Record<string, Location> = { '2026-11-30': 'hotel_gym', '2026-12-01': 'hotel_gym', '2026-12-02': 'hotel_gym' };
    const st = computeTrainingState(plan, START, at('2026-12-08'), inputs(fullWeek('2026-11-30'), { dayLocations }));
    expect(st.history[0].result).toBe('done');
    expect(st.trainingWeek).toBe(2);
  });

  test('every 4th training week is light', () => {
    const sessions = [...fullWeek('2026-11-30'), ...fullWeek('2026-12-07'), ...fullWeek('2026-12-14')];
    const st = computeTrainingState(plan, START, at('2026-12-22'), inputs(sessions));
    expect(st.trainingWeek).toBe(4);
    expect(st.light).toBe(true);
    expect(st.lightReason).toBe('regular');
  });

  test('two missed weeks in a row: the next week is a light re-entry week', () => {
    const sessions = [...fullWeek('2026-11-30')];
    const st = computeTrainingState(plan, START, at('2026-12-22'), inputs(sessions));
    expect(st.history.map((h) => h.result)).toEqual(['done', 'missed', 'missed']);
    expect(st.trainingWeek).toBe(2);
    expect(st.light).toBe(true);
    expect(st.lightReason).toBe('reentry');
  });

  test('10 or more days without training: restart', () => {
    const st = computeTrainingState(plan, START, at('2026-12-14'), inputs([s('2026-12-03', 'strength_a')]));
    expect(st.daysSinceTraining).toBe(11);
    expect(st.restart).toBe(true);
    expect(computeTrainingState(plan, START, at('2026-12-10'), inputs([s('2026-12-03', 'strength_a')])).restart).toBe(false);
  });

  test('manual corrections: mark done, repeat, set the week', () => {
    const done = computeTrainingState(plan, START, at('2026-12-08'), inputs([], { overrides: { '2026-11-30': 'done' } }));
    expect(done.trainingWeek).toBe(2);
    const repeat = computeTrainingState(plan, START, at('2026-12-08'), inputs(fullWeek('2026-11-30'), { overrides: { '2026-11-30': 'repeat' } }));
    expect(repeat.trainingWeek).toBe(1);
    const manual = computeTrainingState(plan, START, at('2026-12-08'), inputs([], { manualWeek: { weekStart: '2026-12-07', week: 6 } }));
    expect(manual.trainingWeek).toBe(6);
  });
});

describe('weekly goals', () => {
  test('phase 1, week 1: strength 2, no circuit yet, rowing 2, long 1', () => {
    const inp = inputs([s('2026-11-30', 'strength_a'), s('2026-12-01', 'cardio_easy')]);
    const st = computeTrainingState(plan, START, at('2026-12-02'), inp);
    const g = weeklyGoals(plan, st, inp, at('2026-12-02'));
    expect(g.goals.map((x) => [x.id, x.target, x.done])).toEqual([
      ['strength', [2, 2], 1],
      ['cardio_easy', [2, 2], 1],
      ['cardio_long', [1, 1], 0],
    ]);
    expect(g.missingStrength).toBe(1);
    expect(g.missingOther).toBe(1);
    expect(g.completed).toBe(false);
  });

  test('from week 3 the circuit appears, from phase 3 the intervals', () => {
    const w3 = computeTrainingState(plan, START, at('2026-12-02'), inputs([], { manualWeek: { weekStart: '2026-11-30', week: 3 } }));
    expect(weeklyGoals(plan, w3, inputs([]), at('2026-12-02')).goals.map((g) => g.id)).toContain('circuit');
    const w9 = computeTrainingState(plan, START, at('2026-12-02'), inputs([], { manualWeek: { weekStart: '2026-11-30', week: 9 } }));
    const ids = weeklyGoals(plan, w9, inputs([]), at('2026-12-02')).goals.map((g) => g.id);
    expect(ids).toContain('cardio_intervals');
  });

  test('week days, light week countdown and phase end', () => {
    const st = computeTrainingState(plan, START, at('2026-12-02'), inputs([]));
    const days = weekDays(st.weekStart, new Set(['2026-11-30']), at('2026-12-02'));
    expect(days.map((d) => d.done)).toEqual([true, false, false, false, false, false, false]);
    expect(days[2].today).toBe(true);
    expect(weeksUntilLight(plan, st)).toBe(3);
    expect(estimatedPhaseEnd(plan, st)?.toDateString()).toBe(at('2026-12-27').toDateString());
  });
});
