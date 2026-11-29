// Per-day records (location, mobility done, alcohol-free) and accepted progression.
import { db, type DayLog, type ProgressRecord, type TevuksDb } from './db';

export async function updateDay(date: string, changes: Partial<Omit<DayLog, 'id' | 'updatedAt'>>, database: TevuksDb = db) {
  const cur = await database.dayLog.get(date);
  await database.dayLog.put({ ...cur, ...changes, id: date, updatedAt: Date.now() });
}

export async function setProgress(id: string, changes: Partial<Omit<ProgressRecord, 'id' | 'updatedAt'>>, database: TevuksDb = db) {
  const cur = await database.progress.get(id);
  await database.progress.put({ since: '', ...cur, ...changes, id, updatedAt: Date.now() });
}
