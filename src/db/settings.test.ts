import 'fake-indexeddb/auto';
import { describe, expect, test } from 'vitest';
import { TevuksDb } from './db';
import { getSettings, updateSettings } from './settings';

describe('settings storage', () => {
  test('defaults: Lithuanian, start 30.11.2026, not onboarded', async () => {
    const db = new TevuksDb('test-defaults');
    const s = await getSettings(db);
    expect(s.lang).toBe('lt');
    expect(s.startDate).toBe('2026-11-30');
    expect(s.onboarded).toBe(false);
  });

  test('updates are stored with a fresh updatedAt', async () => {
    const db = new TevuksDb('test-update');
    const before = Date.now();
    await updateSettings({ lang: 'de', onboarded: true }, db);
    const s = await getSettings(db);
    expect(s.lang).toBe('de');
    expect(s.onboarded).toBe(true);
    expect(s.id).toBe('app');
    expect(s.updatedAt).toBeGreaterThanOrEqual(before);
  });
});
