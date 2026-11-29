import { exerciseCues, exerciseName, getExercise } from '../../data';
import type { AppSettings } from '../../db/db';
import { saveActive } from '../../db/sessions';
import { useI18n } from '../../i18n/useI18n';
import { useTimer } from '../../lib/hooks';
import { pause, resume, skipStep } from '../../logic/timer';
import type { MobilityActive } from '../../player/engine';
import { BigTimer } from '../../components/BigTimer';
import { VideoButtons } from '../../components/VideoButtons';
import { PlayerTop } from './PlayerTop';

interface Props {
  active: MobilityActive;
  settings: AppSettings;
  now: number;
  onFinish: (a: MobilityActive) => void;
  onEnd: () => void;
}

export function MobilityPlayer({ active, settings, now, onFinish, onEnd }: Props) {
  const { t, lang } = useI18n();
  const prefs = { sound: settings.sound, vibration: settings.vibration };
  const snap = useTimer(active.timer, now, prefs, (s) => {
    if (s.finished) onFinish(active);
  });

  if (active.mode === 'video' || !active.timer) {
    return (
      <div className="player">
        <PlayerTop title={t('mobility.title')} paused={false} onEnd={onEnd} />
        <div className="player-center">
          <p className="lead center">{t('mobility.videoOpened')}</p>
          {active.videoUrl && (
            <a className="btn btn-secondary" href={active.videoUrl} target="_blank" rel="noopener noreferrer">
              {t('mobility.openAgain')}
            </a>
          )}
        </div>
        <div className="player-bottom">
          <button type="button" className="btn btn-primary btn-xl" onClick={() => onFinish(active)}>
            {t('mobility.done')}
          </button>
        </div>
      </div>
    );
  }

  if (!snap || snap.finished || !snap.step) return null;
  const isWork = snap.step.kind === 'work';
  const nextWork = active.timer.steps.slice(snap.index).find((s) => s.kind === 'work');
  const exId = String((isWork ? snap.step.data?.exerciseId : nextWork?.data?.exerciseId) ?? active.exerciseIds[0]);
  const ex = getExercise(exId)!;
  const paused = active.timer.pausedAt !== null;
  const workSteps = active.timer.steps.filter((s) => s.kind === 'work');
  const doneWork = active.timer.steps.slice(0, snap.index).filter((s) => s.kind === 'work').length;

  return (
    <div className={`player ${isWork ? 'player-work' : 'player-rest'}`}>
      <PlayerTop
        title={t('mobility.stepOf', { i: Math.min(doneWork + 1, workSteps.length), n: workSteps.length })}
        progress={workSteps.map((_, i) => (i < doneWork ? 'done' : i === doneWork ? 'current' : 'todo'))}
        paused={paused}
        onPause={() => void saveActive({ ...active, timer: paused ? resume(active.timer!, Date.now()) : pause(active.timer!, Date.now()) })}
        onEnd={onEnd}
      />
      <div className="player-center">
        <p className="phase-label">{isWork ? exerciseName(ex, lang) : t('circuit.next', { name: exerciseName(ex, lang) })}</p>
        <BigTimer remainingMs={snap.remainingMs} totalMs={snap.step.durationMs} label={isWork ? t('mobility.slowly') : t('circuit.rest')} />
        {settings.showCues && (
          <ul className="cues center-list">
            {exerciseCues(ex, lang).map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        )}
        {settings.showVideos && !isWork && <VideoButtons videos={ex.videos.slice(0, 1)} compact />}
      </div>
      <div className="player-bottom">
        {paused && <p className="paused-note">{t('player.paused')}</p>}
        <button type="button" className="btn btn-secondary" onClick={() => void saveActive({ ...active, timer: skipStep(active.timer!, Date.now()) })}>
          {t('circuit.skipStep')}
        </button>
      </div>
    </div>
  );
}
