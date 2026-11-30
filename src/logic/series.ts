// Turns stored data into the series for the curves and the test comparison.
import { daysBetween, parseISODate, toISODate } from './dates';

export interface Point {
  date: string;
  value: number;
}

/** 7-day average: for every day with a value, the mean of all values of the last 7 days. */
export function rollingAverage(points: Point[], days = 7): Point[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const dates = [...new Set(sorted.map((p) => p.date))];
  return dates.map((date) => {
    const end = parseISODate(date);
    const window = sorted.filter((p) => {
      const d = daysBetween(parseISODate(p.date), end);
      return d >= 0 && d < days;
    });
    const value = window.reduce((s, p) => s + p.value, 0) / window.length;
    return { date, value: Math.round(value * 10) / 10 };
  });
}

/** Latest 7-day average at a given day (for the test). */
export function averageAt(points: Point[], date: string, days = 7): number | undefined {
  const end = parseISODate(date);
  const window = points.filter((p) => {
    const d = daysBetween(parseISODate(p.date), end);
    return d >= 0 && d < days;
  });
  if (window.length === 0) return undefined;
  return Math.round((window.reduce((s, p) => s + p.value, 0) / window.length) * 10) / 10;
}

/** One value per day: the last one entered (measurements can be corrected the same day). */
export function lastPerDay(points: (Point & { updatedAt?: number })[]): Point[] {
  const m = new Map<string, Point & { updatedAt?: number }>();
  for (const p of points) {
    const cur = m.get(p.date);
    if (!cur || (p.updatedAt ?? 0) >= (cur.updatedAt ?? 0)) m.set(p.date, p);
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date)).map(({ date, value }) => ({ date, value }));
}

// ------------------------------------------------------------- 2,000 m rowing test

export type RowVerdict = 'fitter' | 'harder' | 'same' | 'slower';

/**
 * Time and heart rate together (TRAININGSPLAN): faster at the same or a lower
 * heart rate, or the same time at a lower heart rate = fitter. Faster but with
 * a clearly higher heart rate = just pulled harder.
 */
export function rowVerdict(prev: { sec: number; hr?: number }, cur: { sec: number; hr?: number }): RowVerdict {
  const dt = cur.sec - prev.sec; // negative = faster
  const dh = prev.hr !== undefined && cur.hr !== undefined ? cur.hr - prev.hr : 0;
  const TOL_SEC = 2;
  const TOL_HR = 2;
  if (dt < -TOL_SEC && dh <= TOL_HR) return 'fitter';
  if (Math.abs(dt) <= TOL_SEC && dh < -TOL_HR) return 'fitter';
  if (dt < -TOL_SEC && dh > TOL_HR) return 'harder';
  if (dt > TOL_SEC) return 'slower';
  return 'same';
}

export function parseMinSec(text: string): number | undefined {
  const m = text.trim().match(/^(\d{1,2})[:.,](\d{1,2})$/);
  if (!m) return undefined;
  const sec = Number(m[2]);
  if (sec >= 60) return undefined;
  return Number(m[1]) * 60 + sec;
}

// ------------------------------------------------------------- test comparison

export type Direction = 'lower' | 'higher';

/** Which way is "better" for each value of the test. */
export const BETTER: Record<string, Direction> = {
  weight: 'lower',
  waist: 'lower',
  restingHr: 'lower',
  stiffness: 'lower',
  row2000Sec: 'lower',
  row2000Hr: 'lower',
  vo2max: 'higher',
  pushupMax: 'higher',
  sleep: 'higher',
  steps: 'higher',
};

export interface Change {
  kind: string;
  from: number;
  to: number;
  diff: number;
  better: boolean;
}

export function compareValues(prev: Record<string, number>, cur: Record<string, number>): Change[] {
  const out: Change[] = [];
  for (const kind of Object.keys(cur)) {
    if (prev[kind] === undefined) continue;
    const diff = Math.round((cur[kind] - prev[kind]) * 10) / 10;
    const dir = BETTER[kind] ?? 'higher';
    out.push({ kind, from: prev[kind], to: cur[kind], diff, better: dir === 'lower' ? diff < 0 : diff > 0 });
  }
  return out;
}

// ------------------------------------------------------------- alcohol-free days

export interface AlcoholStats {
  /** Alcohol-free days in a row up to yesterday (today counts once ticked). */
  streak: number;
  thisMonth: number;
  thisWeek: number;
}

export function alcoholStats(freeDays: Set<string>, today: Date, weekStart: string): AlcoholStats {
  const t = toISODate(today);
  let streak = 0;
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!freeDays.has(t)) d.setDate(d.getDate() - 1);
  while (freeDays.has(toISODate(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  const month = t.slice(0, 7);
  const thisMonth = [...freeDays].filter((x) => x.startsWith(month) && x <= t).length;
  const thisWeek = [...freeDays].filter((x) => x >= weekStart && x <= t).length;
  return { streak, thisMonth, thisWeek };
}
