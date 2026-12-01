import { plan, text, workouts } from '../data';
import { LOCATIONS, type Location } from '../data/types';
import type { AppSettings } from '../db/db';
import { updateDay } from '../db/days';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { daysBetween, parseISODate, toISODate } from '../logic/dates';
import { currentCircuitLevel } from '../logic/progression';
import { buildCircuitPlan, cardioMinutes, circuitSteps, type CardioIntensity } from '../logic/sessionPlan';
import { suggestSession } from '../logic/suggest';
import { totalDurationMs } from '../logic/timer';
import { estimatedPhaseEnd, weekDays, weeksUntilLight, type Goal } from '../logic/trainingWeeks';
import { phaseForWeek } from '../logic/week';
import { makeContext } from '../player/context';
import { useTraining, type Training } from '../player/training';
import { href } from '../router';
import { useNow } from '../lib/hooks';
import { IconCheck, IconPlay } from '../components/Icons';
import { MilestoneWatcher } from '../components/MilestoneWatcher';
import { saveBackupFile, canShareFiles } from '../components/BackupSection';
import { backupDue } from '../logic/milestones';

export function Today({ settings }: { settings: AppSettings }) {
  // Re-render every minute and when the app comes back, so "today" stays today.
  useNow(true, 60_000);
  const training = useTraining(settings);
  if (!training) return null;
  return <TodayView settings={settings} training={training} />;
}

/** Planned duration text for a workout today. */
export function durationText(id: string, settings: AppSettings, training: Training, t: (k: string, p?: Record<string, string | number>) => string): string {
  const w = workouts.find((x) => x.id === id)!;
  const ctx = makeContext(settings, 'normal', {}, new Date(), training);
  if (w.type === 'cardio') {
    if (w.intensity === 'intervals' && !ctx.phase.cardio.intervals) return t('today.fromPhase', { n: 3 });
    return t('target.minutesFixed', { n: cardioMinutes(w.intensity as CardioIntensity, ctx, w.duration.short?.[0] ?? 15, training.lastCardio(id)) });
  }
  if (w.availableFromWeek && ctx.week < w.availableFromWeek) return t('today.fromWeek', { n: w.availableFromWeek });
  if (w.type === 'circuit') {
    const level = currentCircuitLevel(plan, training.progress['circuit']?.level, training.circuitHistory, training.state.restart);
    return t('start.minutesApprox', { n: Math.round(totalDurationMs(circuitSteps(buildCircuitPlan(w, level, ctx))) / 60_000) });
  }
  const r = w.duration.normal ?? w.duration.short;
  return r ? (r[0] === r[1] ? t('target.minutesFixed', { n: r[0] }) : t('target.minutes', { min: r[0], max: r[1] })) : '';
}

function TodayView({ settings, training }: { settings: AppSettings; training: Training }) {
  const { t, lang, date } = useI18n();
  const { state, weekly, today, todayISO } = training;
  const phase = phaseForWeek(plan, state.trainingWeek);
  const firstBlockEnd = plan.phases[3].weeks[1] ?? 16;
  const start = parseISODate(settings.startDate);
  const daysToStart = daysBetween(today, start);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yISO = toISODate(yesterday);

  const counted = (d: string) => training.sessions.filter((s) => s.date === d && s.countsForGoal).map((s) => s.workoutId);
  const mobilityDates = new Set([
    ...training.sessions.filter((s) => s.workoutId === 'mobility').map((s) => s.date),
    ...Object.values(training.days)
      .filter((d) => d.mobility)
      .map((d) => d.id),
  ]);
  const walkDates = new Set(training.sessions.filter((s) => s.workoutId === 'walk').map((s) => s.date));
  const lastStrength = training.sessions.find((s) => s.workoutId === 'strength_a' || s.workoutId === 'strength_b')?.workoutId ?? null;

  const suggestion = suggestSession({
    plan,
    workouts,
    now: today,
    location: settings.location,
    quietBeforeHour: settings.quietBeforeHour ?? plan.quietBeforeHour,
    trainingWeek: state.trainingWeek,
    weekly,
    todayWorkouts: counted(todayISO),
    yesterdayWorkouts: counted(yISO),
    lastStrength,
    mobilityDoneToday: mobilityDates.has(todayISO),
  });
  const sw = workouts.find((w) => w.id === suggestion.workoutId)!;
  const untilLight = weeksUntilLight(plan, state);
  const phaseEnd = estimatedPhaseEnd(plan, state);
  const alcoholFree = !!training.days[todayISO]?.alcoholFree;
  const walksToday = training.sessions.filter((s) => s.date === todayISO && s.workoutId === 'walk');
  const walkMinutes = walksToday.reduce((m, s) => m + (s.walk?.minutes ?? 0), 0);

  const goalLabel = (g: Goal) => {
    const range = g.target[0] === g.target[1] ? `${g.target[0]}` : `${g.target[0]}–${g.target[1]}`;
    return { range, sub: goalSub(g) };
  };
  const goalSub = (g: Goal): string => {
    switch (g.id) {
      case 'strength':
        return t('today.goalStrengthSub');
      case 'circuit':
        return t('today.goalCircuitSub');
      default:
        return durationText(g.id, settings, training, t);
    }
  };

  return (
    <main className="screen">
      <a className="week-header" href={href({ name: 'phases' })}>
        <span className="week-phase">{t('today.phaseLine', { n: phase.id, name: text(phase.name, lang) })}</span>
        <span className="week-row">
          <span className="week-big">
            {t('today.week', { n: state.trainingWeek })}
            {state.trainingWeek <= firstBlockEnd && <small>/{firstBlockEnd}</small>}
          </span>
          <span className="test-bar" aria-label={untilLight === 0 ? t('today.testThisWeek') : t('today.testIn', { count: untilLight })}>
            <span className="test-dots" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`test-dot ${i < 4 - untilLight ? 'on' : ''}`} />
              ))}
            </span>
            <span className="test-text">{untilLight === 0 ? t('today.testThisWeek') : t('today.testIn', { count: untilLight })}</span>
          </span>
        </span>
        {phaseEnd && <span className="week-sub-muted">{t('today.phaseEnd', { date: date(phaseEnd, 'short') })}</span>}
      </a>

      {daysToStart > 0 && (
        <section className="card card-accent">
          <p className="big">{daysToStart === 1 ? t('today.startsTomorrow') : t('today.startsIn', { count: daysToStart })}</p>
          <p className="muted">{t('today.startsOn', { date: date(start) })}</p>
        </section>
      )}
      {state.restart && <p className="note">{t('today.welcomeBack', { days: state.daysSinceTraining ?? 10 })}</p>}
      {state.light && <p className="note">{state.lightReason === 'reentry' ? t('today.reentryWeek') : t('today.lightWeek')}</p>}
      {!state.restart && state.repeat === 'missed' && <p className="note">{t('today.repeatWeek', { n: state.trainingWeek })}</p>}
      {state.repeat === 'travel' && <p className="note">{t('today.afterTravel', { n: state.trainingWeek })}</p>}

      {settings.askAlcohol && !training.days[todayISO]?.alcoholAsked && training.days[yISO]?.alcoholFree === undefined && (
        <section className="card ask-card">
          <p className="big">{t('alcohol.question')}</p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                await updateDay(yISO, { alcoholFree: true });
                await updateDay(todayISO, { alcoholAsked: true });
              }}
            >
              {t('alcohol.yes')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                await updateDay(yISO, { alcoholFree: false });
                await updateDay(todayISO, { alcoholAsked: true });
              }}
            >
              {t('alcohol.no')}
            </button>
          </div>
          <button type="button" className="link-btn" onClick={() => void updateDay(todayISO, { alcoholAsked: true })}>
            {t('alcohol.later')}
          </button>
        </section>
      )}

      {state.light && (
        <a className="card card-accent test-card" href={href({ name: 'test' })}>
          <span className="big">{t('today.testCardTitle')}</span>
          <span className="muted">{t('today.testCardText')}</span>
        </a>
      )}

      <section className="suggestion">
        <span className="suggestion-eyebrow">{t(`suggest.${suggestion.reason}`)}</span>
        <span className="suggestion-title">{text(sw.name, lang)}</span>
        <span className="suggestion-sub">
          {suggestion.workoutId === 'walk' && walkMinutes > 0
            ? t('today.walkedToday', { n: walksToday.length, min: walkMinutes })
            : durationText(sw.id, settings, training, t)}
        </span>
        <a className="btn btn-on-accent" href={href({ name: 'start', id: sw.id })}>
          <IconPlay /> {sw.type === 'walk' ? t('today.logWalk') : t('start.go')}
        </a>
        <a className="suggestion-link" href={href({ name: 'choose' })}>
          {t('today.otherSession')}
        </a>
      </section>

      <div className="segmented" role="radiogroup" aria-label={t('today.location')}>
        {LOCATIONS.map((l: Location) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={settings.location === l}
            className={settings.location === l ? 'on' : ''}
            onClick={() => {
              void updateSettings({ location: l });
              void updateDay(todayISO, { location: l });
            }}
          >
            {t(`location.${l}`)}
          </button>
        ))}
      </div>

      <section className="card goals">
        <div className="goals-head">
          <h2>{weekly.travel ? t('today.travelWeek') : t('today.thisWeek')}</h2>
          <a className="help-btn" href={href({ name: 'help', topic: 'week' })} aria-label={t('help.weekTitle')}>
            ?
          </a>
        </div>
        {weekly.travel && (
          <p className="muted small">
            {t('today.travelGoal', { done: weekly.travelSessions.done, min: weekly.travelSessions.target[0], max: weekly.travelSessions.target[1] })}
          </p>
        )}
        {weekly.goals.map((g) => {
          const { range, sub } = goalLabel(g);
          const max = Math.max(g.target[1], g.done);
          return (
            <div key={g.id} className="goal-row">
              <span className="goal-name">
                {t(`goal.${g.id}`)}
                <small>{sub}</small>
              </span>
              <span className="goal-bar" aria-hidden="true">
                {Array.from({ length: max }, (_, i) => (
                  <span key={i} className={`goal-seg ${i < g.done ? 'on' : ''} ${i >= g.target[0] ? 'opt' : ''}`} />
                ))}
              </span>
              <span className="goal-count" aria-label={`${t(`goal.${g.id}`)}: ${g.done} / ${range}`}>
                {g.done}/{range}
              </span>
            </div>
          );
        })}
        <DayDots label={t('today.mobility')} weekStart={state.weekStart} dates={mobilityDates} today={today} />
        <DayDots label={t('today.walking')} weekStart={state.weekStart} dates={walkDates} today={today} />
        <p className={`goal-status ${weekly.completed ? 'done' : ''}`}>
          {weekly.completed
            ? t('today.weekDone')
            : t('today.missing', {
                text: [
                  weekly.missingStrength > 0 ? t('today.missingStrength', { count: weekly.missingStrength }) : '',
                  weekly.missingOther > 0 ? t('today.missingOther', { count: weekly.missingOther }) : '',
                ]
                  .filter(Boolean)
                  .join(', '),
              })}
        </p>
      </section>

      <div className={`quick-grid ${settings.stepsEnabled ? 'quick-grid-4' : ''}`}>
        <a className="quick-btn" href={href({ name: 'start', id: 'walk' })}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="13" cy="4" r="2" />
            <path d="M10 21l2-6 3 3v3M8 12l2-4 4 1 2 4M7 21l3-6" />
          </svg>
          {t('today.quickWalk')}
        </a>
        <button
          type="button"
          className={`quick-btn ${mobilityDates.has(todayISO) ? 'on' : ''}`}
          aria-pressed={mobilityDates.has(todayISO)}
          onClick={() => void updateDay(todayISO, { mobility: !training.days[todayISO]?.mobility })}
        >
          <IconCheck />
          {t('today.quickMobility')}
        </button>
        <button
          type="button"
          className={`quick-btn ${alcoholFree ? 'on' : ''}`}
          aria-pressed={alcoholFree}
          onClick={() => void updateDay(todayISO, { alcoholFree: !alcoholFree })}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 3h10l-1 7a4 4 0 0 1-8 0z" />
            <path d="M12 14v7M8 21h8" />
          </svg>
          {t('today.quickAlcoholFree')}
        </button>
        {settings.stepsEnabled && (
          <a className="quick-btn" href={href({ name: 'measure', kind: 'steps' })}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM16 9c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5z" />
            </svg>
            {t('today.quickSteps')}
          </a>
        )}
      </div>

      {backupDue({
        now: today.getTime(),
        lastBackupAt: settings.lastBackupAt,
        snoozedAt: settings.backupSnoozedAt,
        sessions: training.sessions.filter((x) => x.workoutId !== 'walk').map((x) => x.startedAt),
      }) && (
        <section className="card backup-card">
          <p className="big">{t('backup.reminderTitle')}</p>
          <p className="muted">{t('backup.reminderText')}</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary" onClick={() => void saveBackupFile(canShareFiles())}>
              {t('backup.reminderNow')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void updateSettings({ backupSnoozedAt: Date.now() })}>
              {t('backup.reminderLater')}
            </button>
          </div>
        </section>
      )}

      <MilestoneWatcher settings={settings} training={training} />
    </main>
  );
}

function DayDots({ label, weekStart, dates, today }: { label: string; weekStart: string; dates: Set<string>; today: Date }) {
  const { t } = useI18n();
  const days = weekDays(weekStart, dates, today);
  const done = days.filter((d) => d.done).length;
  return (
    <div className="day-row" aria-label={t('today.daysOf', { label, n: done })}>
      <span className="goal-name">{label}</span>
      <span className="day-dots" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.date} className={`day-dot ${d.done ? 'on' : ''} ${d.today ? 'today' : ''}`}>
            {t(`weekday.${i}`)}
          </span>
        ))}
      </span>
    </div>
  );
}
