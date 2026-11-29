import { useState } from 'react';
import { cardioSplits, exerciseName, getExercise, mobilityVideos, plan, text } from '../data';
import type { AppSettings } from '../db/db';
import { saveActive, saveSession } from '../db/sessions';
import { newId } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { unlockAudio } from '../lib/feedback';
import { currentCircuitLevel } from '../logic/progression';
import {
  buildCircuitPlan,
  cardioMinutes,
  circuitSteps,
  splitCardio,
  type CardioIntensity,
  type SessionVariant,
} from '../logic/sessionPlan';
import { totalDurationMs } from '../logic/timer';
import { makeContext } from '../player/context';
import { startCardio, startCircuit, startMobility, startStrength, workoutById, type Active } from '../player/engine';
import { useTraining, type Training } from '../player/training';
import { href } from '../router';
import { IconBack, IconPlay } from '../components/Icons';
import { WalkLog } from './WalkLog';

type Ampel = 'green' | 'yellow' | 'red';
type AmpelReason = 'sleep' | 'back' | 'energy';

export function WorkoutStart({ workoutId, settings }: { workoutId: string; settings: AppSettings }) {
  const training = useTraining(settings);
  const workout = workoutById(workoutId);
  if (!workout) return null;
  if (workout.type === 'walk') return <WalkLog settings={settings} />;
  if (!training) return null;
  return <Start key={workoutId} workoutId={workoutId} settings={settings} training={training} />;
}

function Start({ workoutId, settings, training }: { workoutId: string; settings: AppSettings; training: Training }) {
  const { t, lang } = useI18n();
  const workout = workoutById(workoutId)!;
  // Mobility needs no traffic light: it is the gentle option anyway.
  const [ampel, setAmpel] = useState<Ampel | null>(workout.type === 'mobility' ? 'green' : null);
  const [reason, setReason] = useState<AmpelReason | null>(null);
  const [variant, setVariant] = useState<SessionVariant>('normal');
  const [optional, setOptional] = useState(false);
  const [splitId, setSplitId] = useState(workout.preferredEquipment === 'bike' ? 'back_day' : 'row_only');
  const [machine, setMachine] = useState('rower');
  const [intervalMachine, setIntervalMachine] = useState('bike');

  const back = (
    <a className="back-link" href={href({ name: 'today' })}>
      <IconBack /> {t('nav.today')}
    </a>
  );

  // ------------------------------------------------ traffic light
  if (ampel === null || (ampel === 'yellow' && reason === null)) {
    return (
      <main className="screen">
        {back}
        <p className="eyebrow">{text(workout.name, lang)}</p>
        <h1>{t('ampel.title')}</h1>
        <p className="lead">{t('ampel.lead')}</p>
        {ampel === null ? (
          <div className="ampel-list">
            {(['green', 'yellow', 'red'] as Ampel[]).map((a) => (
              <button key={a} type="button" className={`ampel ampel-${a}`} onClick={() => setAmpel(a)}>
                <span className="ampel-dot" aria-hidden="true" />
                <span className="ampel-text">
                  <span className="ampel-title">{t(`ampel.${a}`)}</span>
                  <span className="ampel-sub">{t(`ampel.${a}Sub`)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <>
            <h2>{t('ampel.whyYellow')}</h2>
            <div className="choice-list">
              {(['sleep', 'back', 'energy'] as AmpelReason[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  className="choice"
                  onClick={() => {
                    setReason(r);
                    setVariant('short');
                    if (r === 'back' && workout.type === 'cardio') setSplitId('back_day');
                  }}
                >
                  {t(`ampel.reason.${r}`)}
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    );
  }

  if (ampel === 'red') return <RedDay workoutId={workoutId} settings={settings} training={training} onBack={() => setAmpel(null)} />;

  const effVariant: SessionVariant = ampel === 'yellow' ? 'short' : variant;
  const ctx = makeContext(settings, effVariant, { includeOptional: optional }, new Date(), training);
  const hasOptional = workout.items.some((i) => i.optional);
  const level = currentCircuitLevel(plan, training.progress['circuit']?.level, training.circuitHistory, training.state.restart);
  const intensity = workout.intensity as CardioIntensity;
  const lastCardio = training.lastCardio(workoutId);
  const cardioMin = (v: SessionVariant) =>
    cardioMinutes(intensity, makeContext(settings, v, {}, new Date(), training), workout.duration.short?.[0] ?? 15, lastCardio);

  const minutesFor = (v: SessionVariant): string => {
    const c = makeContext(settings, v, { includeOptional: optional }, new Date(), training);
    switch (workout.type) {
      case 'strength': {
        const r = v === 'short' ? workout.duration.short : workout.duration.normal;
        if (!r) return '';
        const [lo, hi] = v === 'more' ? [r[0] + 5, r[1] + 5] : r;
        return t('target.minutes', { min: lo, max: hi });
      }
      case 'circuit':
        return t('start.minutesApprox', { n: Math.round(totalDurationMs(circuitSteps(buildCircuitPlan(workout, level, c))) / 60_000) });
      case 'cardio':
        return t('target.minutesFixed', { n: cardioMin(v) });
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
      date: training.todayISO,
      location: settings.location,
      restart: training.state.restart,
      ampel,
      ampelReason: reason ?? undefined,
    };
    let active: Active;
    switch (workout.type) {
      case 'strength':
        active = startStrength(s);
        break;
      case 'circuit':
        active = startCircuit(s, level);
        break;
      case 'cardio': {
        const split = cardioSplits.find((x) => x.id === splitId)!;
        const segments = splitCardio(split, cardioMin(effVariant), machine);
        active = startCardio(s, segments, intensity === 'intervals' ? intervalMachine : undefined);
        break;
      }
      default:
        active = startMobility(s, mode ?? 'builtin', videoUrl);
    }
    await saveActive(active);
    window.location.hash = '#/play';
  };

  const machines = ['rower', 'bike', 'treadmill_walk', 'elliptical'];
  const variants: SessionVariant[] = ampel === 'yellow' ? ['short'] : ['short', 'normal', 'more'];

  return (
    <main className="screen">
      {back}
      <h1>{text(workout.name, lang)}</h1>
      <p className="lead">{text(workout.description, lang)}</p>
      {ampel === 'yellow' && <p className="note">{t(reason === 'back' && workout.type === 'cardio' ? 'ampel.yellowBackNote' : 'ampel.yellowNote')}</p>}
      {ctx.lightWeek && <p className="note">{t('start.lightWeek')}</p>}
      {training.state.restart && <p className="note">{t('start.restart', { days: training.state.daysSinceTraining ?? 10 })}</p>}
      {workout.type === 'circuit' && <p className="muted">{t('start.circuitLevel', { n: level })}</p>}

      <h2>{t('start.howMuch')}</h2>
      <div className="variant-list" role="radiogroup" aria-label={t('start.howMuch')}>
        {variants.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={effVariant === v}
            className={`choice ${effVariant === v ? 'selected' : ''}`}
            onClick={() => setVariant(v)}
          >
            <span className="choice-main">
              {t(`start.${v}`)} · {minutesFor(v)}
            </span>
            {hint(v) && <span className="choice-sub">{hint(v)}</span>}
          </button>
        ))}
      </div>

      {hasOptional && effVariant !== 'short' && (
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

      {workout.type === 'cardio' && intensity !== 'intervals' && (
        <>
          <h2>{t('start.split')}</h2>
          <div className="choice-list">
            {cardioSplits.map((sp) => (
              <button key={sp.id} type="button" className={`choice ${splitId === sp.id ? 'selected' : ''}`} onClick={() => setSplitId(sp.id)}>
                <span className="choice-main">{text(sp.name, lang)}</span>
                {sp.segments.length > 0 && (
                  <span className="choice-sub">
                    {splitCardio(sp, cardioMin(effVariant))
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
          <p className="muted small">{t('start.rowerShare')}</p>
        </>
      )}

      {workout.type === 'cardio' && intensity === 'intervals' && (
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
              <a key={v.id} className="choice" href={v.url} target="_blank" rel="noopener noreferrer" onClick={() => void begin('video', v.url)}>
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

/** Red: only a walk and mobility today – and it counts as done (SPEC). */
function RedDay({ workoutId, settings, training, onBack }: { workoutId: string; settings: AppSettings; training: Training; onBack: () => void }) {
  const { t } = useI18n();
  const alreadyToday = training.sessions.some((s) => s.date === training.todayISO && s.ampel === 'red');
  const record = async () => {
    const now = Date.now();
    await saveSession({
      workoutId,
      date: training.todayISO,
      startedAt: now,
      endedAt: now,
      variant: 'short',
      status: 'partial',
      countsForGoal: true,
      doneFraction: 0,
      location: settings.location,
      backfilled: false,
      mainDevice: settings.isMainDevice,
      ampel: 'red',
    });
    window.location.hash = href({ name: 'today' });
  };
  return (
    <main className="screen">
      <button type="button" className="back-link link-btn" onClick={onBack}>
        <IconBack /> {t('common.back')}
      </button>
      <h1>{t('ampel.redTitle')}</h1>
      <p className="lead">{t('ampel.redText')}</p>
      <a className="btn btn-primary btn-xl" href={href({ name: 'start', id: 'mobility' })}>
        {t('ampel.redMobility')}
      </a>
      <a className="btn btn-secondary" href={href({ name: 'start', id: 'walk' })}>
        {t('ampel.redWalk')}
      </a>
      <button type="button" className="btn btn-secondary" disabled={alreadyToday} onClick={() => void record()}>
        {t('ampel.redRecord')}
      </button>
      {alreadyToday && <p className="muted small">{t('ampel.redAlready')}</p>}
      <p className="muted small">{t('ampel.redWarning')}</p>
    </main>
  );
}
