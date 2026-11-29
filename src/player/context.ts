import { plan } from '../data';
import type { EquipmentDefaults, Exercise } from '../data/types';
import type { Training } from './training';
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
  training?: Training,
): PlanContext {
  const week = training ? training.state.trainingWeek : currentWeek(settings, today);
  const phase = phaseForWeek(plan, week);
  const lightWeek = training ? training.state.light : isLightWeek(plan, week);
  return {
    plan,
    phase,
    week,
    weekInPhase: weekInPhase(phase, week),
    lightWeek,
    variant,
    ladderSteps: training?.ladderSteps,
    ladderFallback: training?.ladderFallback,
    ...extra,
  };
}

export function todayISO(): string {
  return toISODate(new Date());
}

/** Weights that can be set up at home for this exercise (empty: no weight). */
export function weightOptionsFor(ex: Exercise, equipment?: EquipmentDefaults): WeightOption[] {
  const eq = equipment ?? plan.equipmentDefaults;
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
