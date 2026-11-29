import { plan } from '../data';
import type { Exercise } from '../data/types';
import type { AppSettings } from '../db/db';
import { toISODate } from '../logic/dates';
import type { PlanContext, SessionVariant } from '../logic/sessionPlan';
import { calendarTrainingWeek, isLightWeek, phaseForWeek, weekInPhase } from '../logic/week';
import { barbellOptions, dumbbellOptions, type WeightOption } from '../logic/weights';

export function currentWeek(settings: AppSettings, today = new Date()): number {
  return calendarTrainingWeek(settings.startDate, today);
}

export function makeContext(
  settings: AppSettings,
  variant: SessionVariant,
  extra: Partial<PlanContext> = {},
  today = new Date(),
): PlanContext {
  const week = currentWeek(settings, today);
  const phase = phaseForWeek(plan, week);
  return { plan, phase, week, weekInPhase: weekInPhase(phase, week), lightWeek: isLightWeek(plan, week), variant, ...extra };
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Weights that can be set up at home for this exercise (empty: no weight). */
export function weightOptionsFor(ex: Exercise): WeightOption[] {
  const eq = plan.equipmentDefaults;
  if (ex.equipment.includes('barbell')) return barbellOptions(eq.barbell.barKg, eq.barbell.plates);
  if (ex.equipment.includes('dumbbell') || ex.optionalEquipment?.includes('dumbbell')) {
    return dumbbellOptions(eq.dumbbell.handleKg, eq.dumbbell.plates, ex.dumbbells ?? 2);
  }
  return [];
}

export function usesWeight(ex: Exercise): boolean {
  return weightOptionsFor(ex).length > 0;
}

export function weightOptional(ex: Exercise): boolean {
  return !ex.equipment.includes('dumbbell') && !ex.equipment.includes('barbell');
}
