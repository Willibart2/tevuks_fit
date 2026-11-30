import { useState } from 'react';
import type { AppSettings, MeasureKind } from '../db/db';
import { addMeasurement, deleteMeasurement, useMeasurements, usePosturePhotos } from '../db/measurements';
import { useI18n } from '../i18n/useI18n';
import { parseISODate, toISODate } from '../logic/dates';
import { href } from '../router';
import { IconBack } from '../components/Icons';
import { PhotoAttach } from '../components/PhotoAttach';

export const MEASURE_KINDS: MeasureKind[] = ['weight', 'waist', 'restingHr', 'stiffness', 'vo2max', 'sleep', 'steps'];

/** Units and input limits per measurement. */
export const MEASURE_INFO: Record<MeasureKind, { step: number; min: number; max: number; decimals: number }> = {
  weight: { step: 0.1, min: 40, max: 250, decimals: 1 },
  waist: { step: 0.5, min: 50, max: 200, decimals: 1 },
  restingHr: { step: 1, min: 30, max: 120, decimals: 0 },
  stiffness: { step: 1, min: 0, max: 240, decimals: 0 },
  vo2max: { step: 1, min: 15, max: 80, decimals: 0 },
  sleep: { step: 0.25, min: 0, max: 14, decimals: 2 },
  steps: { step: 100, min: 0, max: 80000, decimals: 0 },
  pushupMax: { step: 1, min: 0, max: 200, decimals: 0 },
  row2000Sec: { step: 1, min: 300, max: 1800, decimals: 0 },
  row2000Hr: { step: 1, min: 60, max: 210, decimals: 0 },
};

/** Enter body measurements (weight daily possible, waist every 2 weeks, …) and posture photos. */
export function Measure({ settings, kind: initial }: { settings: AppSettings; kind?: string }) {
  const { t, num, date } = useI18n();
  const kinds = MEASURE_KINDS.filter((k) => k !== 'steps' || settings.stepsEnabled);
  const [kind, setKind] = useState<MeasureKind | 'posture'>(
    initial && ([...kinds, 'posture'] as string[]).includes(initial) ? (initial as MeasureKind | 'posture') : 'weight',
  );
  const [value, setValue] = useState('');
  const [day, setDay] = useState(toISODate(new Date()));
  const [saved, setSaved] = useState(false);
  const all = useMeasurements();
  const posture = usePosturePhotos();

  const recent = (all ?? []).filter((m) => m.kind === kind).slice(-8).reverse();
  const info = kind !== 'posture' ? MEASURE_INFO[kind] : undefined;

  const save = async () => {
    if (kind === 'posture' || !info) return;
    const v = Number(value.replace(',', '.'));
    if (!Number.isFinite(v) || v < info.min || v > info.max) return;
    await addMeasurement({ date: day, kind, value: v });
    setValue('');
    setSaved(true);
  };

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'history', tab: 'curves' })}>
        <IconBack /> {t('nav.history')}
      </a>
      <h1>{t('measure.title')}</h1>
      <div className="chip-row">
        {[...kinds, 'posture' as const].map((k) => (
          <button
            key={k}
            type="button"
            className={`chip ${kind === k ? 'chip-selected' : ''}`}
            onClick={() => {
              setKind(k);
              setSaved(false);
            }}
          >
            {t(`measure.kind.${k}`)}
          </button>
        ))}
      </div>
      <p className="muted">{t(`measure.hint.${kind}`)}</p>

      {kind === 'posture' ? (
        <PhotoAttach photos={posture} kind="posture" date={day} label={t('measure.addPosture')} />
      ) : (
        <>
          <div className="field-grid">
            <label className="field">
              <span>
                {t(`measure.kind.${kind}`)} ({t(`measure.unit.${kind}`)})
              </span>
              <input
                inputMode="decimal"
                value={value}
                autoFocus
                onChange={(e) => {
                  setValue(e.target.value);
                  setSaved(false);
                }}
                onKeyDown={(e) => e.key === 'Enter' && void save()}
              />
            </label>
            <label className="field">
              <span>{t('backfill.date')}</span>
              <input type="date" value={day} max={toISODate(new Date())} onChange={(e) => e.target.value && setDay(e.target.value)} />
            </label>
          </div>
          <button type="button" className="btn btn-primary btn-xl" disabled={!value} onClick={() => void save()}>
            {t('measure.save')}
          </button>
          {saved && <p className="note">{t('measure.saved')}</p>}
          {recent.length > 0 && (
            <section className="card">
              <h2>{t('measure.recent')}</h2>
              <ul className="result-list">
                {recent.map((m) => (
                  <li key={m.id} className="walk-line">
                    <span>
                      <span className="result-name">
                        {num(m.value, info!.decimals)} {t(`measure.unit.${kind}`)}
                      </span>
                      <span className="result-values"> · {date(parseISODate(m.date), 'day')}</span>
                    </span>
                    <button type="button" className="link-btn danger" onClick={() => void deleteMeasurement(m.id)}>
                      {t('history.deleteShort')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
