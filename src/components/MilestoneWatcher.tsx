import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getExercise, journey, plan } from '../data';
import type { AppSettings } from '../db/db';
import { db } from '../db/db';
import { markSeen, useExtras } from '../db/extras';
import { useI18n } from '../i18n/useI18n';
import { achievedMilestones, messageFor, toCelebrate, totalRowMeters, type MessageMap, type Milestone } from '../logic/milestones';
import type { Training } from '../player/training';
import { Celebration } from './Celebration';

/**
 * Shows new milestones on the Today screen, one after another.
 * Never while a workout is running (SPEC: no surprises during a workout).
 */
export function MilestoneWatcher({ settings, training }: { settings: AppSettings; training: Training }) {
  const { lang } = useI18n();
  const extras = useExtras();
  const active = useLiveQuery(() => db.active.count(), []);
  const maxKg = useLiveQuery(async () => {
    let max = 0;
    await db.sets.each((s) => {
      if (s.weightKg && s.weightKg > max && getExercise(s.exerciseId)?.dumbbells === 2) max = s.weightKg;
    });
    return max;
  }, []);
  const [queue, setQueue] = useState<Milestone[] | null>(null);

  const ready = extras !== undefined && active !== undefined && maxKg !== undefined;
  const started = training.todayISO >= settings.startDate;

  useEffect(() => {
    if (!ready || queue !== null || active > 0 || !settings.onboarded) return;
    const all = achievedMilestones(plan, journey, {
      todayISO: training.todayISO,
      sessionCount: training.sessions.filter((s) => s.countsForGoal && s.workoutId !== 'walk').length,
      trainingWeek: training.state.trainingWeek,
      maxTwoDumbbellKg: maxKg,
      rowMeters: totalRowMeters(training.sessions),
      alcoholFreeDays: Object.values(training.days).filter((d) => d.alcoholFree).length,
      weekCompleted: started && training.weekly.completed,
      weekStart: training.state.weekStart,
      birthday: settings.birthday,
      startDate: settings.startDate,
    });
    const seen = new Set((extras?.seen?.data as string[] | undefined) ?? []);
    const r = toCelebrate(all, seen);
    setQueue(r.show);
    void markSeen(r.markSeen);
  }, [ready, queue, active, settings, training, maxKg, extras, started]);

  if (!queue || queue.length === 0) return null;
  const m = queue[0];
  return (
    <Celebration
      key={m.id}
      milestone={m}
      settings={settings}
      sound={extras?.sound?.blob}
      message={messageFor(extras?.messages?.data as MessageMap | undefined, m, lang)}
      last={queue.length === 1}
      onNext={() => setQueue(queue.slice(1))}
    />
  );
}
