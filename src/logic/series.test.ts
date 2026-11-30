import { describe, expect, test } from 'vitest';
import { fitSize } from '../lib/photo';
import { alcoholStats, averageAt, compareValues, lastPerDay, parseMinSec, rollingAverage, rowVerdict } from './series';

describe('curves', () => {
  test('7-day average of body weight', () => {
    const pts = [
      { date: '2026-12-01', value: 110 },
      { date: '2026-12-03', value: 109 },
      { date: '2026-12-07', value: 108 },
      { date: '2026-12-09', value: 108.5 },
    ];
    expect(rollingAverage(pts)).toEqual([
      { date: '2026-12-01', value: 110 },
      { date: '2026-12-03', value: 109.5 },
      { date: '2026-12-07', value: 109 }, // 1.12 … 7.12: 110, 109, 108
      { date: '2026-12-09', value: 108.5 }, // 3.12 … 9.12: 109, 108, 108.5
    ]);
    expect(averageAt(pts, '2026-12-09')).toBe(108.5);
    expect(averageAt(pts, '2026-11-20')).toBeUndefined();
  });

  test('one value per day: the last entry wins', () => {
    expect(
      lastPerDay([
        { date: '2026-12-01', value: 111, updatedAt: 1 },
        { date: '2026-12-01', value: 110, updatedAt: 2 },
        { date: '2026-12-02', value: 109, updatedAt: 3 },
      ]),
    ).toEqual([
      { date: '2026-12-01', value: 110 },
      { date: '2026-12-02', value: 109 },
    ]);
  });
});

describe('2,000 m rowing test', () => {
  test('faster at the same heart rate = fitter', () => {
    expect(rowVerdict({ sec: 600, hr: 150 }, { sec: 590, hr: 150 })).toBe('fitter');
  });
  test('same time, lower heart rate = fitter', () => {
    expect(rowVerdict({ sec: 600, hr: 150 }, { sec: 601, hr: 144 })).toBe('fitter');
  });
  test('faster but clearly higher heart rate = pulled harder', () => {
    expect(rowVerdict({ sec: 600, hr: 145 }, { sec: 585, hr: 158 })).toBe('harder');
  });
  test('slower / same', () => {
    expect(rowVerdict({ sec: 600, hr: 150 }, { sec: 610, hr: 150 })).toBe('slower');
    expect(rowVerdict({ sec: 600, hr: 150 }, { sec: 601, hr: 151 })).toBe('same');
  });
  test('time input m:ss', () => {
    expect(parseMinSec('9:45')).toBe(585);
    expect(parseMinSec('10.05')).toBe(605);
    expect(parseMinSec('9:75')).toBeUndefined();
    expect(parseMinSec('abc')).toBeUndefined();
  });
});

describe('test comparison', () => {
  test('better depends on the measure', () => {
    const c = compareValues({ waist: 118, restingHr: 70, pushupMax: 10, vo2max: 33 }, { waist: 115, restingHr: 72, pushupMax: 14, vo2max: 33 });
    expect(c).toEqual([
      { kind: 'waist', from: 118, to: 115, diff: -3, better: true },
      { kind: 'restingHr', from: 70, to: 72, diff: 2, better: false },
      { kind: 'pushupMax', from: 10, to: 14, diff: 4, better: true },
      { kind: 'vo2max', from: 33, to: 33, diff: 0, better: false },
    ]);
  });
});

describe('alcohol-free days', () => {
  test('streak, month and week count', () => {
    const free = new Set(['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-05', '2026-11-30']);
    const s = alcoholStats(free, new Date(2026, 11, 6, 9), '2026-11-30');
    expect(s).toEqual({ streak: 3, thisMonth: 4, thisWeek: 5 });
    expect(alcoholStats(new Set([...free, '2026-12-06']), new Date(2026, 11, 6, 9), '2026-11-30').streak).toBe(4);
  });
});

describe('photos', () => {
  test('longest side 1280 px, never enlarged', () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitSize(1080, 2400)).toEqual({ width: 576, height: 1280 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
