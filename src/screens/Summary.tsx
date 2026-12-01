import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { exerciseName, getExercise, text } from '../data';
import type { AppSettings, SetRecord } from '../db/db';
import { ProgressSuggestions } from './ProgressSuggestions';
import { PhotoAttach } from '../components/PhotoAttach';
import { useSessionPhotos } from '../db/measurements';
import { lastSetsForExercise, updateSession, useSession } from '../db/sessions';
import { useI18n } from '../i18n/useI18n';
import { improvements, pacePer500 } from '../logic/compare';
import { Confetti } from '../components/Celebration';
import { BestFanfare } from '../components/BestFanfare';
import { formatClock } from '../logic/timer';
import { workoutById } from '../player/engine';
import { href } from '../router';

export function Summary({ id, settings }: { id: string; settings: AppSettings }) {
  const { t, lang, num } = useI18n();
  const data = useSession(id);
  const photos = useSessionPhotos(id);
  const session = data?.session;
  const sets = data?.sets ?? [];

  const previous = useLiveQuery(async () => {
    const ids = [...new Set(sets.map((s) => s.exerciseId))];
    const out: Record<string, SetRecord[]> = {};
    for (const exId of ids) out[exId] = await lastSetsForExercise(exId, id);
    return out;
  }, [id, sets.length]);

  const [effort, setEffort] = useState<number | undefined>();
  const [note, setNote] = useState('');
  const [meters, setMeters] = useState('');
  const [minutes, setMinutes] = useState('');
  const [hr, setHr] = useState('');

  useEffect(() => {
    if (!session) return;
    setEffort(session.effort);
    setNote(session.note ?? '');
    setMinutes(session.cardio?.actualMin ? String(session.cardio.actualMin) : '');
    setMeters(session.cardio?.meters ? String(session.cardio.meters) : '');
    setHr(session.cardio?.avgHr ? String(session.cardio.avgHr) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  if (!data) return null;
  if (!session) {
    return (
      <main className="screen">
        <a className="btn btn-primary" href={href({ name: 'today' })}>
          {t('nav.today')}
        </a>
      </main>
    );
  }

  const workout = workoutById(session.workoutId);
  const title =
    session.status === 'done' ? t('summary.done') : session.status === 'partial' ? t('summary.partial') : t('summary.started');
  const byExercise = new Map<string, SetRecord[]>();
  for (const s of sets) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s]);
  const better = previous ? improvements(sets, previous) : [];
  const pace = pacePer500(Number(meters), Number(minutes));
  const isCardio = !!session.cardio;
  const usesRower = session.cardio?.segments.some((s) => s.equipment === 'rower');

  const save = async () => {
    await updateSession(session.id, {
      effort,
      note: note.trim() || undefined,
      cardio: session.cardio
        ? {
            ...session.cardio,
            actualMin: Number(minutes) || session.cardio.actualMin,
            meters: Number(meters) || undefined,
            avgHr: Number(hr) || undefined,
          }
        : undefined,
    });
    window.location.hash = href({ name: 'today' });
  };

  return (
    <main className="screen">
      <div className={`summary-hero status-${session.status}`}>
        <p className="eyebrow">{workout ? text(workout.name, lang) : ''}</p>
        <h1>{title}</h1>
        <p className="muted">
          {t('summary.duration', { min: Math.max(1, Math.round((session.endedAt - session.startedAt) / 60_000)) })}
          {sets.length > 0 && ` · ${t('summary.sets', { n: sets.length })}`}
        </p>
      </div>

      {better.length > 0 && <Confetti />}
      {better.length > 0 && <BestFanfare settings={settings} sessionId={session.id} />}
      {better.length > 0 && (
        <section className="card card-accent">
          <h2>{t('summary.betterTitle')}</h2>
          <ul className="plain-list">
            {better.map((b) => (
              <li key={b.exerciseId}>
                {t(`summary.betterItem.${b.kind}`, { name: exerciseName(getExercise(b.exerciseId)!, lang), n: num(b.diff) })}
              </li>
            ))}
          </ul>
        </section>
      )}

      <ProgressSuggestions session={session} sets={sets} effort={effort} settings={settings} />

      {byExercise.size > 0 && (
        <section className="card">
          <ul className="result-list">
            {[...byExercise.entries()].map(([exId, list]) => (
              <li key={exId}>
                <span className="result-name">{exerciseName(getExercise(exId)!, lang)}</span>
                <span className="result-values">
                  {list
                    .map((s) => `${s.reps ?? s.seconds ?? s.meters ?? '–'}${s.clean ? '' : '*'}${s.weightKg !== undefined ? ` × ${num(s.weightKg)} kg` : ''}`)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          {sets.some((s) => !s.clean) && <p className="muted small">{t('summary.notCleanNote')}</p>}
        </section>
      )}

      {isCardio && (
        <section className="card">
          <h2>{t('summary.cardioValues')}</h2>
          <p className="muted small">{t('summary.photoHint')}</p>
          <PhotoAttach photos={photos} kind="display" date={session.date} sessionId={session.id} />
          <div className="field-grid">
            <label className="field">
              <span>{t('summary.minutes')}</span>
              <input type="number" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </label>
            <label className="field">
              <span>{t('summary.meters')}</span>
              <input type="number" inputMode="numeric" value={meters} onChange={(e) => setMeters(e.target.value)} />
            </label>
            <label className="field">
              <span>{t('summary.avgHr')}</span>
              <input type="number" inputMode="numeric" value={hr} onChange={(e) => setHr(e.target.value)} />
            </label>
          </div>
          {pace && usesRower && <p>{t('summary.pace', { pace: formatClock(pace * 1000) })}</p>}
        </section>
      )}

      <section className="card">
        <h2>{t('summary.effort')}</h2>
        <p className="muted small">{t('summary.effortScale')}</p>
        <div className="effort-row" role="radiogroup" aria-label={t('summary.effort')}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={effort === n}
              className={`chip ${effort === n ? 'chip-selected' : ''}`}
              onClick={() => setEffort(effort === n ? undefined : n)}
            >
              {n}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{t('summary.note')}</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </section>

      <button type="button" className="btn btn-primary btn-xl" onClick={() => void save()}>
        {t('summary.save')}
      </button>
    </main>
  );
}
