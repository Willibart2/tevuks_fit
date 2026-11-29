import type { Exercise } from '../data/types';

type T = (key: string, params?: Record<string, string | number>) => string;

/** "12–20 reps", "20–40 s", "5 reps" … plus "per side" where needed. */
export function formatTarget(ex: Pick<Exercise, 'reps' | 'perSide'>, t: T): string {
  const unit = ex.reps.unit ?? 'reps';
  const base =
    ex.reps.min === ex.reps.max
      ? t(`target.${unit}Fixed`, { n: ex.reps.min })
      : t(`target.${unit}`, { min: ex.reps.min, max: ex.reps.max });
  return ex.perSide ? `${base} ${t('exercises.perSide')}` : base;
}

/** Case- and accent-insensitive search key. */
export function searchKey(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
