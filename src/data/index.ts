// Typed access to the content data files. All training content lives in the JSON files.
import exercisesJson from './exercises.json';
import workoutsJson from './workouts.json';
import planJson from './plan.json';
import mobilityVideosJson from './mobility_videos.json';
import journeyJson from './journey.json';
import funJson from './fun.json';
import type { Exercise, FunFile, JourneyFile, Lang, MobilityVideo, PlanFile, Text3, WorkoutsFile } from './types';

export const exercises = exercisesJson as unknown as Exercise[];
export const workoutsFile = workoutsJson as unknown as WorkoutsFile;
export const workouts = workoutsFile.workouts;
export const cardioSplits = workoutsFile.cardioSplits;
export const plan = planJson as unknown as PlanFile;
export const mobilityVideos = mobilityVideosJson as unknown as MobilityVideo[];
export const journey = journeyJson as unknown as JourneyFile;
export const fun = funJson as unknown as FunFile;

const byId = new Map(exercises.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise | undefined {
  return byId.get(id);
}

/** Lithuanian uses the English exercise names (see SPEC). */
export function exerciseName(ex: Pick<Exercise, 'name'>, lang: Lang): string {
  return lang === 'de' ? ex.name.de : ex.name.en;
}

export function variantName(ex: Exercise, variantId: string, lang: Lang): string | undefined {
  const v = ex.variants?.find((x) => x.id === variantId);
  return v ? exerciseName(v, lang) : undefined;
}

export function exerciseCues(ex: Exercise, lang: Lang): string[] {
  const cues = ex.cues[lang];
  return cues && cues.length > 0 ? cues : ex.cues.en;
}

/** Text in the requested language, falling back to English. */
export function text(t: Text3 | undefined, lang: Lang): string {
  if (!t) return '';
  return t[lang] || t.en;
}

/** Only real YouTube links count; placeholders hide the video button. */
export function isRealVideoUrl(url: string): boolean {
  return /^https:\/\/(www\.)?(youtu\.be|youtube\.com|m\.youtube\.com)\//.test(url);
}
