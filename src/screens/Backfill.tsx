import { useMemo, useState } from 'react';
import { exerciseName, getExercise, text, workouts } from '../data';
import type { AppSettings } from '../db/db';
import { newId } from '../db/db';
import { saveSession, saveSet } from '../db/sessions';
import { useI18n } from '../i18n/useI18n';
import { parseISODate, toISODate } from '../logic/dates';
import { buildStrengthPlan, type SessionVariant } from '../logic/sessionPlan';
import { makeContext } from '../player/context';
import { usesWeight } from '../player/context';
import { href } from '../router';
import { IconBack } from '../components/Icons';

/** Log a session done without the app (counts like a normal one). */
export function Backfill({ settings }: { settings: AppSettings }) {
  const { t, lang } = useI18n();
  const today = toISODate(new Date());
  const choices = workouts.filter((w) => w.type !== 'walk');
  const [workoutId, setWorkoutId] = useState(choices[0].id);
  const [date, setDate] = useState(today);
  const [variant, setVariant] = useState<SessionVariant>('normal');
  const [minutes, setMinutes] = useState('');
  const [meters, setMeters] = useState('');
  const [hr, setHr] = useState('');
  const [note, setNote] = useState('');
  const [time, setTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  /** Per exercise: one value per set, and the weight. */
  const [values, setValues] = useState<Record<string, { sets: string[]; kg: string }>>({});
  const setValue = (exId: string, i: number, v: string) => {
    const cur = values[exId] ?? { sets: [], kg: '' };
    const sets = [...cur.sets];
    sets[i] = v.replace(/[^0-9]/g, '').slice(0, 3);
    setValues({ ...values, [exId]: { ...cur, sets } });
  };
  const workout = workouts.find((w) => w.id === workoutId)!;

  const plan = useMemo(() => {
    if (workout.type !== 'strength') return null;
    return buildStrengthPlan(workout, makeContext(settings, variant, {}, parseISODate(date)), getExercise);
  }, [workout, settings, variant, date]);

  const save = async () => {
    const id = newId();
    const [hh, mm] = time.split(':').map(Number);
    const start = parseISODate(date).getTime() + ((hh || 18) * 60 + (mm || 0)) * 60_000;
    const min = Number(minutes) || undefined;
    await saveSession({
      id,
      workoutId,
      date,
      startedAt: start,
      endedAt: start + (min ?? 30) * 60_000,
      variant,
      status: variant === 'short' ? 'partial' : 'done',
      countsForGoal: true,
      doneFraction: 1,
      location: settings.location,
      backfilled: true,
      mainDevice: settings.isMainDevice,
      note: note.trim() || undefined,
      cardio:
        workout.type === 'cardio'
          ? { segments: [{ equipment: 'rower', minutes: min ?? 0 }], plannedMin: min ?? 0, actualMin: min, meters: Number(meters) || undefined, avgHr: Number(hr) || undefined }
          : undefined,
    });
    if (plan) {
      for (const b of plan.blocks) {
        const v = values[b.exerciseId];
        const reps = (v?.sets ?? []).map(Number).filter((n) => n > 0);
        if (!reps || reps.length === 0) continue;
        const kg = Number(v.kg.replace(',', '.')) || undefined;
        const unit = getExercise(b.exerciseId)?.reps.unit ?? 'reps';
        for (let i = 0; i < reps.length; i++) {
          await saveSet({
            sessionId: id,
            date,
            exerciseId: b.exerciseId,
            variantId: b.variantId,
            setIndex: i,
            reps: unit === 'reps' ? reps[i] : undefined,
            seconds: unit === 'seconds' ? reps[i] : undefined,
            meters: unit === 'meters' ? reps[i] : undefined,
            weightKg: kg,
            clean: true,
          });
        }
      }
    }
    window.location.hash = href({ name: 'history' });
  };

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'history' })}>
        <IconBack /> {t('nav.history')}
      </a>
      <h1>{t('backfill.title')}</h1>
      <label className="field">
        <span>{t('backfill.workout')}</span>
        <select value={workoutId} onChange={(e) => setWorkoutId(e.target.value)}>
          {choices.map((w) => (
            <option key={w.id} value={w.id}>
              {text(w.name, lang)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('backfill.date')}</span>
        <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('backfill.time')}</span>
        <input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} />
      </label>
      <div className="segmented-2" role="radiogroup" aria-label={t('backfill.version')}>
        {(['short', 'normal'] as SessionVariant[]).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={variant === v} className={variant === v ? 'on' : ''} onClick={() => setVariant(v)}>
            {t(`start.${v}`)}
          </button>
        ))}
      </div>

      {workout.type === 'cardio' && (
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
      )}

      {plan && (
        <section className="card">
          <h2>{t('backfill.values')}</h2>
          <p className="muted small">{t('backfill.valuesHint')}</p>
          {plan.blocks.map((b) => {
            const ex = getExercise(b.exerciseId)!;
            return (
              <div key={b.exerciseId} className="backfill-row">
                <span className="result-name">{exerciseName(ex, lang)}</span>
                <div className="set-inputs">
                  {Array.from({ length: b.sets }, (_, i) => (
                    <label key={i} className="field">
                      <span>{t('backfill.setN', { n: i + 1 })}</span>
                      <input
                        inputMode="numeric"
                        aria-label={`${exerciseName(ex, lang)} – ${t('backfill.setN', { n: i + 1 })} (${t(`player.unit.${ex.reps.unit ?? 'reps'}`)})`}
                        value={values[b.exerciseId]?.sets[i] ?? ''}
                        onChange={(e) => setValue(b.exerciseId, i, e.target.value)}
                      />
                    </label>
                  ))}
                  {usesWeight(ex) && (
                    <label className="field">
                      <span>kg</span>
                      <input
                        inputMode="decimal"
                        value={values[b.exerciseId]?.kg ?? ''}
                        onChange={(e) =>
                          setValues({ ...values, [b.exerciseId]: { sets: values[b.exerciseId]?.sets ?? [], kg: e.target.value } })
                        }
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <label className="field">
        <span>{t('summary.note')}</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button type="button" className="btn btn-primary btn-xl" onClick={() => void save()}>
        {t('backfill.save')}
      </button>
    </main>
  );
}
