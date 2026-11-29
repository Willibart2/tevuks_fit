import { text, workouts } from '../data';
import type { AppSettings } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { useTraining } from '../player/training';
import { href } from '../router';
import { IconBack, IconChevron } from '../components/Icons';
import { durationText } from './Today';

/** "Choose another session": all sessions possible at the current location. */
export function Choose({ settings }: { settings: AppSettings }) {
  const { t, lang } = useI18n();
  const training = useTraining(settings);
  if (!training) return null;
  const here = workouts.filter((w) => w.locations.includes(settings.location));
  const elsewhere = workouts.filter((w) => !w.locations.includes(settings.location));
  const row = (id: string) => {
    const w = workouts.find((x) => x.id === id)!;
    return (
      <a key={w.id} className="list-item" href={href({ name: 'start', id: w.id })}>
        <span className="list-text">
          <span className="list-title">{text(w.name, lang)}</span>
          <span className="list-sub">{durationText(w.id, settings, training, t)}</span>
        </span>
        <IconChevron className="list-chevron" />
      </a>
    );
  };
  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <h1>{t('today.otherSession')}</h1>
      <p className="muted">{t('choose.at', { place: t(`location.${settings.location}`) })}</p>
      <div className="list">{here.map((w) => row(w.id))}</div>
      {elsewhere.length > 0 && (
        <section className="group">
          <h2>{t('choose.elsewhere')}</h2>
          <div className="list">{elsewhere.map((w) => row(w.id))}</div>
        </section>
      )}
      <a className="btn btn-secondary" href={href({ name: 'backfill' })}>
        {t('backfill.title')}
      </a>
    </main>
  );
}
