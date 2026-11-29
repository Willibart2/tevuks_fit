// Possible dumbbell and barbell weights from the home equipment.
// Plates always go on in pairs (one per side).
import type { PlateSet } from '../data/types';

export interface PlateUse {
  kg: number;
  /** Plates of this weight on EACH side. */
  perSide: number;
}

export interface WeightOption {
  kg: number;
  perSide: PlateUse[];
}

interface Pair {
  kg: number;
  pairs: number;
}

function toPairs(plates: PlateSet[]): Pair[] {
  return plates
    .map((p) => ({ kg: p.kg, pairs: Math.floor(p.count / 2) }))
    .filter((p) => p.pairs > 0)
    .sort((a, b) => b.kg - a.kg);
}

/**
 * All weights for ONE implement, given how many identical implements are loaded
 * at the same time (2 dumbbells share the plates). Among several plate
 * combinations for the same weight the one with the fewest plates wins.
 */
function options(baseKg: number, plates: PlateSet[], implementsAtOnce: number): WeightOption[] {
  const pairs = toPairs(plates);
  const best = new Map<number, WeightOption>();
  const counts: number[] = new Array(pairs.length).fill(0);

  const visit = (i: number) => {
    if (i === pairs.length) {
      const kg = round(baseKg + 2 * pairs.reduce((s, p, j) => s + p.kg * counts[j], 0));
      const perSide = pairs.map((p, j) => ({ kg: p.kg, perSide: counts[j] })).filter((u) => u.perSide > 0);
      const plateCount = counts.reduce((a, b) => a + b, 0);
      const existing = best.get(kg);
      if (!existing || plateCount < existing.perSide.reduce((s, u) => s + u.perSide, 0)) {
        best.set(kg, { kg, perSide });
      }
      return;
    }
    const max = Math.floor(pairs[i].pairs / implementsAtOnce);
    for (let c = 0; c <= max; c++) {
      counts[i] = c;
      visit(i + 1);
    }
    counts[i] = 0;
  };
  visit(0);
  return [...best.values()].sort((a, b) => a.kg - b.kg);
}

function round(kg: number): number {
  return Math.round(kg * 100) / 100;
}

export function dumbbellOptions(handleKg: number, plates: PlateSet[], dumbbellsAtOnce: 1 | 2): WeightOption[] {
  return options(handleKg, plates, dumbbellsAtOnce);
}

export function barbellOptions(barKg: number, plates: PlateSet[]): WeightOption[] {
  return options(barKg, plates, 1);
}

/** The option closest to the wanted weight (ties go to the lighter one). */
export function nearestOption(opts: WeightOption[], kg: number): WeightOption | undefined {
  let best: WeightOption | undefined;
  for (const o of opts) {
    if (!best || Math.abs(o.kg - kg) < Math.abs(best.kg - kg)) best = o;
  }
  return best;
}

export function nextHeavier(opts: WeightOption[], kg: number): WeightOption | undefined {
  return opts.find((o) => o.kg > kg + 1e-9);
}

export function nextLighter(opts: WeightOption[], kg: number): WeightOption | undefined {
  return [...opts].reverse().find((o) => o.kg < kg - 1e-9);
}
