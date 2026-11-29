import { describe, expect, test } from 'vitest';
import { plan } from '../data';
import { barbellOptions, dumbbellOptions, nearestOption, nextHeavier, nextLighter } from './weights';

const db = plan.equipmentDefaults.dumbbell;
const bb = plan.equipmentDefaults.barbell;

describe('home equipment weights', () => {
  test('one dumbbell (goblet squat, one-arm row): 2–18 kg in 2 kg steps', () => {
    expect(dumbbellOptions(db.handleKg, db.plates, 1).map((o) => o.kg)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18]);
  });

  test('two dumbbells at once: 2–10 kg per dumbbell', () => {
    expect(dumbbellOptions(db.handleKg, db.plates, 2).map((o) => o.kg)).toEqual([2, 4, 6, 8, 10]);
  });

  test('barbell: 15, 23, 35, 43, 55, 63 kg', () => {
    expect(barbellOptions(bb.barKg, bb.plates).map((o) => o.kg)).toEqual([15, 23, 35, 43, 55, 63]);
  });

  test('plates per side use as few plates as possible', () => {
    const twelve = dumbbellOptions(db.handleKg, db.plates, 1).find((o) => o.kg === 12)!;
    expect(twelve.perSide).toEqual([
      { kg: 2, perSide: 2 },
      { kg: 1, perSide: 1 },
    ]);
    const bar43 = barbellOptions(bb.barKg, bb.plates).find((o) => o.kg === 43)!;
    expect(bar43.perSide).toEqual([
      { kg: 10, perSide: 1 },
      { kg: 4, perSide: 1 },
    ]);
  });

  test('nearest, next heavier and lighter', () => {
    const opts = dumbbellOptions(db.handleKg, db.plates, 2);
    expect(nearestOption(opts, 7)?.kg).toBe(6);
    expect(nearestOption(opts, 13)?.kg).toBe(10);
    expect(nextHeavier(opts, 8)?.kg).toBe(10);
    expect(nextHeavier(opts, 10)).toBeUndefined();
    expect(nextLighter(opts, 8)?.kg).toBe(6);
  });
});
