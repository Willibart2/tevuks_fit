import 'fake-indexeddb/auto';
import { describe, expect, test } from 'vitest';
import { TevuksDb } from './db';
import { exportBackup, importBackup, parseBackup, summarizeBackup } from './backup';
import { saveSession, saveSet } from './sessions';
import { addMeasurement, addPhoto } from './measurements';
import { updateSettings } from './settings';

const base = {
  workoutId: 'cardio_easy', startedAt: 1, endedAt: 2, variant: 'normal' as const, status: 'done' as const,
  countsForGoal: true, doneFraction: 1, location: 'home' as const, backfilled: false, mainDevice: true,
};

describe('backup', () => {
  test('export on one device, import on another: all data and photos come back', async () => {
    const a = new TevuksDb('backup-a');
    await updateSettings({ lang: 'de', startDate: '2026-11-30', onboarded: true }, a);
    const s = await saveSession({ ...base, date: '2026-12-02' }, a);
    await saveSet({ sessionId: s.id, date: s.date, exerciseId: 'goblet_squat', setIndex: 0, reps: 12, weightKg: 10, clean: true }, a);
    await addMeasurement({ date: '2026-12-02', kind: 'weight', value: 88.5 }, a);
    const bytes = new Uint8Array([255, 216, 255, 0, 1, 2, 3, 250]);
    await addPhoto({ date: '2026-12-02', kind: 'display', sessionId: s.id, blob: new Blob([bytes], { type: 'image/jpeg' }), width: 4, height: 2 }, a);
    await a.active.put({ id: 'current', updatedAt: 1, data: { running: true } });

    // Through text, as with a real file.
    const json = JSON.stringify(await exportBackup(a, '0.5.0'));
    const file = parseBackup(json);
    expect(summarizeBackup(file)).toMatchObject({ sessions: 1, photos: 1, measurements: 1 });

    const b = new TevuksDb('backup-b');
    await updateSettings({ lang: 'lt' }, b);
    await saveSession({ ...base, date: '2026-01-01' }, b); // old data on the second device is replaced
    await importBackup(file, b);

    expect((await b.settings.get('app'))?.lang).toBe('de');
    const sessions = await b.sessions.toArray();
    expect(sessions.map((x) => x.id)).toEqual([s.id]);
    expect((await b.sets.toArray())[0].weightKg).toBe(10);
    expect((await b.measurements.toArray())[0].value).toBe(88.5);
    const photo = (await b.photos.toArray())[0];
    expect(photo.blob).toBeInstanceOf(Blob);
    expect(photo.blob.type).toBe('image/jpeg');
    expect(new Uint8Array(await photo.blob.arrayBuffer())).toEqual(bytes);
    // A running workout is not part of the backup.
    expect(await b.active.count()).toBe(0);
  });

  test('rejects files that are not a backup', () => {
    expect(() => parseBackup('nope')).toThrow('notJson');
    expect(() => parseBackup('{"app":"other","tables":{}}')).toThrow('notBackup');
    expect(() => parseBackup('{"app":"tevuks_fit","format":99,"tables":{}}')).toThrow('newerFormat');
  });
});
