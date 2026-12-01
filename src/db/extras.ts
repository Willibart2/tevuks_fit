import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ExtraRecord, type TevuksDb } from './db';

export async function setExtra(id: ExtraRecord['id'], data: Partial<Pick<ExtraRecord, 'blob' | 'data'>>, database: TevuksDb = db) {
  await database.extras.put({ id, ...data, updatedAt: Date.now() });
}

export async function deleteExtra(id: ExtraRecord['id'], database: TevuksDb = db) {
  await database.extras.delete(id);
}

/** All extras by id; undefined while loading. */
export function useExtras(): Partial<Record<ExtraRecord['id'], ExtraRecord>> | undefined {
  return useLiveQuery(async () => Object.fromEntries((await db.extras.toArray()).map((e) => [e.id, e])), []);
}

/** Adds milestone ids to the "seen" list. */
export async function markSeen(ids: string[], database: TevuksDb = db) {
  if (ids.length === 0) return;
  await database.transaction('rw', database.extras, async () => {
    const cur = ((await database.extras.get('seen'))?.data as string[] | undefined) ?? [];
    await database.extras.put({ id: 'seen', data: [...new Set([...cur, ...ids])], updatedAt: Date.now() });
  });
}
