// Friendly "better than last time" comparisons for the summary.
import type { SetRecord } from '../db/db';

export interface Improvement {
  exerciseId: string;
  kind: 'reps' | 'weight' | 'seconds';
  diff: number;
}

function total(sets: SetRecord[], key: 'reps' | 'seconds'): number {
  return sets.reduce((s, x) => s + (x[key] ?? 0), 0);
}

function maxWeight(sets: SetRecord[]): number {
  return sets.reduce((m, x) => Math.max(m, x.weightKg ?? 0), 0);
}

/** Compares this session's sets with the previous ones per exercise. */
export function improvements(now: SetRecord[], previousByExercise: Record<string, SetRecord[]>): Improvement[] {
  const out: Improvement[] = [];
  const ids = [...new Set(now.map((s) => s.exerciseId))];
  for (const id of ids) {
    const cur = now.filter((s) => s.exerciseId === id);
    const prev = previousByExercise[id];
    if (!prev || prev.length === 0) continue;
    const w = maxWeight(cur) - maxWeight(prev);
    if (w > 0) {
      out.push({ exerciseId: id, kind: 'weight', diff: w });
      continue;
    }
    if (w < 0) continue;
    const secs = total(cur, 'seconds') - total(prev, 'seconds');
    if (secs > 0) {
      out.push({ exerciseId: id, kind: 'seconds', diff: secs });
      continue;
    }
    const reps = total(cur, 'reps') - total(prev, 'reps');
    if (reps > 0 && cur.length >= prev.length) out.push({ exerciseId: id, kind: 'reps', diff: reps });
  }
  return out;
}

/** Rowing pace per 500 m in seconds. */
export function pacePer500(meters: number, minutes: number): number | undefined {
  if (!meters || !minutes) return undefined;
  return (minutes * 60 * 500) / meters;
}
