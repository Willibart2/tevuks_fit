import { useLiveQuery } from 'dexie-react-hooks';
import { plan } from '../data';
import { db, type AppSettings, type TevuksDb } from './db';

export const DEFAULT_SETTINGS: Omit<AppSettings, 'updatedAt'> = {
  id: 'app',
  lang: 'lt',
  onboarded: false,
  isMainDevice: true,
  startDate: plan.startDate,
  storagePersisted: false,
};

export async function getSettings(database: TevuksDb = db): Promise<AppSettings> {
  const row = await database.settings.get('app');
  return row ?? { ...DEFAULT_SETTINGS, updatedAt: 0 };
}

export async function updateSettings(
  changes: Partial<Omit<AppSettings, 'id' | 'updatedAt'>>,
  database: TevuksDb = db,
): Promise<AppSettings> {
  return database.transaction('rw', database.settings, async () => {
    const current = await getSettings(database);
    const next: AppSettings = { ...current, ...changes, id: 'app', updatedAt: Date.now() };
    await database.settings.put(next);
    return next;
  });
}

/** Live settings for React; undefined while loading. */
export function useSettings(): AppSettings | undefined {
  return useLiveQuery(() => getSettings(), []);
}

/** Ask the browser not to evict our data (SPEC: on first start). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}
