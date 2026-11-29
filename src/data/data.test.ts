// Integrity checks for the content data files: if someone adds an exercise or
// video by hand and makes a mistake, these tests say exactly where.
import { describe, expect, test } from 'vitest';
import { exercises, workouts, cardioSplits, plan, mobilityVideos, getExercise, isRealVideoUrl, exerciseName } from './index';
import { EXERCISE_GROUPS, LANGS } from './types';

const ids = exercises.map((e) => e.id);

describe('exercises.json', () => {
  test('ids are unique and snake_case', () => {
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  test.each(exercises.map((e) => [e.id, e] as const))('%s is complete', (_id, ex) => {
    expect(ex.name.en.trim()).not.toBe('');
    expect(ex.name.de.trim()).not.toBe('');
    expect(EXERCISE_GROUPS).toContain(ex.group);
    expect(ex.reps.min).toBeGreaterThan(0);
    expect(ex.reps.min).toBeLessThanOrEqual(ex.reps.max);
    for (const lang of LANGS) {
      expect(ex.cues[lang]?.length, `cues.${lang}`).toBeGreaterThan(0);
      for (const cue of ex.cues[lang]) expect(cue.trim()).not.toBe('');
    }
    // all languages have the same number of cues
    expect(ex.cues.lt.length).toBe(ex.cues.en.length);
    expect(ex.cues.de.length).toBe(ex.cues.en.length);
    for (const alt of ex.alternatives) expect(getExercise(alt), `alternative ${alt}`).toBeDefined();
    for (const v of ex.videos) {
      expect(isRealVideoUrl(v.url), v.url).toBe(true);
      if (v.label) for (const lang of LANGS) expect(v.label[lang]).toBeTruthy();
    }
    if (ex.note) for (const lang of LANGS) expect(ex.note[lang]).toBeTruthy();
  });

  test('deadlift variants are capped at 15 reps', () => {
    for (const id of ['db_deadlift', 'db_romanian_deadlift', 'barbell_deadlift', 'barbell_romanian_deadlift']) {
      expect(getExercise(id)?.reps.max).toBe(15);
    }
  });

  test('every exercise from the SPEC table exists', () => {
    const spec = [
      'goblet_squat', 'push_up', 'db_bench_press', 'db_deadlift', 'one_arm_db_row', 'lateral_raise', 'biceps_curl',
      'dead_bug', 'split_squat', 'standing_db_press', 'prone_y_t_raise', 'db_romanian_deadlift', 'side_plank',
      'farmers_walk', 'box_squat', 'band_row', 'glute_bridge', 'band_pull_apart', 'band_curl', 'band_lateral_raise',
      'bird_dog', 'barbell_bench_press', 'barbell_floor_press', 'barbell_deadlift', 'barbell_romanian_deadlift',
      'cat_cow', 'open_book', 'half_kneeling_hip_flexor_stretch', 'doorway_chest_stretch', 'wall_slide', 'chin_tuck',
      'rower', 'bike', 'treadmill_walk', 'elliptical', 'walk', 'tibialis_raise',
    ];
    for (const id of spec) expect(ids, id).toContain(id);
  });

  test('every dumbbell exercise says whether it uses one or two dumbbells', () => {
    for (const ex of exercises) {
      const usesDumbbell = ex.equipment.includes('dumbbell') || ex.optionalEquipment?.includes('dumbbell');
      expect(usesDumbbell ? [1, 2] : [undefined], ex.id).toContain(ex.dumbbells);
    }
    expect(getExercise('goblet_squat')?.dumbbells).toBe(1);
    expect(getExercise('one_arm_db_row')?.dumbbells).toBe(1);
    expect(getExercise('db_bench_press')?.dumbbells).toBe(2);
  });

  test('YouTube video ids have 11 characters', () => {
    for (const ex of exercises) {
      for (const v of ex.videos) {
        const m = v.url.match(/(?:youtu\.be\/|shorts\/|v=)([A-Za-z0-9_-]+)/);
        expect(m?.[1]?.length, `${ex.id}: ${v.url}`).toBe(11);
      }
    }
  });

  test('Lithuanian uses the English exercise name', () => {
    const ex = getExercise('goblet_squat')!;
    expect(exerciseName(ex, 'lt')).toBe('Goblet Squat');
    expect(exerciseName(ex, 'en')).toBe('Goblet Squat');
    expect(exerciseName(ex, 'de')).toBe('Goblet-Kniebeuge');
  });
});

describe('workouts.json', () => {
  const ladderIds = Object.keys(plan.ladders);

  test.each(workouts.map((w) => [w.id, w] as const))('%s references valid content', (_id, w) => {
    for (const lang of LANGS) {
      expect(w.name[lang]).toBeTruthy();
      expect(w.description[lang]).toBeTruthy();
    }
    expect(w.locations.length).toBeGreaterThan(0);
    for (const item of w.items) {
      expect(!!item.exercise !== !!item.ladder, 'item needs exactly one of exercise/ladder').toBe(true);
      if (item.exercise) expect(getExercise(item.exercise), item.exercise).toBeDefined();
      if (item.ladder) expect(ladderIds, item.ladder).toContain(item.ladder);
    }
  });

  test('all workouts from the SPEC exist', () => {
    const wIds = workouts.map((w) => w.id);
    for (const id of ['strength_a', 'strength_b', 'circuit', 'cardio_easy', 'cardio_long', 'cardio_intervals', 'mobility', 'walk']) {
      expect(wIds).toContain(id);
    }
  });

  test('accessories (lateral raise, curls) are at the end of strength workouts', () => {
    for (const w of workouts.filter((x) => x.type === 'strength')) {
      const roles = w.items.map((i) => i.role);
      const firstAccessory = roles.indexOf('accessory');
      expect(roles.slice(firstAccessory).every((r) => r === 'accessory' || r === 'finisher')).toBe(true);
    }
  });

  test('tibialis raise ends strength B and is an optional circuit station', () => {
    const b = workouts.find((w) => w.id === 'strength_b')!;
    expect(b.items[b.items.length - 1]).toMatchObject({ exercise: 'tibialis_raise', role: 'accessory' });
    const circuit = workouts.find((w) => w.id === 'circuit')!;
    expect(circuit.items.find((i) => i.exercise === 'tibialis_raise')?.optional).toBe(true);
  });

  test('cardio splits reference cardio machines', () => {
    for (const s of cardioSplits) {
      for (const lang of LANGS) expect(s.name[lang]).toBeTruthy();
      for (const seg of s.segments) expect(getExercise(seg.equipment)?.group).toBe('cardio');
      for (const any of s.anyOf ?? []) expect(getExercise(any)?.group).toBe('cardio');
    }
  });
});

describe('plan.json', () => {
  test('start date is Monday 30.11.2026', () => {
    expect(plan.startDate).toBe('2026-11-30');
    expect(new Date(2026, 10, 30).getDay()).toBe(1);
  });

  test('phases are contiguous and never end', () => {
    const phases = plan.phases;
    expect(phases[0].weeks[0]).toBe(1);
    for (let i = 1; i < phases.length; i++) {
      expect(phases[i].weeks[0]).toBe((phases[i - 1].weeks[1] ?? NaN) + 1);
    }
    expect(phases[phases.length - 1].weeks[1]).toBeNull();
    for (const p of phases) {
      for (const lang of LANGS) {
        expect(p.name[lang]).toBeTruthy();
        expect(p.goals[lang].length).toBe(3);
      }
    }
  });

  test('ladders reference existing exercises and variants', () => {
    for (const [id, ladder] of Object.entries(plan.ladders)) {
      for (const lang of LANGS) expect(ladder.name[lang]).toBeTruthy();
      for (const step of ladder.steps) {
        const ex = getExercise(step.exercise);
        expect(ex, `${id}: ${step.exercise}`).toBeDefined();
        if (step.variant) expect(ex?.variants?.map((v) => v.id), `${id}: ${step.variant}`).toContain(step.variant);
        if (step.fallback) expect(getExercise(step.fallback)).toBeDefined();
      }
    }
  });

  test('circuit levels match the SPEC', () => {
    expect(plan.circuitLevels.map((l) => [l.workSec, l.restSec, l.rounds, l.roundRestSec])).toEqual([
      [30, 15, [2, 2], 90],
      [30, 15, [3, 3], 90],
      [40, 15, [3, 4], 90],
      [45, 15, [4, 5], 120],
    ]);
  });

  test('home equipment defaults (as given by the user)', () => {
    expect(plan.equipmentDefaults.dumbbell).toEqual({
      handleKg: 2,
      handles: 2,
      plates: [{ kg: 2, count: 4 }, { kg: 1, count: 8 }],
    });
    expect(plan.equipmentDefaults.barbell).toEqual({ barKg: 15, plates: [{ kg: 10, count: 4 }, { kg: 4, count: 2 }] });
  });

  test('4-week test includes the Garmin values', () => {
    const ids = plan.tests.map((t) => t.id);
    for (const id of ['vo2max', 'resting_hr', 'sleep']) expect(ids).toContain(id);
    expect(plan.tests.find((t) => t.id === 'sleep')?.optional).toBe(true);
  });

  test('test measurements are translated', () => {
    for (const m of plan.tests) for (const lang of LANGS) expect(m.name[lang] && m.how[lang]).toBeTruthy();
  });
});

describe('mobility_videos.json', () => {
  test('videos are valid', () => {
    expect(mobilityVideos.length).toBeGreaterThan(0);
    for (const v of mobilityVideos) {
      expect(isRealVideoUrl(v.url)).toBe(true);
      expect(v.minutes).toBeGreaterThan(0);
      for (const lang of LANGS) expect(v.title[lang]).toBeTruthy();
    }
  });
});
