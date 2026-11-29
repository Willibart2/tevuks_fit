// One place that turns the stored data into the current training situation:
// training week, light week, weekly goals, accepted progression, last cardio.
import { useLiveQuery } from 'dexie-react-hooks';
import { plan } from '../data';
import type { AppSettings, DayLog, ProgressRecord, SessionRecord } from '../db/db';
import { db } from '../db/db';
import { toISODate } from '../logic/dates';
import type { LastCardio } from '../logic/sessionPlan';
import { computeTrainingState, weeklyGoals, type TrainingInputs, type TrainingState, type WeeklyGoals } from '../logic/trainingWeeks';
import { mondayOf } from '../logic/trainingWeeks';
import type { PastCircuit } from '../logic/progression';

export interface Training {
  today: Date;
  todayISO: string;
  state: TrainingState;
  weekly: WeeklyGoals;
  inputs: TrainingInputs;
  sessions: SessionRecord[];
  days: Record<string, DayLog>;
  progress: Record<string, ProgressRecord>;
  ladderSteps: Record<string, number>;
  ladderFallback: Record<string, boolean>;
  circuitHistory: PastCircuit[];
  lastCardio: (workoutId: string) => LastCardio | undefined;
}

export function buildTraining(
  settings: AppSettings,
  sessions: SessionRecord[],
  dayList: DayLog[],
  progressList: ProgressRecord[],
  today = new Date(),
): Training {
  const days = Object.fromEntries(dayList.map((d) => [d.id, d]));
  const progress = Object.fromEntries(progressList.map((p) => [p.id, p]));
  const dayLocations = Object.fromEntries(dayList.filter((d) => d.location).map((d) => [d.id, d.location!]));
  const inputs: TrainingInputs = {
    sessions: sessions.map((s) => ({ date: s.date, workoutId: s.workoutId, countsForGoal: s.countsForGoal, location: s.location })),
    dayLocations,
    overrides: settings.weekOverrides ?? {},
    manualWeek: settings.manualWeek,
  };
  const state = computeTrainingState(plan, settings.startDate, today, inputs);
  const weekly = weeklyGoals(plan, state, inputs, today);
  const ladderSteps: Record<string, number> = {};
  const ladderFallback: Record<string, boolean> = {};
  for (const p of progressList) {
    if (p.id.startsWith('ladder:')) {
      ladderSteps[p.id.slice(7)] = p.step ?? 0;
      if (p.fallback) ladderFallback[p.id.slice(7)] = true;
    }
  }
  const sorted = [...sessions].sort((a, b) => (b.date === a.date ? b.startedAt - a.startedAt : b.date.localeCompare(a.date)));
  const circuitHistory: PastCircuit[] = sorted
    .filter((s) => s.workoutId === 'circuit' && s.circuit && s.ampel !== 'red')
    .map((s) => ({ level: s.circuit!.level, status: s.status, effort: s.effort }));
  const weekStart = toISODate(mondayOf(today));
  const lastCardio = (workoutId: string): LastCardio | undefined => {
    const s = sorted.find((x) => x.workoutId === workoutId && x.cardio && x.variant !== 'short' && x.ampel !== 'red' && x.ampel !== 'yellow');
    if (!s?.cardio) return undefined;
    return { plannedMin: s.cardio.plannedMin, effort: s.effort, sameWeek: s.date >= weekStart };
  };
  return {
    today,
    todayISO: toISODate(today),
    state,
    weekly,
    inputs,
    sessions: sorted,
    days,
    progress,
    ladderSteps,
    ladderFallback,
    circuitHistory,
    lastCardio,
  };
}

export function useTraining(settings: AppSettings): Training | undefined {
  const data = useLiveQuery(
    async () => ({
      sessions: await db.sessions.toArray(),
      days: await db.dayLog.toArray(),
      progress: await db.progress.toArray(),
    }),
    [],
  );
  if (!data) return undefined;
  return buildTraining(settings, data.sessions, data.days, data.progress, new Date());
}
