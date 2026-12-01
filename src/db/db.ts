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
  /** Ask "Was yesterday alcohol-free?" on the first opening of the day. */
  askAlcohol: boolean;
  /** Optional daily steps entry. */
  stepsEnabled: boolean;
  /** Last backup export (ms). */
  lastBackupAt?: number;
  /** "Later" on the backup reminder (ms). */
  backupSnoozedAt?: number;
  /** Birthday as MM-DD (for a small surprise). */
  birthday?: string;
  /** Link to a victory song (YouTube/Spotify), opened at big milestones. */
  victoryLink?: string;
}

export type MeasureKind =
  | 'weight'
  | 'waist'
  | 'restingHr'
  | 'stiffness'
  | 'vo2max'
  | 'sleep'
  | 'steps'
  | 'pushupMax'
  | 'row2000Sec'
  | 'row2000Hr';

export interface Measurement extends BaseRecord {
  date: string;
  kind: MeasureKind;
  value: number;
  /** Set when the value was taken during a 4-week test. */
  testId?: string;
}

export interface PhotoRecord extends BaseRecord {
  date: string;
  kind: 'display' | 'posture';
  sessionId?: string;
  testId?: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface TestRecord extends BaseRecord {
  date: string;
  trainingWeek: number;
  phaseId: number;
  completedAt?: number;
  /** Next step to show when the test is opened again. */
  step?: number;
  /** Decision at the end of a phase. */
  phaseDecision?: 'next' | 'repeat';
}

/** One record per calendar day. */
export interface DayLog extends BaseRecord {
  /** id = YYYY-MM-DD */
  location?: Location;
  mobility?: boolean;
  alcoholFree?: boolean;
  /** The alcohol question was answered or postponed on this day. */
  alcoholAsked?: boolean;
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

/** Small key-value records: own sound, milestone messages, seen milestones. */
export interface ExtraRecord extends BaseRecord {
  id: 'sound' | 'messages' | 'seen';
  blob?: Blob;
  data?: unknown;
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
  measurements!: EntityTable<Measurement, 'id'>;
  photos!: EntityTable<PhotoRecord, 'id'>;
  tests!: EntityTable<TestRecord, 'id'>;
  extras!: EntityTable<ExtraRecord, 'id'>;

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
    this.version(4).stores({
      settings: 'id',
      sessions: 'id, date, workoutId, updatedAt',
      sets: 'id, sessionId, exerciseId, date, updatedAt',
      active: 'id',
      dayLog: 'id, updatedAt',
      progress: 'id, updatedAt',
      measurements: 'id, date, kind, testId, updatedAt',
      photos: 'id, date, kind, sessionId, testId, updatedAt',
      tests: 'id, date, updatedAt',
    });
    this.version(5).stores({
      settings: 'id',
      sessions: 'id, date, workoutId, updatedAt',
      sets: 'id, sessionId, exerciseId, date, updatedAt',
      active: 'id',
      dayLog: 'id, updatedAt',
      progress: 'id, updatedAt',
      measurements: 'id, date, kind, testId, updatedAt',
      photos: 'id, date, kind, sessionId, testId, updatedAt',
      tests: 'id, date, updatedAt',
      extras: 'id, updatedAt',
    });
  }
}

export const db = new TevuksDb();

export function newId(): string {
  return crypto.randomUUID();
}
