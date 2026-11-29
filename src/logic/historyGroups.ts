// Groups the history by calendar week and day, so it stays clear even after
// many weeks with lots of walks: walks of one day become one line.
import { parseISODate, toISODate } from './dates';
import { mondayOf } from './trainingWeeks';

export interface HistoryItem {
  id: string;
  date: string;
  workoutId: string;
  startedAt: number;
  walk?: { minutes: number; nordic: boolean };
}

export type HistoryFilter = 'all' | 'strength' | 'cardio' | 'circuit' | 'mobility' | 'walk';

export const HISTORY_FILTERS: HistoryFilter[] = ['all', 'strength', 'cardio', 'circuit', 'mobility', 'walk'];

export function matchesFilter(workoutId: string, f: HistoryFilter): boolean {
  switch (f) {
    case 'all':
      return true;
    case 'strength':
      return workoutId.startsWith('strength');
    case 'cardio':
      return workoutId.startsWith('cardio');
    default:
      return workoutId === f;
  }
}

export interface HistoryDay<T extends HistoryItem> {
  date: string;
  sessions: T[];
  walks: T[];
  walkMinutes: number;
}

export interface HistoryWeek<T extends HistoryItem> {
  weekStart: string;
  days: HistoryDay<T>[];
  sessionCount: number;
  walkCount: number;
  walkMinutes: number;
}

export function groupHistory<T extends HistoryItem>(items: T[], filter: HistoryFilter): HistoryWeek<T>[] {
  const weeks = new Map<string, Map<string, HistoryDay<T>>>();
  for (const it of items) {
    if (!matchesFilter(it.workoutId, filter)) continue;
    const wk = toISODate(mondayOf(parseISODate(it.date)));
    const days = weeks.get(wk) ?? new Map<string, HistoryDay<T>>();
    weeks.set(wk, days);
    const day = days.get(it.date) ?? { date: it.date, sessions: [], walks: [], walkMinutes: 0 };
    days.set(it.date, day);
    if (it.workoutId === 'walk') {
      day.walks.push(it);
      day.walkMinutes += it.walk?.minutes ?? 0;
    } else day.sessions.push(it);
  }
  return [...weeks.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([weekStart, dayMap]) => {
      const days = [...dayMap.values()].sort((a, b) => b.date.localeCompare(a.date));
      for (const d of days) {
        d.sessions.sort((a, b) => b.startedAt - a.startedAt);
        d.walks.sort((a, b) => b.startedAt - a.startedAt);
      }
      return {
        weekStart,
        days,
        sessionCount: days.reduce((n, d) => n + d.sessions.length, 0),
        walkCount: days.reduce((n, d) => n + d.walks.length, 0),
        walkMinutes: days.reduce((n, d) => n + d.walkMinutes, 0),
      };
    });
}
