import { useState } from 'react';
import { plan } from '../data';
import type { EquipmentDefaults, PlateSet } from '../data/types';
import type { AppSettings } from '../db/db';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { parseISODate } from '../logic/dates';
import { barbellOptions, dumbbellOptions } from '../logic/weights';
import { useTraining } from '../player/training';
import { href } from '../router';

/** Training week corrections, quiet hours and home equipment. */
export function SettingsTraining({ settings }: { settings: AppSettings }) {
  const { t, date, num } = useI18n();
  const training = useTraining(settings);
  const [week, setWeek] = useState('');
  if (!training) return null;
  const st = training.state;
  const lastWeek = st.history[st.history.length - 1];
  const overrides = settings.weekOverrides ?? {};

  const setOverride = (weekStart: string, v: 'done' | 'repeat' | 'travel' | null) => {
    const next = { ...overrides };
    if (v) next[weekStart] = v;
    else delete next[weekStart];
    void updateSettings({ weekOverrides: next });
  };

  return (
    <>
      <section className="card">
        <h2>{t('settings.trainingWeek')}</h2>
        <p>{t('settings.trainingWeekNow', { n: st.trainingWeek })}</p>
        <div className="inline-form">
          <label className="field">
            <span>{t('settings.setWeek')}</span>
            <input type="number" inputMode="numeric" min="1" max="200" value={week} onChange={(e) => setWeek(e.target.value)} />
          </label>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!(Number(week) >= 1)}
            onClick={() => {
              void updateSettings({ manualWeek: { weekStart: st.weekStart, week: Math.round(Number(week)) } });
              setWeek('');
            }}
          >
            {t('settings.apply')}
          </button>
        </div>
        {lastWeek && (
          <>
            <p className="muted small">
              {t('settings.lastWeek', { date: date(parseISODate(lastWeek.weekStart), 'short'), result: t(`settings.result.${lastWeek.result}`) })}
            </p>
            <div className="chip-row">
              {(['done', 'repeat', 'travel'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`chip ${overrides[lastWeek.weekStart] === v ? 'chip-selected' : ''}`}
                  onClick={() => setOverride(lastWeek.weekStart, overrides[lastWeek.weekStart] === v ? null : v)}
                >
                  {t(`settings.mark.${v}`)}
                </button>
              ))}
            </div>
          </>
        )}
        <label className="switch-row">
          <span>{t('settings.travelThisWeek')}</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={overrides[st.weekStart] === 'travel'}
            onChange={(e) => setOverride(st.weekStart, e.target.checked ? 'travel' : null)}
          />
        </label>
        <label className="field">
          <span>{t('settings.quietBefore')}</span>
          <select value={settings.quietBeforeHour ?? plan.quietBeforeHour} onChange={(e) => void updateSettings({ quietBeforeHour: Number(e.target.value) })}>
            {[0, 6, 7, 8, 9, 10].map((h) => (
              <option key={h} value={h}>
                {h === 0 ? t('settings.quietOff') : `${h}:00`}
              </option>
            ))}
          </select>
        </label>
        <a className="btn btn-secondary" href={href({ name: 'help' })}>
          {t('help.title')}
        </a>
      </section>
      <EquipmentEditor settings={settings} num={num} />
    </>
  );
}

function EquipmentEditor({ settings, num }: { settings: AppSettings; num: (v: number) => string }) {
  const { t } = useI18n();
  const eq: EquipmentDefaults = settings.equipment ?? plan.equipmentDefaults;
  const save = (next: EquipmentDefaults) => void updateSettings({ equipment: next });
  const one = dumbbellOptions(eq.dumbbell.handleKg, eq.dumbbell.plates, 1);
  const two = dumbbellOptions(eq.dumbbell.handleKg, eq.dumbbell.plates, 2);
  const bar = barbellOptions(eq.barbell.barKg, eq.barbell.plates);
  const range = (o: { kg: number }[]) => (o.length ? `${num(o[0].kg)}–${num(o[o.length - 1].kg)} kg` : '–');

  const plateRows = (plates: PlateSet[], onChange: (p: PlateSet[]) => void) => (
    <div className="plate-rows">
      {plates.map((p, i) => (
        <div key={i} className="plate-row">
          <label className="field">
            <span>{t('settings.plateKg')}</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.25"
              min="0"
              value={p.kg}
              onChange={(e) => onChange(plates.map((x, j) => (j === i ? { ...x, kg: Number(e.target.value) || 0 } : x)))}
            />
          </label>
          <label className="field">
            <span>{t('settings.plateCount')}</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={p.count}
              onChange={(e) => onChange(plates.map((x, j) => (j === i ? { ...x, count: Math.max(0, Math.round(Number(e.target.value) || 0)) } : x)))}
            />
          </label>
          <button type="button" className="link-btn danger" aria-label={t('settings.removePlate')} onClick={() => onChange(plates.filter((_, j) => j !== i))}>
            ✕
          </button>
        </div>
      ))}
      <button type="button" className="link-btn" onClick={() => onChange([...plates, { kg: 1, count: 2 }])}>
        + {t('settings.addPlate')}
      </button>
    </div>
  );

  return (
    <section className="card">
      <h2>{t('settings.equipment')}</h2>
      <h3>{t('settings.dumbbells')}</h3>
      <label className="field">
        <span>{t('settings.handleKg')}</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={eq.dumbbell.handleKg}
          onChange={(e) => save({ ...eq, dumbbell: { ...eq.dumbbell, handleKg: Number(e.target.value) || 0 } })}
        />
      </label>
      {plateRows(eq.dumbbell.plates, (plates) => save({ ...eq, dumbbell: { ...eq.dumbbell, plates } }))}
      <p className="muted small">{t('settings.dumbbellRange', { one: range(one), two: range(two) })}</p>
      <h3>{t('settings.barbell')}</h3>
      <label className="field">
        <span>{t('settings.barKg')}</span>
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={eq.barbell.barKg}
          onChange={(e) => save({ ...eq, barbell: { ...eq.barbell, barKg: Number(e.target.value) || 0 } })}
        />
      </label>
      {plateRows(eq.barbell.plates, (plates) => save({ ...eq, barbell: { ...eq.barbell, plates } }))}
      <p className="muted small">{t('settings.barbellRange', { list: bar.map((o) => num(o.kg)).join(', ') })}</p>
      {settings.equipment && (
        <button type="button" className="link-btn" onClick={() => void updateSettings({ equipment: undefined })}>
          {t('settings.resetEquipment')}
        </button>
      )}
    </section>
  );
}
