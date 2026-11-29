import { useI18n } from '../i18n/useI18n';
import type { AppSettings } from '../db/db';
import { daysBetween, parseISODate } from '../logic/dates';
import { href } from '../router';

export function Today({ settings }: { settings: AppSettings }) {
  const { t, date } = useI18n();
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 11 ? 'today.greetingMorning' : hour < 18 ? 'today.greetingDay' : 'today.greetingEvening';
  const start = parseISODate(settings.startDate);
  const days = daysBetween(now, start);

  return (
    <main className="screen">
      <h1>{t(greeting)}</h1>
      <section className="card card-accent">
        {days > 0 ? (
          <>
            <p className="big">{days === 1 ? t('today.startsTomorrow') : t('today.startsIn', { count: days })}</p>
            <p className="muted">{t('today.startsOn', { date: date(start) })}</p>
          </>
        ) : days === 0 ? (
          <p className="big">{t('today.startsToday')}</p>
        ) : (
          <p className="big">{t('today.started', { date: date(start) })}</p>
        )}
      </section>
      <section className="card">
        <p>{t('today.comingSoon')}</p>
        <a className="btn btn-primary" href={href({ name: 'exercises' })}>
          {t('today.openLibrary')}
        </a>
      </section>
    </main>
  );
}
