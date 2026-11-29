import { useState } from 'react';
import { cardioSplits, exerciseName, getExercise, mobilityVideos, text } from '../data';
import type { AppSettings } from '../db/db';
import { saveActive } from '../db/sessions';
import { newId } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { unlockAudio } from '../lib/feedback';
import {
  buildCircuitPlan,
  cardioMinutes,
  circuitSteps,
  splitCardio,
  type CardioIntensity,
  type SessionVariant,
} from '../logic/sessionPlan';
import { totalDurationMs } from '../logic/timer';
import { makeContext, todayISO } from '../player/context';
import { startCardio, startCircuit, startMobility, startStrength, workoutById, type Active } from '../player/engine';
import { href } from '../router';
import { IconBack, IconPlay } from '../components/Icons';
import { WalkLog } from './WalkLog';

const DEFAULT_CIRCUIT_LEVEL = 1;

export function WorkoutStart({ workoutId, settings }: { workoutId: string; settings: AppSettings }) {
  const { t, lang } = useI18n();
  const workout = workoutById(workoutId);
  const [variant, setVariant] = useState<SessionVariant>('normal');
  const [optional, setOptional] = useState(false);
  const [splitId, setSplitId] = useState(workout?.preferredEquipment === 'bike' ? 'back_day' : 'row_only');
  const [machine, setMachine] = useState('rower');
  const [intervalMachine, setIntervalMachine] = useState('bike');

  if (!workout) return null;
  if (workout.type === 'walk') return <WalkLog settings={settings} />;

  const ctx = makeContext(settings, variant, { includeOptional: optional });
  const hasOptional = workout.items.some((i) => i.optional);

  // ---- duration preview per variant
  const minutesFor = (v: SessionVariant): string => {
    const c = makeContext(settings, v, { includeOptional: optional });
    switch (workout.type) {
      case 'strength': {
        const r = v === 'short' ? workout.duration.short : workout.duration.normal;
        if (!r) return '';
        const [lo, hi] = v === 'more' ? [r[0] + 5, r[1] + 5] : r;
        return t('target.minutes', { min: lo, max: hi });
      }
      case 'circuit': {
        const p = buildCircuitPlan(workout, DEFAULT_CIRCUIT_LEVEL, c);
        return t('start.minutesApprox', { n: Math.round(totalDurationMs(circuitSteps(p)) / 60_000) });
      }
      case 'cardio':
        return t('target.minutesFixed', { n: cardioMinutes(workout.intensity as CardioIntensity, c, workout.duration.short?.[0] ?? 15) });
      case 'mobility':
        return t('target.minutesFixed', { n: v === 'short' ? 5 : 10 });
      default:
        return '';
    }
  };

  const hint = (v: SessionVariant): string => {
    if (v === 'normal') return '';
    const k = workout.type === 'strength' ? 'Sets' : workout.type === 'circuit' ? 'Rounds' : 'Minutes';
    return t(`start.${v}${k}`);
  };

  const begin = async (mode?: 'video' | 'builtin', videoUrl?: string) => {
    unlockAudio();
    const s = {
      sessionId: newId(),
      workoutId,
      ctx,
      now: Date.now(),
      date: todayISO(),
      location: settings.location,
    };
    let active: Active;
    switch (workout.type) {
      case 'strength':
        active = startStrength(s);
        break;
      case 'circuit':
        active = startCircuit(s, DEFAULT_CIRCUIT_LEVEL);
        break;
      case 'cardio': {
        const total = cardioMinutes(workout.intensity as CardioIntensity, ctx, workout.duration.short?.[0] ?? 15);
        const split = cardioSplits.find((x) => x.id === splitId)!;
        const segments = splitCardio(split, total, machine);
        active = startCardio(s, segments, workout.intensity === 'intervals' ? intervalMachine : undefined);
        break;
      }
      default:
        active = startMobility(s, mode ?? 'builtin', videoUrl);
    }
    await saveActive(active);
    window.location.hash = '#/play';
  };

  const machines = ['rower', 'bike', 'treadmill_walk', 'elliptical'];

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <h1>{text(workout.name, lang)}</h1>
      <p className="lead">{text(workout.description, lang)}</p>
      {ctx.lightWeek && <p className="note">{t('start.lightWeek')}</p>}

      <h2>{t('start.howMuch')}</h2>
      <div className="variant-list" role="radiogroup" aria-label={t('start.howMuch')}>
        {(['short', 'normal', 'more'] as SessionVariant[]).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={variant === v}
            className={`choice ${variant === v ? 'selected' : ''}`}
            onClick={() => setVariant(v)}
          >
            <span className="choice-main">
              {t(`start.${v}`)} · {minutesFor(v)}
            </span>
            {hint(v) && <span className="choice-sub">{hint(v)}</span>}
          </button>
        ))}
      </div>

      {hasOptional && variant !== 'short' && (
        <label className="switch-row card">
          <span>
            {t('start.optional')}
            <span className="switch-sub">
              {workout.items
                .filter((i) => i.optional)
                .map((i) => exerciseName(getExercise(i.exercise!)!, lang))
                .join(', ')}
            </span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={optional} onChange={(e) => setOptional(e.target.checked)} />
        </label>
      )}

      {workout.type === 'cardio' && workout.intensity !== 'intervals' && (
        <>
          <h2>{t('start.split')}</h2>
          <div className="choice-list">
            {cardioSplits.map((sp) => (
              <button
                key={sp.id}
                type="button"
                className={`choice ${splitId === sp.id ? 'selected' : ''}`}
                onClick={() => setSplitId(sp.id)}
              >
                <span className="choice-main">{text(sp.name, lang)}</span>
                {sp.segments.length > 0 && (
                  <span className="choice-sub">
                    {splitCardio(sp, cardioMinutes(workout.intensity as CardioIntensity, ctx, workout.duration.short?.[0] ?? 15))
                      .map((seg) => `${exerciseName(getExercise(seg.equipment)!, lang)} ${t('target.minutesFixed', { n: seg.minutes })}`)
                      .join(' · ')}
                  </span>
                )}
                {sp.backFriendly && <span className="choice-sub">{t('start.backFriendly')}</span>}
              </button>
            ))}
          </div>
          {splitId === 'hotel_gym' && (
            <div className="chip-row">
              {machines.map((m) => (
                <button key={m} type="button" className={`chip ${machine === m ? 'chip-selected' : ''}`} onClick={() => setMachine(m)}>
                  {exerciseName(getExercise(m)!, lang)}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {workout.type === 'cardio' && workout.intensity === 'intervals' && (
        <>
          <h2>{t('start.machine')}</h2>
          <div className="chip-row">
            {machines.map((m) => (
              <button key={m} type="button" className={`chip ${intervalMachine === m ? 'chip-selected' : ''}`} onClick={() => setIntervalMachine(m)}>
                {exerciseName(getExercise(m)!, lang)}
              </button>
            ))}
          </div>
          {!ctx.phase.cardio.intervals && <p className="note">{t('start.intervalsLater')}</p>}
        </>
      )}

      {workout.type === 'mobility' ? (
        <>
          <h2>{t('start.mobilityVideo')}</h2>
          <div className="choice-list">
            {mobilityVideos.map((v) => (
              <a
                key={v.id}
                className="choice"
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void begin('video', v.url)}
              >
                <span className="choice-main">
                  <IconPlay width={22} height={22} /> {text(v.title, lang)}
                </span>
                <span className="choice-sub">
                  {t('exercises.minutes', { n: v.minutes })} · {t(`mobilityType.${v.type}`)}
                </span>
              </a>
            ))}
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void begin('builtin')}>
            {t('start.mobilityOffline')}
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-primary btn-xl" onClick={() => void begin()}>
          <IconPlay /> {t('start.go')}
        </button>
      )}
    </main>
  );
}
