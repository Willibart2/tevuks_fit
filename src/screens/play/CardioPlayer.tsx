import { exerciseCues, exerciseName, getExercise } from '../../data';
import type { AppSettings } from '../../db/db';
import { saveActive } from '../../db/sessions';
import { useI18n } from '../../i18n/useI18n';
import { useTimer } from '../../lib/hooks';
import { formatClock, pause, resume, skipStep } from '../../logic/timer';
import type { CardioActive } from '../../player/engine';
import { BigTimer } from '../../components/BigTimer';
import { PlayerTop } from './PlayerTop';

interface Props {
  active: CardioActive;
  settings: AppSettings;
  now: number;
  onFinish: (a: CardioActive) => void;
  onEnd: () => void;
}

/** Total duration with sections (e.g. 20 min rowing, then 10 min bike) or intervals. */
export function CardioPlayer({ active, settings, now, onFinish, onEnd }: Props) {
  const { t, lang } = useI18n();
  const prefs = { sound: settings.sound, vibration: settings.vibration };
  const snap = useTimer(active.timer, now, prefs, (s) => {
    if (s.finished) onFinish(active);
  });
  if (!snap || snap.finished || !snap.step) return null;

  const steps = active.timer.steps;
  const data = (snap.step.data ?? {}) as { equipment?: string; rep?: number; reps?: number };
  const machine = getExercise(data.equipment ?? 'rower')!;
  const paused = active.timer.pausedAt !== null;
  const next = steps[snap.index + 1];
  const nextMachine = next ? getExercise(String(next.data?.equipment ?? ''))! : undefined;

  const label = active.intervals
    ? snap.step.kind === 'work'
      ? t('cardio.work')
      : snap.step.kind === 'recover'
        ? t('cardio.recover')
        : snap.step.kind === 'warmup'
          ? t('cardio.warmup')
          : t('cardio.cooldown')
    : exerciseName(machine, lang);

  const title = active.intervals
    ? data.rep
      ? t('cardio.intervalOf', { i: data.rep, n: data.reps ?? 0 })
      : exerciseName(machine, lang)
    : steps.length > 1
      ? t('cardio.partOf', { i: snap.index + 1, n: steps.length })
      : exerciseName(machine, lang);

  return (
    <div className={`player ${active.intervals && snap.step.kind === 'work' ? 'player-work' : ''}`}>
      <PlayerTop
        title={title}
        progress={steps.length > 1 ? steps.map((_, i) => (i < snap.index ? 'done' : i === snap.index ? 'current' : 'todo')) : undefined}
        paused={paused}
        onPause={() => void saveActive({ ...active, timer: paused ? resume(active.timer, Date.now()) : pause(active.timer, Date.now()) })}
        onEnd={onEnd}
      />
      <div className="player-center">
        <p className="phase-label">{exerciseName(machine, lang)}</p>
        <BigTimer remainingMs={snap.remainingMs} totalMs={snap.step.durationMs} label={label} />
        <p className="next-up">{t('cardio.totalLeft', { time: formatClock(snap.totalRemainingMs) })}</p>
        {next && nextMachine && (
          <p className="next-up">
            {t('cardio.then', { machine: exerciseName(nextMachine, lang), min: Math.round(next.durationMs / 60_000) })}
          </p>
        )}
        {settings.showCues && <p className="exercise-cue center">{exerciseCues(machine, lang)[0]}</p>}
      </div>
      <div className="player-bottom">
        {paused && <p className="paused-note">{t('player.paused')}</p>}
        {steps.length > 1 && (
          <button type="button" className="btn btn-secondary" onClick={() => void saveActive({ ...active, timer: skipStep(active.timer, Date.now()) })}>
            {t('cardio.nextPart')}
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => onFinish(active)}>
          {t('cardio.finishNow')}
        </button>
      </div>
    </div>
  );
}
