// Training week and phase helpers.
// NOTE (stage 2): the training week is still counted in calendar weeks from the
// start date. Stage 3 replaces this with "completed training weeks" (SPEC).
import type { Phase, PlanFile } from '../data/types';
import { daysBetween, parseISODate } from './dates';

export function calendarTrainingWeek(startISO: string, today: Date): number {
  const days = daysBetween(parseISODate(startISO), today);
  return days < 0 ? 1 : Math.floor(days / 7) + 1;
}

export function phaseForWeek(plan: PlanFile, week: number): Phase {
  return (
    plan.phases.find((p) => week >= p.weeks[0] && (p.weeks[1] === null || week <= p.weeks[1])) ??
    plan.phases[plan.phases.length - 1]
  );
}

export function weekInPhase(phase: Phase, week: number): number {
  return week - phase.weeks[0] + 1;
}

/** Light weeks: every 4th week, in the ongoing phase week 7 of each 8-week cycle. */
export function isLightWeek(plan: PlanFile, week: number): boolean {
  const phase = phaseForWeek(plan, week);
  if (phase.cycle) {
    const cycleWeek = ((week - phase.weeks[0]) % phase.cycle.lengthWeeks) + 1;
    return phase.cycle.blocks.some((b) => b.type === 'light' && cycleWeek >= b.weeks[0] && cycleWeek <= b.weeks[1]);
  }
  return week % plan.lightWeekEvery === 0;
}
