import 'fake-indexeddb/auto';
import { describe, expect, test } from 'vitest';
import { TevuksDb } from './db';
import { clearActive, deleteSession, lastSetsForExercise, loadActive, saveActive, saveSession, saveSet } from './sessions';

const base = {
  workoutId: 'strength_a', startedAt: 1, endedAt: 2, variant: 'normal' as const, status: 'done' as const,
  countsForGoal: true, doneFraction: 1, location: 'home' as const, backfilled: false, mainDevice: true,
};

describe('sessions storage', () => {
  test('last sets for an exercise come from the latest earlier session', async () => {
    const db = new TevuksDb('test-last');
    const s1 = await saveSession({ ...base, date: '2026-12-01' }, db);
    const s2 = await saveSession({ ...base, date: '2026-12-03' }, db);
    await saveSet({ sessionId: s1.id, date: s1.date, exerciseId: 'goblet_squat', setIndex: 0, reps: 12, weightKg: 10, clean: true }, db);
    await saveSet({ sessionId: s2.id, date: s2.date, exerciseId: 'goblet_squat', setIndex: 1, reps: 13, weightKg: 12, clean: true }, db);
    await saveSet({ sessionId: s2.id, date: s2.date, exerciseId: 'goblet_squat', setIndex: 0, reps: 14, weightKg: 12, clean: true }, db);
    const last = await lastSetsForExercise('goblet_squat', undefined, db);
    expect(last.map((s) => s.reps)).toEqual([14, 13]);
    const beforeS2 = await lastSetsForExercise('goblet_squat', s2.id, db);
    expect(beforeS2.map((s) => s.reps)).toEqual([12]);
  });

  test('deleting a session removes its sets; records carry id and updatedAt', async () => {
    const db = new TevuksDb('test-delete');
    const s = await saveSession({ ...base, date: '2026-12-01' }, db);
    expect(s.id).toBeTruthy();
    expect(s.updatedAt).toBeGreaterThan(0);
    await saveSet({ sessionId: s.id, date: s.date, exerciseId: 'push_up', setIndex: 0, reps: 10, clean: true }, db);
    await deleteSession(s.id, db);
    expect(await db.sets.count()).toBe(0);
    expect(await db.sessions.count()).toBe(0);
  });

  test('running workout is stored and cleared', async () => {
    const db = new TevuksDb('test-active');
    await saveActive({ kind: 'strength', blockIdx: 2 }, db);
    expect(await loadActive<{ blockIdx: number }>(db)).toEqual({ kind: 'strength', blockIdx: 2 });
    await clearActive(db);
    expect(await loadActive(db)).toBeUndefined();
  });
});
