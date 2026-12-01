// Milestones and small surprises (SPEC "Easter Eggs"). Pure functions, no UI.
import type { JourneyFile, PlanFile } from '../data/types';

export type MilestoneKind = 'sessions' | 'phase' | 'weight10' | 'city' | 'coasters' | 'week' | 'birthday' | 'anniversary';

export interface Milestone {
  /** Unique id, stored once seen (e.g. "sessions:10", "city:kaunas:1", "week:2026-11-30"). */
  id: string;
  /** Key for messages from the son (e.g. "sessions_10", "city_kaunas", "week"). */
  key: string;
  kind: MilestoneKind;
  n?: number;
  city?: string;
  /** Big ones offer the victory song. */
  big: boolean;
}

export const SESSION_STEPS = [1, 10, 25, 50, 100, 150, 200, 300, 500, 750, 1000];
export const COASTER_STEPS = [7, 30, 50, 100, 200, 365, 500, 730, 1000];

export interface MilestoneInputs {
  todayISO: string;
  /** Sessions that count for a goal (no walks). */
  sessionCount: number;
  trainingWeek: number;
  /** Heaviest weight used with two dumbbells at once. */
  maxTwoDumbbellKg: number;
  rowMeters: number;
  alcoholFreeDays: number;
  weekCompleted: boolean;
  weekStart: string;
  /** MM-DD */
  birthday?: string;
  startDate: string;
}

/** Position on the rowing journey. */
export function journeyPosition(j: JourneyFile, meters: number) {
  const km = meters / 1000;
  const lap = Math.floor(km / j.loopKm);
  const inLap = km - lap * j.loopKm;
  let idx = 0;
  j.stops.forEach((s, i) => {
    if (s.km <= inLap) idx = i;
  });
  const next = j.stops[idx + 1] ?? { ...j.stops[0], km: j.loopKm };
  return { km, lap, inLap, last: j.stops[idx], next, toNextKm: next.km - inLap };
}

/** Every milestone reached so far (the UI shows the ones not seen yet). */
export function achievedMilestones(plan: PlanFile, j: JourneyFile, x: MilestoneInputs): Milestone[] {
  const out: Milestone[] = [];
  for (const n of SESSION_STEPS) {
    if (x.sessionCount >= n) out.push({ id: `sessions:${n}`, key: `sessions_${n}`, kind: 'sessions', n, big: n >= 50 });
  }
  for (const p of plan.phases) {
    if (p.weeks[1] !== null && x.trainingWeek > p.weeks[1]) out.push({ id: `phase:${p.id}`, key: `phase_${p.id}`, kind: 'phase', n: p.id, big: true });
  }
  if (x.maxTwoDumbbellKg >= 10) out.push({ id: 'weight10', key: 'weight10', kind: 'weight10', n: 10, big: true });

  // Rowing journey: every stop passed, on every lap (start in Vilnius on lap 0 does not count).
  const km = x.rowMeters / 1000;
  const laps = Math.floor(km / j.loopKm);
  for (let lap = 0; lap <= laps; lap++) {
    for (const s of j.stops) {
      const at = lap * j.loopKm + (s.km === 0 ? j.loopKm : s.km);
      if (at <= km) out.push({ id: `city:${s.id}:${lap + (s.km === 0 ? 1 : 0)}`, key: `city_${s.id}`, kind: 'city', city: s.id, n: lap + 1, big: !!s.big });
    }
  }

  for (const n of COASTER_STEPS) {
    if (x.alcoholFreeDays >= n) out.push({ id: `coasters:${n}`, key: `coasters_${n}`, kind: 'coasters', n, big: n >= 100 });
  }
  if (x.weekCompleted) out.push({ id: `week:${x.weekStart}`, key: 'week', kind: 'week', big: false });

  const md = x.todayISO.slice(5);
  const year = Number(x.todayISO.slice(0, 4));
  if (x.birthday && md === x.birthday) out.push({ id: `birthday:${year}`, key: 'birthday', kind: 'birthday', big: true });
  const startYear = Number(x.startDate.slice(0, 4));
  if (md === x.startDate.slice(5) && year > startYear) {
    const n = year - startYear;
    out.push({ id: `anniversary:${n}`, key: `anniversary_${n}`, kind: 'anniversary', n, big: true });
  }
  return out;
}

/**
 * What to celebrate now: the unseen milestones, but only the highest of each
 * kind (after an import or a long break he should not get ten pop-ups).
 */
export function toCelebrate(all: Milestone[], seen: Set<string>): { show: Milestone[]; markSeen: string[] } {
  const unseen = all.filter((m) => !seen.has(m.id));
  const best = new Map<string, Milestone>();
  for (const m of unseen) {
    const k = m.kind === 'city' ? 'city' : m.kind;
    const cur = best.get(k);
    if (!cur || (m.kind === 'city' ? true : (m.n ?? 0) >= (cur.n ?? 0))) best.set(k, m);
  }
  const order: MilestoneKind[] = ['birthday', 'anniversary', 'phase', 'weight10', 'sessions', 'city', 'coasters', 'week'];
  const show = [...best.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  return { show, markSeen: unseen.map((m) => m.id) };
}

/** Message from the son for a milestone, if one was imported. Text or {lt,en,de}. */
export type MessageMap = Record<string, string | Partial<Record<'lt' | 'en' | 'de', string>>>;

export function messageFor(map: MessageMap | undefined, m: Milestone, lang: 'lt' | 'en' | 'de'): string | undefined {
  if (!map) return undefined;
  const v = map[m.key] ?? map[m.kind] ?? (m.big ? map['big'] : undefined);
  if (!v) return undefined;
  if (typeof v === 'string') return v;
  return v[lang] ?? v.lt ?? v.de ?? v.en;
}

/** Validates an imported messages file: {"app":"tevuks_fit_messages","messages":{...}}. */
export function parseMessages(json: string): MessageMap {
  const f = JSON.parse(json) as { app?: string; messages?: unknown };
  if (!f || f.app !== 'tevuks_fit_messages' || !f.messages || typeof f.messages !== 'object') throw new Error('notMessages');
  return f.messages as MessageMap;
}

/** Rowing meters from all sessions that used the rower. */
export function totalRowMeters(sessions: { cardio?: { meters?: number; segments: { equipment: string }[] } }[]): number {
  return sessions.reduce((m, s) => m + (s.cardio?.meters && s.cardio.segments.some((x) => x.equipment === 'rower') ? s.cardio.meters : 0), 0);
}

const DAY = 86_400_000;

/**
 * Backup reminder: from the third session on, a week after the first one
 * without any backup, then every 14 days. "Later" waits 3 days.
 */
export function backupDue(x: { now: number; lastBackupAt?: number; snoozedAt?: number; sessions: number[] }): boolean {
  if (x.sessions.length < 3) return false;
  if (x.snoozedAt && x.now - x.snoozedAt < 3 * DAY) return false;
  if (x.lastBackupAt) return x.now - x.lastBackupAt >= 14 * DAY;
  return x.now - Math.min(...x.sessions) >= 7 * DAY;
}
