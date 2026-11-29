// The big "next session" suggestion on the Today screen. Depends on the time
// of day, the location, the weekly progress and the rules for combining
// sessions (SPEC "Regeln für das Zusammenlegen").
import type { Location, PlanFile, Workout } from '../data/types';
import type { WeeklyGoals } from './trainingWeeks';
import { STRENGTH_WORKOUTS } from './trainingWeeks';
import { phaseForWeek } from './week';

export interface SuggestInput {
  plan: PlanFile;
  workouts: Workout[];
  now: Date;
  location: Location;
  quietBeforeHour: number;
  trainingWeek: number;
  weekly: WeeklyGoals;
  /** Sessions of today and yesterday that count (no walks/mobility needed). */
  todayWorkouts: string[];
  yesterdayWorkouts: string[];
  lastStrength: string | null;
  mobilityDoneToday: boolean;
}

export type SuggestReason =
  | 'strengthDue'
  | 'quietMorning'
  | 'weekendLong'
  | 'cardioDue'
  | 'intervalsDue'
  | 'circuitDue'
  | 'longDue'
  | 'noStrengthToday'
  | 'strengthDoneToday'
  | 'extra'
  | 'mobilityDaily'
  | 'enoughToday'
  | 'allDone'
  | 'travel';

export interface Suggestion {
  workoutId: string;
  reason: SuggestReason;
}

export function nextStrength(lastStrength: string | null): string {
  return lastStrength === 'strength_a' ? 'strength_b' : 'strength_a';
}

export function suggestSession(i: SuggestInput): Suggestion {
  const phase = phaseForWeek(i.plan, i.trainingWeek);
  const workout = (id: string) => i.workouts.find((w) => w.id === id)!;
  const hour = i.now.getHours();
  const quiet = i.location === 'home' && hour < i.quietBeforeHour;
  const weekend = i.now.getDay() === 0 || i.now.getDay() === 6;
  const counting = (ids: string[]) => ids.filter((id) => id !== 'walk' && id !== 'mobility');
  const doneToday = counting(i.todayWorkouts);

  const possible = (id: string) => {
    const w = workout(id);
    if (!w.locations.includes(i.location)) return false;
    if (quiet && !w.quiet) return false;
    if (w.availableFromWeek && i.trainingWeek < w.availableFromWeek) return false;
    if (id === 'cardio_intervals' && !phase.cardio.intervals) return false;
    if (doneToday.includes(id)) return false;
    return true;
  };
  const goal = (id: string) => i.weekly.goals.find((g) => g.id === id);
  const below = (id: string, end: 0 | 1 = 0) => {
    const g = goal(id);
    return !!g && g.done < g.target[end];
  };

  // Max two sessions a day.
  if (doneToday.length >= i.plan.rules.maxSessionsPerDay) {
    return i.mobilityDoneToday ? { workoutId: 'walk', reason: 'enoughToday' } : { workoutId: 'mobility', reason: 'enoughToday' };
  }

  // Strength: at most one per day and never on two days in a row.
  const strengthToday = doneToday.some((id) => STRENGTH_WORKOUTS.includes(id));
  const strengthYesterday = i.yesterdayWorkouts.some((id) => STRENGTH_WORKOUTS.includes(id));
  const strengthOk = !strengthToday && !strengthYesterday;
  const strengthId = nextStrength(i.lastStrength);
  const goalStrength = goal('strength');

  if (quiet) {
    if (below('circuit', 1) && possible('circuit')) return { workoutId: 'circuit', reason: 'quietMorning' };
    if (!i.mobilityDoneToday) return { workoutId: 'mobility', reason: 'quietMorning' };
    return { workoutId: 'walk', reason: 'quietMorning' };
  }

  if (i.weekly.travel && i.location !== 'home') {
    if (strengthOk && possible(strengthId)) return { workoutId: strengthId, reason: 'travel' };
    if (possible('circuit')) return { workoutId: 'circuit', reason: 'travel' };
    if (possible('cardio_easy')) return { workoutId: 'cardio_easy', reason: 'travel' };
  }

  if (goalStrength && goalStrength.done < goalStrength.target[0] && strengthOk && possible(strengthId)) {
    return { workoutId: strengthId, reason: 'strengthDue' };
  }
  if (weekend && below('cardio_long') && possible('cardio_long')) return { workoutId: 'cardio_long', reason: 'weekendLong' };
  if (below('cardio_intervals') && possible('cardio_intervals')) return { workoutId: 'cardio_intervals', reason: 'intervalsDue' };
  if (below('cardio_easy') && possible('cardio_easy')) {
    const strengthMissing = !!goalStrength && goalStrength.done < goalStrength.target[0];
    const reason: SuggestReason = !strengthMissing ? 'cardioDue' : strengthToday ? 'strengthDoneToday' : 'noStrengthToday';
    return { workoutId: 'cardio_easy', reason };
  }
  if (below('circuit') && possible('circuit')) return { workoutId: 'circuit', reason: 'circuitDue' };
  if (below('cardio_long') && possible('cardio_long')) return { workoutId: 'cardio_long', reason: 'longDue' };
  if (goalStrength && goalStrength.done < goalStrength.target[1] && strengthOk && possible(strengthId)) {
    return { workoutId: strengthId, reason: 'extra' };
  }
  if (below('circuit', 1) && possible('circuit')) return { workoutId: 'circuit', reason: 'extra' };
  if (!i.mobilityDoneToday) return { workoutId: 'mobility', reason: i.weekly.completed ? 'allDone' : 'mobilityDaily' };
  return { workoutId: 'walk', reason: 'allDone' };
}
