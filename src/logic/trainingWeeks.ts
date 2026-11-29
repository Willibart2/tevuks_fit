// Training weeks instead of calendar weeks (SPEC "Trainingswochen statt Kalenderwochen").
// The plan counts COMPLETED training weeks. Everything is computed from the
// stored sessions every time, so there is no hidden state that can get out of
// sync – a Sunday evening evaluation is simply "the first time the app is
// opened in the next week".
import type { Location, PlanFile } from '../data/types';
import { daysBetween, parseISODate, toISODate } from './dates';
import { isLightWeek, phaseForWeek } from './week';

export interface CountedSession {
  date: string;
  workoutId: string;
  countsForGoal: boolean;
  location: Location;
}

export type WeekOverride = 'done' | 'repeat' | 'travel';

export interface TrainingInputs {
  sessions: CountedSession[];
  /** Location chosen per day (from the location switch). */
  dayLocations: Record<string, Location>;
  /** Manual corrections per calendar week (key: Monday, YYYY-MM-DD). */
  overrides: Record<string, WeekOverride>;
  /** "From the week starting on X, the training week is N" (settings). */
  manualWeek?: { weekStart: string; week: number };
}

export type WeekResult = 'done' | 'missed' | 'travel';

export interface WeekRecord {
  weekStart: string;
  trainingWeek: number;
  result: WeekResult;
  light: boolean;
  manual: boolean;
}

export interface TrainingState {
  started: boolean;
  /** Current training week (1-based). */
  trainingWeek: number;
  /** Monday of the current calendar week. */
  weekStart: string;
  light: boolean;
  lightReason: 'regular' | 'reentry' | null;
  /** Current week counts as a travel week (≥3 hotel days so far, or marked). */
  travel: boolean;
  /** The current training week repeats the previous one (not completed / travel). */
  repeat: WeekResult | null;
  history: WeekRecord[];
  /** ≥10 days without a counting session: restart with lighter weights. */
  restart: boolean;
  daysSinceTraining: number | null;
}

export const STRENGTH_WORKOUTS = ['strength_a', 'strength_b'];

export function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - dow);
  return x;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export interface WeekCounts {
  strength: number;
  other: number;
  byWorkout: Record<string, number>;
  hotelDays: number;
}

export function countWeek(plan: PlanFile, weekStart: Date, inputs: TrainingInputs, upTo?: Date): WeekCounts {
  const start = toISODate(weekStart);
  const endExclusive = toISODate(addDays(weekStart, 7));
  const limit = upTo ? toISODate(addDays(upTo, 1)) : endExclusive;
  const end = limit < endExclusive ? limit : endExclusive;
  const inWeek = inputs.sessions.filter((s) => s.date >= start && s.date < end);
  const counted = inWeek.filter((s) => s.countsForGoal);
  const byWorkout: Record<string, number> = {};
  for (const s of counted) byWorkout[s.workoutId] = (byWorkout[s.workoutId] ?? 0) + 1;
  const strength = counted.filter((s) => STRENGTH_WORKOUTS.includes(s.workoutId)).length;
  const other = counted.filter((s) => plan.weekCompletion.otherWorkouts.includes(s.workoutId)).length;
  const hotel = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const day = toISODate(addDays(weekStart, i));
    if (day >= end) break;
    const loc = inputs.dayLocations[day];
    if (loc && loc !== 'home') hotel.add(day);
  }
  for (const s of inWeek) if (s.location !== 'home') hotel.add(s.date);
  return { strength, other, byWorkout, hotelDays: hotel.size };
}

export function weekCompleted(plan: PlanFile, c: WeekCounts): boolean {
  return c.strength >= plan.weekCompletion.minStrength && c.other >= plan.weekCompletion.minOther;
}

export function computeTrainingState(plan: PlanFile, startISO: string, today: Date, inputs: TrainingInputs): TrainingState {
  const startMonday = mondayOf(parseISODate(startISO));
  const currentMonday = mondayOf(today);
  const started = daysBetween(parseISODate(startISO), today) >= 0;

  let trainingWeek = 1;
  let consecutiveMissed = 0;
  let reentryNext = false;
  let lastResult: WeekResult | null = null;
  const history: WeekRecord[] = [];

  for (let w = new Date(startMonday); w < currentMonday; w = addDays(w, 7)) {
    const key = toISODate(w);
    if (inputs.manualWeek && inputs.manualWeek.weekStart === key) {
      trainingWeek = inputs.manualWeek.week;
      consecutiveMissed = 0;
      reentryNext = false;
    }
    const lightNow = reentryNext || isLightWeek(plan, trainingWeek);
    const counts = countWeek(plan, w, inputs);
    const override = inputs.overrides[key];
    let result: WeekResult;
    if (override === 'done') result = 'done';
    else if (override === 'repeat') result = 'missed';
    else if (weekCompleted(plan, counts)) result = 'done';
    else if (override === 'travel' || counts.hotelDays >= plan.travelWeekMinDays) result = 'travel';
    else result = 'missed';

    history.push({ weekStart: key, trainingWeek, result, light: lightNow, manual: !!override });
    if (reentryNext) {
      reentryNext = false;
      consecutiveMissed = 0;
    }
    if (result === 'done') {
      trainingWeek++;
      consecutiveMissed = 0;
    } else if (result === 'missed') {
      consecutiveMissed++;
      if (consecutiveMissed >= 2) reentryNext = true;
    }
    lastResult = result;
  }

  const currentKey = toISODate(currentMonday);
  if (inputs.manualWeek && inputs.manualWeek.weekStart === currentKey) {
    trainingWeek = inputs.manualWeek.week;
    reentryNext = false;
    lastResult = null;
  }

  const regular = isLightWeek(plan, trainingWeek);
  const light = reentryNext || regular;
  const now = countWeek(plan, currentMonday, inputs, today);
  const travel = inputs.overrides[currentKey] === 'travel' || now.hotelDays >= plan.travelWeekMinDays;

  const counting = inputs.sessions.filter((s) => s.countsForGoal && s.workoutId !== 'walk' && s.workoutId !== 'mobility');
  const lastDate = counting.reduce<string | null>((m, s) => (m === null || s.date > m ? s.date : m), null);
  const daysSinceTraining = lastDate ? daysBetween(parseISODate(lastDate), today) : null;
  const restart = daysSinceTraining !== null && daysSinceTraining >= plan.restart.afterDays;

  return {
    started,
    trainingWeek,
    weekStart: currentKey,
    light,
    lightReason: reentryNext ? 'reentry' : regular ? 'regular' : null,
    travel,
    repeat: lastResult === 'missed' || lastResult === 'travel' ? lastResult : null,
    history,
    restart,
    daysSinceTraining,
  };
}

// ------------------------------------------------------------- weekly goals

export type GoalId = 'strength' | 'circuit' | 'cardio_easy' | 'cardio_long' | 'cardio_intervals';

export interface Goal {
  id: GoalId;
  /** Target range, e.g. [2, 3] for "2–3". */
  target: [number, number];
  done: number;
}

export interface WeeklyGoals {
  goals: Goal[];
  /** For "week done": what is still missing. */
  missingStrength: number;
  missingOther: number;
  completed: boolean;
  travel: boolean;
  /** Travel goal: sessions of any kind. */
  travelSessions: { target: [number, number]; done: number };
}

export function weeklyGoals(plan: PlanFile, state: TrainingState, inputs: TrainingInputs, today: Date): WeeklyGoals {
  const week = state.trainingWeek;
  const phase = phaseForWeek(plan, week);
  const counts = countWeek(plan, parseISODate(state.weekStart), inputs, today);
  const n = (id: string) => counts.byWorkout[id] ?? 0;
  const goals: Goal[] = [];

  const sOverride = phase.strength.weekOverrides?.[String(week)];
  const strengthTarget: [number, number] = sOverride !== undefined ? [sOverride, sOverride] : phase.strength.perWeek;
  goals.push({ id: 'strength', target: strengthTarget, done: n('strength_a') + n('strength_b') });

  if (week >= (phase.circuit.fromWeek ?? 1) && phase.circuit.perWeek[1] > 0) {
    goals.push({ id: 'circuit', target: phase.circuit.perWeek, done: n('circuit') });
  }
  if (phase.cardio.easyPerWeek > 0) {
    goals.push({ id: 'cardio_easy', target: [phase.cardio.easyPerWeek, phase.cardio.easyPerWeek], done: n('cardio_easy') });
  }
  if (phase.cardio.intervals && phase.cardio.intervalsPerWeek > 0) {
    goals.push({ id: 'cardio_intervals', target: [phase.cardio.intervalsPerWeek, phase.cardio.intervalsPerWeek], done: n('cardio_intervals') });
  }
  if (phase.cardio.longPerWeek > 0) {
    goals.push({ id: 'cardio_long', target: [phase.cardio.longPerWeek, phase.cardio.longPerWeek], done: n('cardio_long') });
  }

  const missingStrength = Math.max(0, plan.weekCompletion.minStrength - counts.strength);
  const missingOther = Math.max(0, plan.weekCompletion.minOther - counts.other);
  const anySessions = counts.strength + counts.other;
  return {
    goals,
    missingStrength,
    missingOther,
    completed: missingStrength === 0 && missingOther === 0,
    travel: state.travel,
    travelSessions: { target: plan.travelGoal.sessions, done: anySessions },
  };
}

/** Days of the current week (Mon–Sun) on which something was ticked. */
export function weekDays(weekStart: string, doneDates: Set<string>, today: Date): { date: string; done: boolean; today: boolean; future: boolean }[] {
  const start = parseISODate(weekStart);
  const t = toISODate(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = toISODate(addDays(start, i));
    return { date, done: doneDates.has(date), today: date === t, future: date > t };
  });
}

/** Estimated end date of the current phase if every week is completed. */
export function estimatedPhaseEnd(plan: PlanFile, state: TrainingState): Date | null {
  const phase = phaseForWeek(plan, state.trainingWeek);
  if (phase.weeks[1] === null) return null;
  const weeksLeft = phase.weeks[1] - state.trainingWeek;
  return addDays(parseISODate(state.weekStart), weeksLeft * 7 + 6);
}

/** Weeks until the next light week (test week). 0 = this week. */
export function weeksUntilLight(plan: PlanFile, state: TrainingState): number {
  for (let i = 0; i < 12; i++) if (isLightWeek(plan, state.trainingWeek + i)) return i;
  return 0;
}
