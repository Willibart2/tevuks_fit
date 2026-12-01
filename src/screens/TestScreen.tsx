import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { plan, text } from '../data';
import type { AppSettings, MeasureKind, TestRecord } from '../db/db';
import { db } from '../db/db';
import { newTestId, saveTest, setTestMeasurement, useMeasurements } from '../db/measurements';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { averageAt, compareValues, parseMinSec, rowVerdict, type Change } from '../logic/series';
import { formatClock } from '../logic/timer';
import { phaseForWeek } from '../logic/week';
import { toISODate } from '../logic/dates';
import { useTraining, type Training } from '../player/training';
import { href } from '../router';
import { IconBack } from '../components/Icons';
import { PhotoAttach } from '../components/PhotoAttach';

/** Test steps in the order of plan.json, with the measure kinds they store. */
export const STEP_KINDS: Record<string, MeasureKind[]> = {
  waist: ['waist'],
  weight: ['weight'],
  row_2000: ['row2000Sec', 'row2000Hr'],
  pushup_max: ['pushupMax'],
  posture_photo: [],
  morning_stiffness: ['stiffness'],
  vo2max: ['vo2max'],
  resting_hr: ['restingHr'],
  sleep: ['sleep'],
};

export function TestScreen({ settings }: { settings: AppSettings }) {
  const training = useTraining(settings);
  const tests = useLiveQuery(() => db.tests.toArray(), []);
  if (!training || !tests) return null;
  const current = tests.find((t) => t.date >= training.state.weekStart);
  return <TestFlow key={training.state.weekStart} settings={settings} training={training} existing={current} allTests={tests} />;
}

function TestFlow({ settings, training, existing, allTests }: { settings: AppSettings; training: Training; existing?: TestRecord; allTests: TestRecord[] }) {
  const { t, lang, num } = useI18n();
  const measurements = useMeasurements();
  const steps = plan.tests.filter((x) => x.id in STEP_KINDS);
  const [testId] = useState(() => existing?.id ?? newTestId());
  // Resume where the last visit stopped; entered values stay.
  const [step, setStep] = useState(existing?.completedAt ? steps.length : Math.min(existing?.step ?? 0, steps.length - 1));
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState(false);
  const today = toISODate(new Date());
  const phase = phaseForWeek(plan, training.state.trainingWeek);

  const ensureTest = async () => {
    if (!(await db.tests.get(testId))) {
      await saveTest({ id: testId, date: today, trainingWeek: training.state.trainingWeek, phaseId: phase.id });
    }
  };

  const values = useMemo(() => {
    const own: Record<string, number> = {};
    for (const m of measurements ?? []) if (m.testId === testId) own[m.kind] = m.value;
    return own;
  }, [measurements, testId]);

  // Prefill the fields with what was already entered for this step.
  const loaded = measurements !== undefined;
  useEffect(() => {
    const id = steps[step]?.id;
    if (!loaded || !id) return;
    if (id === 'row_2000') {
      setA(values.row2000Sec !== undefined ? formatClock(values.row2000Sec * 1000) : '');
      setB(values.row2000Hr !== undefined ? String(values.row2000Hr) : '');
    } else {
      const k = STEP_KINDS[id][0];
      setA(k && values[k] !== undefined ? String(values[k]).replace('.', lang === 'en' ? '.' : ',') : '');
      setB('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loaded]);

  if (!measurements) return null;

  // ------------------------------------------------------------ summary
  if (step >= steps.length) {
    return <TestSummary settings={settings} training={training} testId={testId} values={values} allTests={allTests} onEdit={() => setStep(0)} />;
  }

  const s = steps[step];
  const kinds = STEP_KINDS[s.id];
  const weightAvg = averageAt(
    measurements.filter((m) => m.kind === 'weight').map((m) => ({ date: m.date, value: m.value })),
    today,
  );

  const next = async (save: boolean) => {
    setError(false);
    await ensureTest();
    if (save && kinds.length > 0) {
      if (s.id === 'row_2000') {
        const sec = parseMinSec(a);
        const hr = Number(b);
        if (sec === undefined) {
          setError(true);
          return;
        }
        await setTestMeasurement(testId, today, 'row2000Sec', sec);
        if (hr > 0) await setTestMeasurement(testId, today, 'row2000Hr', hr);
      } else {
        const v = Number(a.replace(',', '.'));
        if (!(v > 0) && !(s.id === 'morning_stiffness' && v === 0)) {
          setError(true);
          return;
        }
        await setTestMeasurement(testId, today, kinds[0], v);
      }
    }
    const rec = await db.tests.get(testId);
    if (rec) await saveTest({ ...rec, step: step + 1, ...(step + 1 >= steps.length ? { completedAt: rec.completedAt ?? Date.now() } : {}) });
    setStep(step + 1);
  };

  const existingValue = kinds.length ? values[kinds[0]] : undefined;
  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <p className="eyebrow">{t('test.stepOf', { i: step + 1, n: steps.length })}</p>
      <h1>{text(s.name, lang)}</h1>
      <p className="lead">{text(s.how, lang)}</p>
      <div className="progress-segments" aria-hidden="true">
        {steps.map((_, i) => (
          <span key={i} className={`seg ${i < step ? 'seg-done' : i === step ? 'seg-current' : ''}`} />
        ))}
      </div>

      {s.id === 'posture_photo' ? (
        <PostureStep testId={testId} date={today} />
      ) : s.id === 'row_2000' ? (
        <div className="field-grid">
          <label className="field">
            <span>{t('test.rowTime')}</span>
            <input inputMode="decimal" placeholder="9:45" value={a} onChange={(e) => setA(e.target.value)} />
          </label>
          <label className="field">
            <span>{t('summary.avgHr')}</span>
            <input inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} />
          </label>
        </div>
      ) : (
        <label className="field">
          <span>
            {t(`measure.kind.${kinds[0]}`)} ({t(`measure.unit.${kinds[0]}`)})
          </span>
          <input inputMode="decimal" value={a} autoFocus onChange={(e) => setA(e.target.value)} />
        </label>
      )}
      {s.id === 'weight' && weightAvg !== undefined && <p className="muted">{t('test.weightAvg', { kg: num(weightAvg, 1) })}</p>}
      {s.id === 'row_2000' && <p className="note">{t('test.rowNote')}</p>}
      {existingValue !== undefined && (
        <p className="muted small">
          {t('test.already', {
            value: kinds[0] === 'row2000Sec' ? formatClock(existingValue * 1000) : num(existingValue, 2),
          })}
        </p>
      )}
      {error && <p className="note">{t('test.invalid')}</p>}

      <button type="button" className="btn btn-primary btn-xl" onClick={() => void next(s.id !== 'posture_photo')}>
        {s.id === 'posture_photo' ? t('test.next') : t('test.saveNext')}
      </button>
      <button type="button" className="btn btn-secondary" onClick={() => void next(false)}>
        {t('test.skip')}
      </button>
      {step > 0 && (
        <button type="button" className="link-btn" onClick={() => setStep(step - 1)}>
          {t('test.back')}
        </button>
      )}
      <p className="muted small">{t('test.resumeHint')}</p>
    </main>
  );
}

function PostureStep({ testId, date }: { testId: string; date: string }) {
  const { t } = useI18n();
  const photos = useLiveQuery(() => db.photos.where('testId').equals(testId).toArray(), [testId]);
  return <PhotoAttach photos={photos} kind="posture" date={date} testId={testId} label={t('measure.addPosture')} />;
}

function TestSummary({
  settings,
  training,
  testId,
  values,
  allTests,
  onEdit,
}: {
  settings: AppSettings;
  training: Training;
  testId: string;
  values: Record<string, number>;
  allTests: TestRecord[];
  onEdit: () => void;
}) {
  const { t, lang, num } = useI18n();
  const measurements = useMeasurements() ?? [];
  const [decided, setDecided] = useState<'next' | 'repeat' | null>(null);
  const phase = phaseForWeek(plan, training.state.trainingWeek);
  const nextPhase = plan.phases.find((p) => p.id === phase.id + 1);
  const endOfPhase = phase.weeks[1] !== null && training.state.trainingWeek >= phase.weeks[1];

  // Previous test, and the first values of this phase (or ever).
  const prevTest = allTests.filter((x) => x.id !== testId && x.completedAt).sort((a, b) => b.date.localeCompare(a.date))[0];
  const valuesOf = (id: string) => Object.fromEntries(measurements.filter((m) => m.testId === id).map((m) => [m.kind, m.value]));
  const prev = prevTest ? valuesOf(prevTest.id) : {};
  const phaseStart = training.state.history.find((h) => h.trainingWeek >= phase.weeks[0])?.weekStart ?? settings.startDate;
  const base: Record<string, number> = {};
  for (const m of measurements) {
    if (m.testId === testId || base[m.kind] !== undefined) continue;
    if (m.date >= phaseStart) base[m.kind] = m.value;
  }
  const show = (c: Change) => {
    const f = (v: number) => (c.kind === 'row2000Sec' ? formatClock(v * 1000) : num(v, 1));
    return t('test.change', { name: t(`measure.kind.${c.kind}`), from: f(c.from), to: f(c.to) });
  };
  const sincePrev = compareValues(prev, values).filter((c) => c.kind !== 'row2000Sec' && c.kind !== 'row2000Hr');
  const sinceStart = compareValues(base, values).filter((c) => c.kind !== 'row2000Sec' && c.kind !== 'row2000Hr');
  const row =
    values.row2000Sec !== undefined && prev.row2000Sec !== undefined
      ? rowVerdict({ sec: prev.row2000Sec, hr: prev.row2000Hr }, { sec: values.row2000Sec, hr: values.row2000Hr })
      : null;
  const better = sincePrev.filter((c) => c.better);

  const decide = async (d: 'next' | 'repeat') => {
    const rec = await db.tests.get(testId);
    if (rec) await saveTest({ ...rec, phaseDecision: d });
    if (d === 'repeat') {
      // From next Monday the phase starts again; weights and levels stay.
      const ws = new Date(`${training.state.weekStart}T00:00:00`);
      ws.setDate(ws.getDate() + 7);
      await updateSettings({ manualWeek: { weekStart: toISODate(ws), week: phase.weeks[0] } });
    }
    setDecided(d);
  };

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <h1>{t('test.doneTitle')}</h1>
      <p className="lead">{better.length > 0 ? t('test.praise', { n: better.length }) : t('test.praiseFirst')}</p>

      {row && <p className="note">{t(`test.row.${row}`)}</p>}

      {sincePrev.length === 0 && Object.keys(values).length > 0 && (
        <section className="card">
          <h2>{t('test.yourValues')}</h2>
          <ul className="plain-list">
            {Object.values(STEP_KINDS).flat().filter((k) => values[k] !== undefined).map((k) => [k, values[k]] as const).map(([k, v]) => (
              <li key={k}>
                {t(`measure.kind.${k}`)}: {k === 'row2000Sec' ? formatClock(v * 1000) : num(v, 1)} {k === 'row2000Sec' ? '' : t(`measure.unit.${k}`)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sincePrev.length > 0 && (
        <section className="card">
          <h2>{t('test.sincePrev')}</h2>
          <ul className="plain-list">
            {sincePrev.map((c) => (
              <li key={c.kind}>
                {show(c)} {c.better ? '✓' : ''}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sinceStart.length > 0 && (
        <section className="card">
          <h2>{t('test.sincePhaseStart')}</h2>
          <ul className="plain-list">
            {sinceStart.map((c) => (
              <li key={c.kind}>
                {show(c)} {c.better ? '✓' : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {endOfPhase && nextPhase && (
        <section className="card card-accent">
          <h2>{t('test.phaseDone', { n: phase.id, name: text(phase.name, lang) })}</h2>
          <p>{t('test.whatsNew', { n: nextPhase.id, name: text(nextPhase.name, lang) })}</p>
          <ul className="plain-list">
            {nextPhase.goals[lang].map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          {decided ? (
            <p className="progress-decision">{decided === 'next' ? t('test.decidedNext', { n: nextPhase.id }) : t('test.decidedRepeat', { n: phase.id })}</p>
          ) : (
            <div className="choice-list">
              <button type="button" className="btn btn-primary" onClick={() => void decide('next')}>
                {t('test.nextPhase', { n: nextPhase.id })}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void decide('repeat')}>
                {t('test.repeatPhase')}
              </button>
            </div>
          )}
        </section>
      )}
      <button type="button" className="btn btn-secondary" onClick={onEdit}>
        {t('test.edit')}
      </button>
      <a className="btn btn-secondary" href={href({ name: 'tests' })}>
        {t('tests.title')}
      </a>
      <a className="btn btn-primary btn-xl" href={href({ name: 'today' })}>
        {t('test.toToday')}
      </a>
    </main>
  );
}
