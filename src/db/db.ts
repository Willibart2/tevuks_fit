// Local database (IndexedDB via Dexie). All app code goes through src/db/*,
// never through Dexie directly, so a sync layer can be added later.
// Every record carries a unique id and an updatedAt timestamp for that reason.
import Dexie, { type EntityTable } from 'dexie';
import type { EquipmentDefaults, Lang, Location } from '../data/types';
import type { SessionVariant, CardioSegment } from '../logic/sessionPlan';

export interface BaseRecord {
  id: string;
  /** Milliseconds since epoch of the last change. */
  updatedAt: number;
}

export type Theme = 'light' | 'dark' | 'system';

export interface AppSettings extends BaseRecord {
  id: 'app';
  lang: Lang;
  onboarded: boolean;
  isMainDevice: boolean;
  /** ISO date (YYYY-MM-DD) of the first day of training week 1. */
  startDate: string;
  storagePersisted: boolean;
  theme: Theme;
  showVideos: boolean;
  showCues: boolean;
  showLastTime: boolean;
  sound: boolean;
  vibration: boolean;
  location: Location;
  /** Remembered choice for walks ("with poles"). */
  nordicWalking: boolean;
  /** Before this hour only quiet sessions are suggested at home. */
  quietBeforeHour: number;
  /** Manual correction: from the week starting on weekStart the training week is `week`. */
  manualWeek?: { weekStart: string; week: number };
  /** Manual corrections per calendar week (Monday ISO date). */
  weekOverrides: Record<string, 'done' | 'repeat' | 'travel'>;
  /** Home equipment (defaults from plan.json). */
  equipment?: EquipmentDefaults;
}

/** One record per calendar day. */
export interface DayLog extends BaseRecord {
  /** id = YYYY-MM-DD */
  location?: Location;
  mobility?: boolean;
  alcoholFree?: boolean;
}

/**
 * Accepted progression decisions. Ids: "ex:<exerciseId>" (weight),
 * "ladder:<ladderId>" (step), "circuit" (level).
 */
export interface ProgressRecord extends BaseRecord {
  weightKg?: number;
  step?: number;
  /** Ladder: use the fallback exercise (e.g. floor press without a rack). */
  fallback?: boolean;
  level?: number;
  /** Date (YYYY-MM-DD) the decision was taken. */
  since: string;
}

/**
 * done    – everything planned was done
 * partial – at least half done: counts as short version
 * started – less than half: kept in the history, not counted for the week
 */
export type SessionStatus = 'done' | 'partial' | 'started';

export interface SessionRecord extends BaseRecord {
  workoutId: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  startedAt: number;
  endedAt: number;
  variant: SessionVariant;
  status: SessionStatus;
  countsForGoal: boolean;
  doneFraction: number;
  location: Location;
  backfilled: boolean;
  /** Recorded on the main training device? */
  mainDevice: boolean;
  effort?: number;
  note?: string;
  cardio?: {
    segments: CardioSegment[];
    plannedMin: number;
    actualMin?: number;
    meters?: number;
    avgHr?: number;
  };
  circuit?: { level: number; rounds: number };
  walk?: { minutes: number; nordic: boolean };
  /** Traffic light chosen before the session. */
  ampel?: 'green' | 'yellow' | 'red';
  ampelReason?: 'sleep' | 'back' | 'energy';
}

export interface SetRecord extends BaseRecord {
  sessionId: string;
  date: string;
  exerciseId: string;
  variantId?: string;
  /** 0-based index of the working set within the exercise (or circuit round). */
  setIndex: number;
  reps?: number;
  seconds?: number;
  meters?: number;
  weightKg?: number;
  clean: boolean;
}

export interface ActiveRecord {
  id: 'current';
  updatedAt: number;
  /** Serialized player state (see src/player/types.ts). */
  data: unknown;
}

export class TevuksDb extends Dexie {
  settings!: EntityTable<AppSettings, 'id'>;
  sessions!: EntityTable<SessionRecord, 'id'>;
  sets!: EntityTable<SetRecord, 'id'>;
  active!: EntityTable<ActiveRecord, 'id'>;
  dayLog!: EntityTable<DayLog, 'id'>;
  progress!: EntityTable<ProgressRecord, 'id'>;

  constructor(name = 'tevuks_fit') {
    super(name);
    this.version(1).stores({
      settings: 'id',
    });
    this.version(2).stores({
      settings: 'id',
      sessions: 'id, date, workoutId, updatedAt',
      sets: 'id, sessionId, exerciseId, date, updatedAt',
      active: 'id',
    });
    this.version(3).stores({
      settings: 'id',
      sessions: 'id, date, workoutId, updatedAt',
      sets: 'id, sessionId, exerciseId, date, updatedAt',
      active: 'id',
      dayLog: 'id, updatedAt',
      progress: 'id, updatedAt',
    });
  }
}

export const db = new TevuksDb();

export function newId(): string {
  return crypto.randomUUID();
}
