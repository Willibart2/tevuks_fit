import { describe, expect, test } from 'vitest';
import { addTime, cueBetween, formatClock, pause, resume, skipStep, snapshot, startTimer, type TimerStep } from './timer';

const s = (sec: number, kind = 'work'): TimerStep => ({ kind, durationMs: sec * 1000 });
const T0 = 1_000_000;

describe('timer', () => {
  test('counts down from timestamps', () => {
    const t = startTimer([s(90, 'rest')], T0);
    expect(snapshot(t, T0).remainingMs).toBe(90_000);
    expect(snapshot(t, T0 + 30_000).remainingMs).toBe(60_000);
    expect(snapshot(t, T0 + 90_000).finished).toBe(true);
  });

  test('is correct after 1 minute of locked screen (no ticks in between)', () => {
    const steps = [s(30), s(15, 'rest'), s(30), s(15, 'rest'), s(30)];
    const t = startTimer(steps, T0);
    // the app was in the background from second 5 to second 65
    const snap = snapshot(t, T0 + 65_000);
    // 30 + 15 = 45 → step 2 (work) started at 45 s, 20 s elapsed
    expect(snap.index).toBe(2);
    expect(snap.remainingMs).toBe(10_000);
    expect(snap.totalRemainingMs).toBe(10_000 + 15_000 + 30_000);
  });

  test('pause freezes time, resume continues', () => {
    let t = startTimer([s(60)], T0);
    t = pause(t, T0 + 10_000);
    expect(snapshot(t, T0 + 500_000).remainingMs).toBe(50_000);
    t = resume(t, T0 + 500_000);
    expect(snapshot(t, T0 + 510_000).remainingMs).toBe(40_000);
  });

  test('pause across a step boundary keeps the right step', () => {
    let t = startTimer([s(10), s(10, 'rest')], T0);
    t = pause(t, T0 + 12_000);
    expect(snapshot(t, T0 + 99_000).index).toBe(1);
    expect(snapshot(t, T0 + 99_000).remainingMs).toBe(8_000);
  });

  test('skip starts the next step now', () => {
    let t = startTimer([s(90, 'rest'), s(30)], T0);
    t = skipStep(t, T0 + 20_000);
    const snap = snapshot(t, T0 + 25_000);
    expect(snap.index).toBe(1);
    expect(snap.remainingMs).toBe(25_000);
  });

  test('skip while paused keeps it paused', () => {
    let t = pause(startTimer([s(10), s(10)], T0), T0 + 2_000);
    t = skipStep(t, T0 + 5_000);
    expect(snapshot(t, T0 + 60_000).remainingMs).toBe(10_000);
  });

  test('add time extends the current step', () => {
    let t = startTimer([s(60, 'rest')], T0);
    t = addTime(t, 30_000, T0 + 50_000);
    expect(snapshot(t, T0 + 50_000).remainingMs).toBe(40_000);
  });

  test('+30 s early in a rest is not swallowed (1:10 left → 1:40)', () => {
    let t = startTimer([s(90, 'rest')], T0);
    t = addTime(t, 30_000, T0 + 20_000);
    expect(snapshot(t, T0 + 20_000).remainingMs).toBe(100_000);
    t = addTime(t, 30_000, T0 + 20_000);
    expect(snapshot(t, T0 + 20_000).remainingMs).toBe(130_000);
    expect(snapshot(t, T0 + 150_000).finished).toBe(true);
  });

  test('cues: beep at 3, 2, 1 seconds and at the end, never twice', () => {
    const t = startTimer([s(5), s(5)], T0);
    const at = (ms: number) => snapshot(t, T0 + ms);
    expect(cueBetween(at(1_500), at(2_100))).toBe('tick'); // 3 s left
    expect(cueBetween(at(2_100), at(2_600))).toBeNull(); // still 3
    expect(cueBetween(at(2_600), at(3_100))).toBe('tick'); // 2 s left
    expect(cueBetween(at(4_900), at(5_100))).toBe('end');
    expect(cueBetween(null, at(4_100))).toBeNull();
  });

  test('cues after a long background pause: only one end signal', () => {
    const t = startTimer([s(5), s(5), s(5)], T0);
    expect(cueBetween(snapshot(t, T0 + 1_000), snapshot(t, T0 + 12_000))).toBe('end');
  });

  test('clock formatting', () => {
    expect(formatClock(90_000)).toBe('1:30');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(3_600_000)).toBe('60:00');
  });
});

import { improvements, pacePer500 } from './compare';

describe('summary comparisons', () => {
  const set = (exerciseId: string, reps: number, weightKg?: number) =>
    ({ id: 'x', updatedAt: 0, sessionId: 's', date: 'd', exerciseId, setIndex: 0, reps, weightKg, clean: true });
  test('more weight beats more reps; fewer sets are not "better"', () => {
    const now = [set('goblet_squat', 12, 14), set('goblet_squat', 12, 14), set('push_up', 10), set('push_up', 11), set('dead_bug', 8)];
    const prev = {
      goblet_squat: [set('goblet_squat', 20, 12), set('goblet_squat', 20, 12)],
      push_up: [set('push_up', 9), set('push_up', 9)],
      dead_bug: [set('dead_bug', 6), set('dead_bug', 6)],
    };
    expect(improvements(now, prev)).toEqual([
      { exerciseId: 'goblet_squat', kind: 'weight', diff: 2 },
      { exerciseId: 'push_up', kind: 'reps', diff: 3 },
    ]);
  });
  test('rowing pace per 500 m', () => {
    expect(pacePer500(5000, 25)).toBe(150);
    expect(pacePer500(0, 25)).toBeUndefined();
  });
});
