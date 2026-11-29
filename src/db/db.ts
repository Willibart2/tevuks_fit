// Local database (IndexedDB via Dexie). All app code goes through src/db/*,
// never through Dexie directly, so a sync layer can be added later.
// Every record carries a unique id and an updatedAt timestamp for that reason.
import Dexie, { type EntityTable } from 'dexie';
import type { Lang } from '../data/types';

export interface BaseRecord {
  id: string;
  /** Milliseconds since epoch of the last change. */
  updatedAt: number;
}

export interface AppSettings extends BaseRecord {
  id: 'app';
  lang: Lang;
  onboarded: boolean;
  isMainDevice: boolean;
  /** ISO date (YYYY-MM-DD) of the first day of training week 1. */
  startDate: string;
  storagePersisted: boolean;
}

export class TevuksDb extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>;

  constructor(name = 'tevuks_fit') {
    super(name);
    this.version(1).stores({
      settings: 'id',
    });
  }
}

export const db = new TevuksDb();

export function newId(): string {
  return crypto.randomUUID();
}
