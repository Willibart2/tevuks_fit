// Data access for sessions, sets and the running workout.
import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, type SessionRecord, type SetRecord, type TevuksDb } from './db';

export type NewSession = Omit<SessionRecord, 'id' | 'updatedAt'> & { id?: string };
export type NewSet = Omit<SetRecord, 'id' | 'updatedAt'> & { id?: string };

export async function saveSession(s: NewSession, database: TevuksDb = db): Promise<SessionRecord> {
  const rec: SessionRecord = { ...s, id: s.id ?? newId(), updatedAt: Date.now() };
  await database.sessions.put(rec);
  return rec;
}

export async function updateSession(id: string, changes: Partial<SessionRecord>, database: TevuksDb = db) {
  await database.sessions.update(id, { ...changes, updatedAt: Date.now() });
}

export async function saveSet(s: NewSet, database: TevuksDb = db): Promise<SetRecord> {
  const rec: SetRecord = { ...s, id: s.id ?? newId(), updatedAt: Date.now() };
  await database.sets.put(rec);
  return rec;
}

export async function deleteSession(id: string, database: TevuksDb = db) {
  await database.transaction('rw', database.sessions, database.sets, async () => {
    await database.sets.where('sessionId').equals(id).delete();
    await database.sessions.delete(id);
  });
}

export async function getSession(id: string, database: TevuksDb = db) {
  return database.sessions.get(id);
}

export async function setsOfSession(sessionId: string, database: TevuksDb = db): Promise<SetRecord[]> {
  const sets = await database.sets.where('sessionId').equals(sessionId).toArray();
  return sets.sort((a, b) => a.updatedAt - b.updatedAt);
}

/** Sets of the most recent earlier session that contained this exercise. */
export async function lastSetsForExercise(
  exerciseId: string,
  excludeSessionId?: string,
  database: TevuksDb = db,
): Promise<SetRecord[]> {
  const all = await database.sets.where('exerciseId').equals(exerciseId).toArray();
  const earlier = all.filter((s) => s.sessionId !== excludeSessionId);
  if (earlier.length === 0) return [];
  const latest = earlier.reduce((a, b) => (b.date > a.date || (b.date === a.date && b.updatedAt > a.updatedAt) ? b : a));
  return earlier.filter((s) => s.sessionId === latest.sessionId).sort((a, b) => a.setIndex - b.setIndex);
}

export function useSessions(): SessionRecord[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.sessions.toArray();
    return all.sort((a, b) => (b.date === a.date ? b.startedAt - a.startedAt : b.date.localeCompare(a.date)));
  }, []);
}

export function useSession(id: string) {
  return useLiveQuery(async () => {
    const session = await db.sessions.get(id);
    const sets = session ? await setsOfSession(id) : [];
    return { session, sets };
  }, [id]);
}

// ---- running workout (survives reloads and the app being closed)

export async function saveActive<T>(data: T, database: TevuksDb = db) {
  await database.active.put({ id: 'current', updatedAt: Date.now(), data });
}

export async function loadActive<T>(database: TevuksDb = db): Promise<T | undefined> {
  return (await database.active.get('current'))?.data as T | undefined;
}

export async function clearActive(database: TevuksDb = db) {
  await database.active.delete('current');
}

export function useActive<T>(): { loaded: boolean; data: T | undefined } {
  const row = useLiveQuery(async () => ({ row: await db.active.get('current') }), []);
  return { loaded: row !== undefined, data: row?.row?.data as T | undefined };
}

/** All earlier sessions of one exercise, newest first, each with its sets. */
export async function exerciseHistory(exerciseId: string, limit = 3, database: TevuksDb = db) {
  const sets = await database.sets.where('exerciseId').equals(exerciseId).toArray();
  const bySession = new Map<string, SetRecord[]>();
  for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  const sessions = await database.sessions.bulkGet([...bySession.keys()]);
  return sessions
    .filter((s): s is SessionRecord => !!s)
    .sort((a, b) => (b.date === a.date ? b.startedAt - a.startedAt : b.date.localeCompare(a.date)))
    .slice(0, limit)
    .map((s) => ({ sessionId: s.id, date: s.date, sets: bySession.get(s.id)!.sort((a, b) => a.setIndex - b.setIndex) }));
}
