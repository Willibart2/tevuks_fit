// Body measurements, photos (as Blobs in IndexedDB) and 4-week tests.
import { useLiveQuery } from 'dexie-react-hooks';
import { db, newId, type Measurement, type MeasureKind, type PhotoRecord, type TestRecord, type TevuksDb } from './db';

export async function addMeasurement(m: Omit<Measurement, 'id' | 'updatedAt'>, database: TevuksDb = db) {
  const rec: Measurement = { ...m, id: newId(), updatedAt: Date.now() };
  await database.measurements.put(rec);
  return rec;
}

/** One value per kind and test (re-entering a test step replaces it). */
export async function setTestMeasurement(testId: string, date: string, kind: MeasureKind, value: number, database: TevuksDb = db) {
  const existing = await database.measurements.where('testId').equals(testId).filter((m) => m.kind === kind).first();
  const rec: Measurement = { id: existing?.id ?? newId(), updatedAt: Date.now(), date, kind, value, testId };
  await database.measurements.put(rec);
}

export async function deleteMeasurement(id: string, database: TevuksDb = db) {
  await database.measurements.delete(id);
}

export function useMeasurements(): Measurement[] | undefined {
  return useLiveQuery(async () => (await db.measurements.toArray()).sort((a, b) => a.date.localeCompare(b.date) || a.updatedAt - b.updatedAt), []);
}

export async function addPhoto(p: Omit<PhotoRecord, 'id' | 'updatedAt'>, database: TevuksDb = db) {
  const rec: PhotoRecord = { ...p, id: newId(), updatedAt: Date.now() };
  await database.photos.put(rec);
  return rec;
}

export async function deletePhoto(id: string, database: TevuksDb = db) {
  await database.photos.delete(id);
}

export function useSessionPhotos(sessionId: string) {
  return useLiveQuery(() => db.photos.where('sessionId').equals(sessionId).toArray(), [sessionId]);
}

export function usePosturePhotos() {
  return useLiveQuery(async () => (await db.photos.where('kind').equals('posture').toArray()).sort((a, b) => b.date.localeCompare(a.date)), []);
}

export async function saveTest(t: Omit<TestRecord, 'updatedAt'>, database: TevuksDb = db) {
  const rec: TestRecord = { ...t, updatedAt: Date.now() };
  await database.tests.put(rec);
  return rec;
}

export function useTests(): TestRecord[] | undefined {
  return useLiveQuery(async () => (await db.tests.toArray()).sort((a, b) => a.date.localeCompare(b.date)), []);
}

export function newTestId() {
  return newId();
}
