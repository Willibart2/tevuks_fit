import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { exerciseName, getExercise } from '../data';
import type { AppSettings, MeasureKind, SessionRecord } from '../db/db';
import { db } from '../db/db';
import { useMeasurements } from '../db/measurements';
import { useI18n } from '../i18n/useI18n';
import { pacePer500 } from '../logic/compare';
import { formatClock } from '../logic/timer';
import { lastPerDay, rollingAverage, type Point } from '../logic/series';
import { journeyPosition, totalRowMeters } from '../logic/milestones';
import { journey } from '../data';
import { href } from '../router';
import { LineChart } from '../components/LineChart';

const MAIN_EXERCISES = ['goblet_squat', 'db_bench_press', 'push_up', 'db_deadlift', 'db_romanian_deadlift', 'one_arm_db_row', 'split_squat', 'standing_db_press', 'barbell_bench_press', 'barbell_floor_press', 'barbell_deadlift', 'barbell_romanian_deadlift'];

/** Simple curves (SPEC 7): body, rowing, Garmin values, main exercises, circuit. */
export function Curves({ settings, sessions }: { settings: AppSettings; sessions: SessionRecord[] }) {
  const { t, num } = useI18n();
  const measurements = useMeasurements();
  const sets = useLiveQuery(() => db.sets.toArray(), []);
  const [exercise, setExercise] = useState<string | null>(null);
  if (!measurements || !sets) return null;

  const m = (kind: MeasureKind): Point[] => lastPerDay(measurements.filter((x) => x.kind === kind));
  const weight = m('weight');
  const one = (title: string, points: Point[], unit: string, decimals = 0, note?: string) => (
    <LineChart
      key={title}
      title={title}
      series={[{ label: title, color: 'var(--chart-1)', points, mode: 'line' }]}
      format={(v) => `${num(v, decimals)}${unit ? ` ${unit}` : ''}`}
      note={note}
    />
  );

  // Rowing per session (sessions that include the rower and have meters).
  const byDate = (pts: Point[]) => {
    const mp = new Map<string, Point>();
    for (const p of pts) mp.set(p.date, p); // one per day: the last
    return [...mp.values()];
  };
  const cardio = sessions.filter((s) => s.cardio).slice().reverse();
  const rowing = cardio.filter((s) => s.cardio!.meters && s.cardio!.segments.some((x) => x.equipment === 'rower'));
  const meters = byDate(rowing.map((s) => ({ date: s.date, value: s.cardio!.meters! })));
  const pace = byDate(
    rowing
      .map((s) => ({ date: s.date, value: pacePer500(s.cardio!.meters!, s.cardio!.actualMin ?? s.cardio!.plannedMin) ?? 0 }))
      .filter((p) => p.value > 0),
  );
  const hr = byDate(cardio.filter((s) => s.cardio!.avgHr).map((s) => ({ date: s.date, value: s.cardio!.avgHr! })));

  // Main exercises: heaviest weight and total reps per session.
  const withData = MAIN_EXERCISES.filter((id) => sets.some((s) => s.exerciseId === id));
  const ex = exercise ?? withData[0] ?? null;
  const exSets = ex ? sets.filter((s) => s.exerciseId === ex) : [];
  const bySession = new Map<string, typeof exSets>();
  for (const s of exSets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  const exWeight = byDate(
    [...bySession.values()]
      .map((l) => ({ date: l[0].date, value: Math.max(...l.map((x) => x.weightKg ?? 0)) }))
      .filter((p) => p.value > 0)
      .sort((a, b) => a.date.localeCompare(b.date)),
  );
  const exReps = byDate(
    [...bySession.values()]
      .map((l) => ({ date: l[0].date, value: l.reduce((n, x) => n + (x.reps ?? 0), 0) }))
      .filter((p) => p.value > 0)
      .sort((a, b) => a.date.localeCompare(b.date)),
  );

  // Circuit: reps in round 1 (sum over all stations).
  const circuitIds = new Set(sessions.filter((s) => s.workoutId === 'circuit').map((s) => s.id));
  const circuit = new Map<string, Point>();
  for (const s of sets.filter((x) => circuitIds.has(x.sessionId) && x.reps)) {
    const cur = circuit.get(s.sessionId) ?? { date: s.date, value: 0 };
    cur.value += s.reps!;
    circuit.set(s.sessionId, cur);
  }

  const charts = [
    weight.length > 0 && (
      <LineChart
        key="weight"
        title={t('curves.weight')}
        series={[
          { label: t('curves.weightAvg'), color: 'var(--chart-1)', points: rollingAverage(weight), mode: 'line' },
          { label: t('curves.weightDay'), color: 'var(--chart-2)', points: weight, mode: 'dots' },
        ]}
        format={(v) => `${num(v, 1)} kg`}
      />
    ),
    m('waist').length > 0 && one(t('curves.waist'), m('waist'), 'cm', 1),
    meters.length > 0 && one(t('curves.rowMeters'), meters, 'm'),
    pace.length > 0 && (
      <LineChart
        key="pace"
        title={t('curves.rowPace')}
        series={[{ label: t('curves.rowPace'), color: 'var(--chart-1)', points: pace, mode: 'line' }]}
        format={(v) => formatClock(v * 1000)}
        note={t('curves.lowerIsBetter')}
      />
    ),
    hr.length > 0 && one(t('curves.cardioHr'), hr, t('curves.bpm')),
    m('vo2max').length > 0 && one(t('measure.kind.vo2max'), m('vo2max'), ''),
    m('restingHr').length > 0 && one(t('measure.kind.restingHr'), m('restingHr'), t('curves.bpm')),
    m('sleep').length > 0 && one(t('measure.kind.sleep'), m('sleep'), 'h', 1),
    settings.stepsEnabled && m('steps').length > 0 && one(t('measure.kind.steps'), m('steps'), ''),
    m('stiffness').length > 0 && one(t('measure.kind.stiffness'), m('stiffness'), 'min'),
    m('row2000Sec').length > 0 && (
      <LineChart
        key="row2000"
        title={t('curves.row2000')}
        series={[{ label: t('curves.row2000'), color: 'var(--chart-1)', points: m('row2000Sec'), mode: 'line' }]}
        format={(v) => formatClock(v * 1000)}
      />
    ),
    m('row2000Hr').length > 0 && one(t('curves.row2000Hr'), m('row2000Hr'), t('curves.bpm')),
    m('pushupMax').length > 0 && one(t('curves.pushupMax'), m('pushupMax'), ''),
    circuit.size > 0 && one(t('curves.circuit'), [...circuit.values()].sort((a, b) => a.date.localeCompare(b.date)), ''),
  ].filter(Boolean);

  return (
    <>
      <div className="quick-grid">
        <a className="btn btn-primary" href={href({ name: 'measure' })}>
          {t('measure.title')}
        </a>
        <a className="btn btn-secondary" href={href({ name: 'tests' })}>
          {t('tests.title')}
        </a>
      </div>
      {meters.length > 0 && (() => {
        const pos = journeyPosition(journey, totalRowMeters(sessions));
        return (
          <a className="card card-accent journey-teaser" href={href({ name: 'journey' })}>
            <span className="big">{t('journey.title')}: {num(Math.floor(pos.km))} km</span>
            <span className="muted">{t('journey.next', { km: num(Math.max(0, Math.ceil(pos.toNextKm))), city: pos.next.name })}</span>
          </a>
        );
      })()}
      {withData.length > 0 && (
        <section className="group">
          <h2>{t('curves.exercises')}</h2>
          <div className="chip-row filter-row">
            {withData.map((id) => (
              <button key={id} type="button" className={`chip ${ex === id ? 'chip-selected' : ''}`} onClick={() => setExercise(id)}>
                {exerciseName(getExercise(id)!, settings.lang)}
              </button>
            ))}
          </div>
          {exWeight.length > 0 && one(t('curves.exWeight'), exWeight, 'kg', 1)}
          {exReps.length > 0 && one(t('curves.exReps'), exReps, '')}
        </section>
      )}
      {charts.length === 0 && withData.length === 0 && <p className="muted">{t('curves.empty')}</p>}
      {charts}
    </>
  );
}
