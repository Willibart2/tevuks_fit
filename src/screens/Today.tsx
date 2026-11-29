import { plan, text, workouts } from '../data';
import { LOCATIONS, type Location } from '../data/types';
import type { AppSettings } from '../db/db';
import { useActive } from '../db/sessions';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { daysBetween, parseISODate } from '../logic/dates';
import { cardioMinutes, type CardioIntensity } from '../logic/sessionPlan';
import { makeContext } from '../player/context';
import { workoutById, type Active } from '../player/engine';
import { href } from '../router';
import { IconChevron, IconPlay } from '../components/Icons';

/**
 * Stage 2 version of the Today screen: week header, running workout, list of
 * all sessions. Weekly goals and the suggestion follow in stage 3.
 */
export function Today({ settings }: { settings: AppSettings }) {
  const { t, lang, date } = useI18n();
  const { data: active } = useActive<Active>();
  const now = new Date();
  const start = parseISODate(settings.startDate);
  const daysToStart = daysBetween(now, start);
  const ctx = makeContext(settings, 'normal');
  // "Week 6 of 16" during the first four phases (SPEC).
  const firstBlockEnd = plan.phases[3].weeks[1] ?? 16;

  const duration = (id: string): string => {
    const w = workouts.find((x) => x.id === id)!;
    if (w.type === 'cardio') {
      if (w.intensity === 'intervals' && !ctx.phase.cardio.intervals) return t('today.fromPhase', { n: 3 });
      return t('target.minutesFixed', { n: cardioMinutes(w.intensity as CardioIntensity, ctx, w.duration.short?.[0] ?? 15) });
    }
    if (w.availableFromWeek && ctx.week < w.availableFromWeek) return t('today.fromWeek', { n: w.availableFromWeek });
    const r = w.duration.normal ?? w.duration.short;
    return r ? (r[0] === r[1] ? t('target.minutesFixed', { n: r[0] }) : t('target.minutes', { min: r[0], max: r[1] })) : '';
  };

  const available = workouts.filter((w) => w.locations.includes(settings.location));

  return (
    <main className="screen">
      <a className="week-header" href={href({ name: 'today' })}>
        <span className="week-phase">{t('today.phaseLine', { n: ctx.phase.id, name: text(ctx.phase.name, lang) })}</span>
        <span className="week-big">
          {t('today.week', { n: ctx.week })}
          {ctx.week <= firstBlockEnd && <small>/{firstBlockEnd}</small>}
        </span>
        {ctx.lightWeek && <span className="week-sub">{t('today.lightWeek')}</span>}
      </a>

      {daysToStart > 0 && (
        <section className="card card-accent">
          <p className="big">{daysToStart === 1 ? t('today.startsTomorrow') : t('today.startsIn', { count: daysToStart })}</p>
          <p className="muted">{t('today.startsOn', { date: date(start) })}</p>
        </section>
      )}

      {active && (
        <a className="suggestion" href={href({ name: 'play' })}>
          <span className="suggestion-eyebrow">{t('today.running')}</span>
          <span className="suggestion-title">{text(workoutById(active.workoutId)!.name, lang)}</span>
          <span className="btn btn-on-accent">
            <IconPlay /> {t('today.resume')}
          </span>
        </a>
      )}

      <div className="segmented" role="radiogroup" aria-label={t('today.location')}>
        {LOCATIONS.map((l: Location) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={settings.location === l}
            className={settings.location === l ? 'on' : ''}
            onClick={() => void updateSettings({ location: l })}
          >
            {t(`location.${l}`)}
          </button>
        ))}
      </div>

      <section className="group">
        <h2>{t('today.chooseWorkout')}</h2>
        <div className="list">
          {available.map((w) => (
            <a key={w.id} className="list-item" href={href({ name: 'start', id: w.id })}>
              <span className="list-text">
                <span className="list-title">{text(w.name, lang)}</span>
                <span className="list-sub">{duration(w.id)}</span>
              </span>
              <IconChevron className="list-chevron" />
            </a>
          ))}
        </div>
      </section>
      <p className="muted small">{t('today.stage2Note')}</p>
    </main>
  );
}
