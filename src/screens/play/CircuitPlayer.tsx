import { useRef } from 'react';
import { exerciseCues, exerciseName, getExercise, variantName } from '../../data';
import type { AppSettings } from '../../db/db';
import { saveActive, saveSet } from '../../db/sessions';
import { useI18n } from '../../i18n/useI18n';
import { signalTick } from '../../lib/feedback';
import { useTimer } from '../../lib/hooks';
import { pause, resume, skipStep } from '../../logic/timer';
import type { CircuitActive } from '../../player/engine';
import { BigTimer } from '../../components/BigTimer';
import { PlayerTop } from './PlayerTop';

interface Props {
  active: CircuitActive;
  settings: AppSettings;
  now: number;
  onFinish: (a: CircuitActive) => void;
  onEnd: () => void;
}

/** Automatic flow: work → rest → next exercise … → round rest, with 3-2-1 tones. */
export function CircuitPlayer({ active, settings, now, onFinish, onEnd }: Props) {
  const { t, lang } = useI18n();
  const prefs = { sound: settings.sound, vibration: settings.vibration };
  const halfCue = useRef<string>('');
  const snap = useTimer(active.timer, now, prefs, (s) => {
    if (s.finished) onFinish(active);
  });
  if (!snap || snap.finished || !snap.step) return null;

  const p = active.plan;
  const data = snap.step.data as { round: number; station: number; exerciseId?: string };
  const kind = snap.step.kind;
  const station = p.stations[data.station];
  const ex = getExercise(station.exerciseId)!;
  const name = exerciseName(ex, lang);
  const vName = station.variantId ? variantName(ex, station.variantId, lang) : undefined;
  const paused = active.timer.pausedAt !== null;

  // Side plank in the circuit: switch sides at half time (one short tone).
  if (kind === 'work' && station.halfTimePerSide) {
    const id = `${snap.index}`;
    if (snap.remainingMs <= snap.step.durationMs / 2 && halfCue.current !== id) {
      halfCue.current = id;
      signalTick(prefs);
    }
  }

  // Round 1: after each exercise, enter reps during the short rest (optional).
  const prevStationIdx = kind === 'rest' ? data.station - 1 : kind === 'roundRest' ? p.stations.length - 1 : -1;
  const askReps = data.round === 1 && kind === 'rest' && prevStationIdx >= 0;
  const prevEx = prevStationIdx >= 0 ? getExercise(p.stations[prevStationIdx].exerciseId) : undefined;
  const prevUnit = prevEx?.reps.unit ?? 'reps';

  const saveReps = async (n: number) => {
    const st = p.stations[prevStationIdx];
    await saveSet({
      id: `${active.sessionId}-circuit-${prevStationIdx}`,
      sessionId: active.sessionId,
      date: active.date,
      exerciseId: st.exerciseId,
      variantId: st.variantId,
      setIndex: 0,
      reps: prevUnit === 'reps' ? n : undefined,
      seconds: prevUnit === 'seconds' ? n : undefined,
      clean: true,
    });
    await saveActive<CircuitActive>({ ...active, round1Reps: { ...active.round1Reps, [prevStationIdx]: n } });
  };

  const label =
    kind === 'work'
      ? t('circuit.go')
      : kind === 'roundRest'
        ? t('circuit.roundRest')
        : kind === 'prepare'
          ? t('circuit.prepare')
          : t('circuit.rest');

  const progress = p.stations.map((_, i) => (i < data.station ? 'done' : i === data.station ? 'current' : 'todo')) as (
    | 'done'
    | 'current'
    | 'todo'
  )[];

  return (
    <div className={`player ${kind === 'work' ? 'player-work' : 'player-rest'}`}>
      <PlayerTop
        title={t('circuit.round', { i: data.round, n: p.rounds })}
        progress={progress}
        paused={paused}
        onPause={() => void saveActive({ ...active, timer: paused ? resume(active.timer, Date.now()) : pause(active.timer, Date.now()) })}
        onEnd={onEnd}
      />
      <div className="player-center">
        <p className="phase-label">{kind === 'work' ? name : t('circuit.next', { name })}</p>
        {vName && <p className="exercise-variant center">{vName}</p>}
        <BigTimer remainingMs={snap.remainingMs} totalMs={snap.step.durationMs} label={label} />
        {kind === 'work' && station.halfTimePerSide && <p className="next-up">{t('circuit.halfSwitch')}</p>}
        {kind !== 'work' && settings.showCues && <p className="exercise-cue center">{exerciseCues(ex, lang)[0]}</p>}
      </div>
      <div className="player-bottom">
        {askReps && prevEx && (
          <div className="reps-ask">
            <p>{t('circuit.repsPrompt', { name: exerciseName(prevEx, lang) })}</p>
            <div className="quick-row">
              {quickRepsFor(prevEx.reps.min, prevEx.reps.max, prevUnit).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${active.round1Reps[prevStationIdx] === n ? 'chip-selected' : ''}`}
                  onClick={() => void saveReps(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}
        {paused && <p className="paused-note">{t('player.paused')}</p>}
        <button type="button" className="btn btn-secondary" onClick={() => void saveActive({ ...active, timer: skipStep(active.timer, Date.now()) })}>
          {t('circuit.skipStep')}
        </button>
      </div>
    </div>
  );
}

function quickRepsFor(min: number, max: number, unit: string): number[] {
  const step = unit === 'seconds' ? 5 : Math.max(1, Math.round((max - min) / 4));
  const out: number[] = [];
  for (let v = Math.max(1, min - step); v <= max + step && out.length < 6; v += step) out.push(v);
  return out;
}
