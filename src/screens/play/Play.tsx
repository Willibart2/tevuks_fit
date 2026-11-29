import { useState } from 'react';
import type { AppSettings, SessionStatus } from '../../db/db';
import { clearActive, deleteSession, saveSession, useActive } from '../../db/sessions';
import { useI18n } from '../../i18n/useI18n';
import { signalDone } from '../../lib/feedback';
import { useNow, useWakeLock } from '../../lib/hooks';
import { countsForGoal } from '../../logic/sessionPlan';
import { snapshot, totalDurationMs } from '../../logic/timer';
import { doneFraction, type Active } from '../../player/engine';
import { href } from '../../router';
import { Sheet } from '../../components/Sheet';
import { CardioPlayer } from './CardioPlayer';
import { CircuitPlayer } from './CircuitPlayer';
import { MobilityPlayer } from './MobilityPlayer';
import { StrengthPlayer } from './StrengthPlayer';

/** Saves the session record for a finished or ended workout and opens the summary. */
export async function finishWorkout(a: Active, settings: AppSettings) {
  const now = Date.now();
  const fraction = doneFraction(a, now);
  const counts = countsForGoal(fraction);
  const status: SessionStatus = fraction >= 0.999 ? 'done' : counts ? 'partial' : 'started';
  const variant = status === 'partial' && a.variant !== 'short' ? 'short' : a.variant;
  let cardio;
  if (a.kind === 'cardio') {
    const planned = totalDurationMs(a.timer.steps);
    const left = snapshot(a.timer, now).totalRemainingMs;
    cardio = {
      segments: a.segments,
      plannedMin: Math.round(planned / 60_000),
      actualMin: Math.max(1, Math.round((planned - left) / 60_000)),
    };
  }
  await saveSession({
    id: a.sessionId,
    workoutId: a.workoutId,
    date: a.date,
    startedAt: a.startedAt,
    endedAt: now,
    variant,
    status,
    countsForGoal: counts,
    doneFraction: Math.round(fraction * 100) / 100,
    location: a.location,
    backfilled: false,
    mainDevice: settings.isMainDevice,
    cardio,
    circuit: a.kind === 'circuit' ? { level: a.plan.level, rounds: a.plan.rounds } : undefined,
    ampel: a.ampel,
    ampelReason: a.ampelReason,
  });
  await clearActive();
  signalDone({ sound: settings.sound, vibration: settings.vibration });
  window.location.hash = href({ name: 'summary', id: a.sessionId });
}

export function Play({ settings }: { settings: AppSettings }) {
  const { t } = useI18n();
  const { loaded, data: active } = useActive<Active>();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const now = useNow(!!active);
  useWakeLock(!!active);

  if (!loaded) return null;
  if (!active) {
    return (
      <main className="screen">
        <p>{t('player.noActive')}</p>
        <a className="btn btn-primary" href={href({ name: 'today' })}>
          {t('nav.today')}
        </a>
      </main>
    );
  }

  const finish = (a: Active) => void finishWorkout(a, settings);
  const onEnd = () => setConfirmEnd(true);
  const pct = Math.round(doneFraction(active, now) * 100);
  const counts = countsForGoal(pct / 100);

  return (
    <>
      {active.kind === 'strength' && <StrengthPlayer active={active} settings={settings} now={now} onFinish={finish} onEnd={onEnd} />}
      {active.kind === 'circuit' && <CircuitPlayer active={active} settings={settings} now={now} onFinish={finish} onEnd={onEnd} />}
      {active.kind === 'cardio' && <CardioPlayer active={active} settings={settings} now={now} onFinish={finish} onEnd={onEnd} />}
      {active.kind === 'mobility' && <MobilityPlayer active={active} settings={settings} now={now} onFinish={finish} onEnd={onEnd} />}
      {confirmEnd && (
        <Sheet title={t('player.endTitle')} onClose={() => setConfirmEnd(false)}>
          <p className="lead">{counts ? t('player.endCounts', { pct }) : t('player.endNotCounts', { pct })}</p>
          <div className="choice-list">
            <button type="button" className="btn btn-primary" onClick={() => setConfirmEnd(false)}>
              {t('player.keepGoing')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setConfirmEnd(false);
                finish(active);
              }}
            >
              {t('player.endNow')}
            </button>
            <button
              type="button"
              className="link-btn danger"
              onClick={async () => {
                await deleteSession(active.sessionId);
                await clearActive();
                window.location.hash = href({ name: 'today' });
              }}
            >
              {t('player.discard')}
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
