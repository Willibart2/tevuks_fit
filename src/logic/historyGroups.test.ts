import { describe, expect, test } from 'vitest';
import { groupHistory, type HistoryItem } from './historyGroups';

const item = (id: string, date: string, workoutId: string, hour = 12, minutes?: number): HistoryItem => ({
  id,
  date,
  workoutId,
  startedAt: new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).getTime(),
  walk: minutes ? { minutes, nordic: false } : undefined,
});

const items = [
  item('a', '2026-12-01', 'strength_a', 18),
  item('w1', '2026-12-01', 'walk', 8, 20),
  item('w2', '2026-12-01', 'walk', 13, 30),
  item('w3', '2026-12-01', 'walk', 20, 15),
  item('c', '2026-12-02', 'cardio_easy'),
  item('b', '2026-12-08', 'strength_b'),
  item('w4', '2026-12-09', 'walk', 12, 45),
];

describe('history grouping', () => {
  test('weeks newest first, walks of a day become one line', () => {
    const weeks = groupHistory(items, 'all');
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-07', '2026-11-30']);
    const first = weeks[1];
    expect(first.sessionCount).toBe(2);
    expect(first.walkCount).toBe(3);
    expect(first.walkMinutes).toBe(65);
    const tue = first.days.find((d) => d.date === '2026-12-01')!;
    expect(tue.sessions.map((s) => s.id)).toEqual(['a']);
    expect(tue.walks.map((s) => s.id)).toEqual(['w3', 'w2', 'w1']);
    expect(first.days.map((d) => d.date)).toEqual(['2026-12-02', '2026-12-01']);
  });

  test('filters', () => {
    expect(groupHistory(items, 'strength').flatMap((w) => w.days.flatMap((d) => d.sessions.map((s) => s.id)))).toEqual(['b', 'a']);
    expect(groupHistory(items, 'cardio')).toHaveLength(1);
    const walks = groupHistory(items, 'walk');
    expect(walks.reduce((n, w) => n + w.walkCount, 0)).toBe(4);
    expect(walks.every((w) => w.sessionCount === 0)).toBe(true);
  });
});
