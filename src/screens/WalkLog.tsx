import { useState } from 'react';
import type { AppSettings } from '../db/db';
import { saveSession } from '../db/sessions';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { toISODate } from '../logic/dates';
import { href } from '../router';
import { IconBack } from '../components/Icons';

const CHOICES = [10, 15, 20, 30, 45, 60];

/** Log a walk: minutes with one tap, optional Nordic walking. Never counts as cardio. */
export function WalkLog({ settings }: { settings: AppSettings }) {
  const { t } = useI18n();
  const [minutes, setMinutes] = useState<number | null>(null);
  const [other, setOther] = useState('');
  const [nordic, setNordic] = useState(settings.nordicWalking);
  const [yesterday, setYesterday] = useState(false);
  // Time shown in the history: when he logs it (changeable).
  const [time, setTime] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const save = async (min: number) => {
    const day = new Date();
    if (yesterday) day.setDate(day.getDate() - 1);
    const [hh, mm] = time.split(':').map(Number);
    day.setHours(hh || 0, mm || 0, 0, 0);
    const at = day.getTime();
    await saveSession({
      workoutId: 'walk',
      date: toISODate(day),
      startedAt: at,
      endedAt: at + min * 60_000,
      variant: 'normal',
      status: 'done',
      countsForGoal: false,
      doneFraction: 1,
      location: settings.location,
      backfilled: yesterday,
      mainDevice: settings.isMainDevice,
      walk: { minutes: min, nordic },
    });
    if (nordic !== settings.nordicWalking) await updateSettings({ nordicWalking: nordic });
    window.location.hash = href({ name: 'today' });
  };

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <h1>{t('walk.title')}</h1>
      <div className="minute-grid">
        {CHOICES.map((m) => (
          <button key={m} type="button" className={`choice center ${minutes === m ? 'selected' : ''}`} onClick={() => setMinutes(m)}>
            {t('target.minutesFixed', { n: m })}
          </button>
        ))}
      </div>
      <label className="field">
        <span>{t('walk.other')}</span>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max="300"
          value={other}
          onChange={(e) => {
            setOther(e.target.value);
            setMinutes(Number(e.target.value) || null);
          }}
        />
      </label>
      <label className="switch-row card">
        <span>{t('walk.nordic')}</span>
        <input type="checkbox" role="switch" className="switch" checked={nordic} onChange={(e) => setNordic(e.target.checked)} />
      </label>
      <label className="field">
        <span>{t('backfill.time')}</span>
        <input type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} />
      </label>
      <label className="switch-row card">
        <span>{t('walk.yesterday')}</span>
        <input type="checkbox" role="switch" className="switch" checked={yesterday} onChange={(e) => setYesterday(e.target.checked)} />
      </label>
      <p className="muted small">{t('walk.note')}</p>
      <button type="button" className="btn btn-primary btn-xl" disabled={!minutes} onClick={() => minutes && void save(minutes)}>
        {t('walk.save')}
      </button>
    </main>
  );
}
