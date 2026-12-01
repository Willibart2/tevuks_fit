import { useState } from 'react';
import { text } from '../data';
import type { DayLog, SessionRecord } from '../db/db';
import { updateDay } from '../db/days';
import { useI18n } from '../i18n/useI18n';
import { formatTime } from '../i18n';
import { parseISODate, toISODate } from '../logic/dates';
import { alcoholStats } from '../logic/series';
import { mondayOf } from '../logic/trainingWeeks';
import { workoutById } from '../player/engine';
import { Coaster } from '../components/Celebration';

/** Short marker per session type (letter + shape, never colour alone). */
export const MARK: Record<string, string> = {
  strength_a: 'K',
  strength_b: 'K',
  circuit: 'Z',
  cardio_easy: 'R',
  cardio_long: 'L',
  cardio_intervals: 'I',
};

/** Month calendar with all sessions, walks, mobility and alcohol-free days. */
export function Calendar({ sessions, days, weekStart }: { sessions: SessionRecord[]; days: Record<string, DayLog>; weekStart: string }) {
  const { t, lang, date } = useI18n();
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<string>(toISODate(today));

  const first = mondayOf(month);
  const cells: Date[] = [];
  for (let d = new Date(first); cells.length < 42; d.setDate(d.getDate() + 1)) {
    cells.push(new Date(d));
    if (cells.length >= 35 && d.getMonth() !== month.getMonth() && d.getDay() === 0) break;
  }
  const byDate = new Map<string, SessionRecord[]>();
  for (const s of sessions) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  const free = new Set(Object.values(days).filter((d) => d.alcoholFree).map((d) => d.id));
  const stats = alcoholStats(free, today, weekStart);
  const todayISO = toISODate(today);
  const sel = byDate.get(selected) ?? [];
  const selDay = days[selected];

  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const monthName = new Intl.DateTimeFormat(lang === 'lt' ? 'lt-LT' : lang === 'de' ? 'de-DE' : 'en-GB', { month: 'long', year: 'numeric' }).format(month);

  return (
    <>
      <section className="card">
        <div className="cal-head">
          <button type="button" className="pill-btn" aria-label={t('calendar.prev')} onClick={() => shift(-1)}>
            ‹
          </button>
          <h2 className="cal-title">{monthName}</h2>
          <button type="button" className="pill-btn" aria-label={t('calendar.next')} onClick={() => shift(1)}>
            ›
          </button>
        </div>
        <div className="cal-grid" role="grid" aria-label={monthName}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="cal-wd" role="columnheader">
              {t(`weekday.${i}`)}
            </span>
          ))}
          {cells.map((d) => {
            const iso = toISODate(d);
            const list = byDate.get(iso) ?? [];
            const counted = new Set(list.filter((s) => MARK[s.workoutId] && s.countsForGoal).map((s) => MARK[s.workoutId]));
            const marks = [...new Set(list.filter((s) => MARK[s.workoutId]).map((s) => MARK[s.workoutId]))];
            const walk = list.some((s) => s.workoutId === 'walk');
            const mobility = list.some((s) => s.workoutId === 'mobility') || days[iso]?.mobility;
            const label = [
              date(d, 'day'),
              ...list.filter((s) => s.workoutId !== 'walk').map((s) => text(workoutById(s.workoutId)?.name, lang)),
              walk ? t('today.walking') : '',
              free.has(iso) ? t('today.quickAlcoholFree') : '',
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                aria-label={label}
                aria-selected={selected === iso}
                className={`cal-day ${d.getMonth() !== month.getMonth() ? 'other' : ''} ${iso === todayISO ? 'today' : ''} ${selected === iso ? 'sel' : ''}`}
                onClick={() => setSelected(iso)}
              >
                <span className="cal-num">{d.getDate()}</span>
                <span className="cal-marks" aria-hidden="true">
                  {marks.map((mk) => (
                    <span key={mk} className={`cal-mark ${counted.has(mk) ? '' : 'cal-mark-partial'}`}>
                      {mk}
                    </span>
                  ))}
                </span>
                <span className="cal-icons" aria-hidden="true">
                  {walk && <span className="cal-dot" title={t('today.walking')} />}
                  {mobility && <span className="cal-dot cal-dot-ring" />}
                  {free.has(iso) && <span className="cal-glass">◇</span>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="muted small cal-legend">{t('calendar.legend')}</p>
      </section>

      <section className="card">
        <h2>{date(parseISODate(selected), 'long')}</h2>
        {sel.length === 0 && <p className="muted">{t('calendar.nothing')}</p>}
        <ul className="result-list">
          {sel.map((s) => (
            <li key={s.id}>
              <span className="result-name">
                {text(workoutById(s.workoutId)?.name, lang)}
                {s.walk ? ` · ${t('target.minutesFixed', { n: s.walk.minutes })}` : ''}
              </span>
              <span className="result-values">{formatTime(lang, s.startedAt)}</span>
            </li>
          ))}
        </ul>
        {selected <= todayISO && (
          <label className="switch-row">
            <span>{t('today.quickAlcoholFree')}</span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={!!selDay?.alcoholFree}
              onChange={(e) => void updateDay(selected, { alcoholFree: e.target.checked })}
            />
          </label>
        )}
      </section>

      <section className="card card-accent">
        <h2>{t('calendar.alcoholTitle')}</h2>
        <p>{t('calendar.alcoholStats', { week: stats.thisWeek, month: stats.thisMonth })}</p>
        {stats.streak >= 2 && <p className="big">{t('calendar.streak', { n: stats.streak })}</p>}
      </section>

      <section className="card">
        <h2>{t('calendar.coastersTitle')}</h2>
        <p className="muted">{free.size > 0 ? t('calendar.coastersText', { count: free.size }) : t('calendar.coastersEmpty')}</p>
        {free.size > 0 && (
          <div className="coaster-grid">
            {Array.from({ length: Math.min(free.size, 40) }, (_, i) => (
              <Coaster key={i} n={free.size - i} size={48} />
            ))}
            {free.size > 40 && <span className="coaster-more">+{free.size - 40}</span>}
          </div>
        )}
      </section>
    </>
  );
}
