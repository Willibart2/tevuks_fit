// Types describing the content data files in src/data/*.json.
// The JSON files are the single source of truth for training content.

export type Lang = 'lt' | 'en' | 'de';
export const LANGS: Lang[] = ['lt', 'en', 'de'];

/** Text in all three app languages. */
export type Text3 = Record<Lang, string>;
/** Exercise names exist in English and German; Lithuanian uses English. */
export type ExerciseName = { en: string; de: string };

export type ExerciseGroup = 'legs' | 'push' | 'pull' | 'core' | 'posture' | 'mobility' | 'cardio';
export const EXERCISE_GROUPS: ExerciseGroup[] = ['legs', 'push', 'pull', 'core', 'posture', 'mobility', 'cardio'];

export type Equipment =
  | 'dumbbell'
  | 'bench'
  | 'mat'
  | 'band'
  | 'barbell'
  | 'chair'
  | 'dip_station'
  | 'rower'
  | 'bike'
  | 'treadmill'
  | 'elliptical';

export type TargetUnit = 'reps' | 'seconds' | 'meters' | 'minutes';

export interface Video {
  url: string;
  /** Optional label, e.g. "on knees" / "on feet". Otherwise the app shows "Video 1/2/3". */
  label?: Text3;
}

export interface Variant {
  id: string;
  name: ExerciseName;
}

export type ProgressionType = 'double' | 'reps' | 'ladder' | 'time' | 'none';

export interface Exercise {
  id: string;
  name: ExerciseName;
  group: ExerciseGroup;
  equipment: Equipment[];
  /** Equipment that is helpful but not required. */
  optionalEquipment?: Equipment[];
  /** Dumbbells held at once: 1 (all plates on one) or 2 (plates split between both). */
  dumbbells?: 1 | 2;
  reps: { min: number; max: number; unit?: TargetUnit };
  perSide?: boolean;
  restSec: number | null;
  tempo?: string;
  cues: Record<Lang, string[]>;
  videos: Video[];
  alternatives: string[];
  variants?: Variant[];
  progression: { type: ProgressionType; weightStepKg?: number; timeStepSec?: number };
  /** Locked exercises are unlocked later by a ladder (e.g. barbell). */
  locked?: boolean;
  note?: Text3;
}

export type Location = 'home' | 'hotel_room' | 'hotel_gym';
export const LOCATIONS: Location[] = ['home', 'hotel_room', 'hotel_gym'];

export type WorkoutType = 'strength' | 'circuit' | 'cardio' | 'mobility' | 'walk';
export type ItemRole = 'main' | 'standard' | 'core' | 'accessory' | 'finisher' | 'station';

export interface WorkoutItem {
  exercise?: string;
  ladder?: string;
  role: ItemRole;
  optional?: boolean;
  variant?: string;
  halfTimePerSide?: boolean;
}

export interface Workout {
  id: string;
  type: WorkoutType;
  name: Text3;
  description: Text3;
  locations: Location[];
  /** Quiet workouts may be suggested early in the morning. */
  quiet: boolean;
  duration: { normal?: [number, number]; short?: [number, number] };
  intensity?: 'easy' | 'long' | 'intervals';
  availableFromWeek?: number;
  availableFromPhase?: number;
  preferredEquipment?: string;
  warmup?: { minutes: number; equipment: string[] };
  items: WorkoutItem[];
}

export interface CardioSegment {
  equipment: string;
  parts: number;
}

export interface CardioSplit {
  id: string;
  name: Text3;
  segments: CardioSegment[];
  repeat?: number;
  /** User picks any of these machines (hotel gym). */
  anyOf?: string[];
  backFriendly?: boolean;
}

export interface WorkoutsFile {
  workouts: Workout[];
  cardioSplits: CardioSplit[];
}

export interface LadderStep {
  exercise: string;
  variant?: string;
  advanceWhen?: { allSetsReps?: number; allSetsSeconds?: number; atMaxWeight?: boolean };
  /** Ask about a rack or a spotter before the first session on this step. */
  safetyCheck?: boolean;
  fallback?: string;
  restartAt?: number;
}

export interface Ladder {
  name: Text3;
  steps: LadderStep[];
}

export interface CircuitLevel {
  level: number;
  workSec: number;
  restSec: number;
  rounds: [number, number];
  roundRestSec: number;
}

export interface Intervals {
  reps: number;
  workMin: number;
  restMin: number;
  warmupMin: number;
  cooldownMin: number;
}

export interface Phase {
  id: number;
  name: Text3;
  weeks: [number, number | null];
  focus: Text3;
  goals: Record<Lang, string[]>;
  strength: { perWeek: [number, number]; weekOverrides?: Record<string, number> };
  sets: { main: number; standard: number; core: number; accessory: number };
  repsOverride?: { compound?: [number, number]; isolation?: [number, number] };
  cardio: {
    easy: [number, number];
    easyPerWeek: number;
    long: [number, number];
    longPerWeek: number;
    intervals: Intervals | null;
    intervalsPerWeek: number;
  };
  circuit: { perWeek: [number, number]; levels: [number, number]; fromWeek?: number };
  walksPerDay: [number, number];
  steps: number | null;
  partnerSwitch?: boolean;
  cycle?: {
    lengthWeeks: number;
    blocks: { weeks: [number, number]; type: 'volume' | 'strength' | 'light' | 'test'; reps?: [number, number] }[];
    volumeBlockWeightFactor: number;
  };
}

export interface TestMeasurement {
  id: string;
  optional?: boolean;
  name: Text3;
  how: Text3;
}

export interface PlateSet {
  kg: number;
  count: number;
}

export interface EquipmentDefaults {
  dumbbell: { handleKg: number; handles: number; plates: PlateSet[] };
  barbell: { barKg: number; plates: PlateSet[] };
}

export interface PlanFile {
  startDate: string;
  equipmentDefaults: EquipmentDefaults;
  quietBeforeHour: number;
  lightWeekEvery: number;
  lightWeek: { setsMinus: number; circuitRoundsMinus: number; cardioFactor: number };
  weekCompletion: { minStrength: number; minOther: number; otherWorkouts: string[] };
  travelWeekMinDays: number;
  travelGoal: { sessions: [number, number]; walkDaily: boolean };
  restart: { afterDays: number; weightFactor: number; circuitLevelsDown: number };
  rules: { maxSessionsPerDay: number; maxStrengthPerDay: number; minDaysBetweenStrength: number };
  circuitLevels: CircuitLevel[];
  circuitLevelUp: { lastCompleted: number; maxEffort: number };
  cardioProgression: { stepMin: number; maxEffort: number; minRowerShare: number };
  ladders: Record<string, Ladder>;
  phases: Phase[];
  tests: TestMeasurement[];
}

export interface MobilityVideo {
  id: string;
  title: Text3;
  url: string;
  minutes: number;
  type: 'short' | 'gentle' | 'back' | 'full';
}

export interface JourneyStop {
  id: string;
  name: string;
  /** Approximate road km from the start of the loop. */
  km: number;
  lat: number;
  lon: number;
  big?: boolean;
  fact: Text3;
}

export interface JourneyFile {
  loopKm: number;
  stops: JourneyStop[];
}

export interface FunFile {
  phrases: Text3[];
}
