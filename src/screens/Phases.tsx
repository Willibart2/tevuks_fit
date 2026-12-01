import { plan, text } from '../data';
import type { AppSettings } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { estimatedPhaseEnd } from '../logic/trainingWeeks';
import { phaseForWeek } from '../logic/week';
import { useTraining } from '../player/training';
import { href } from '../router';
import { IconBack } from '../components/Icons';

/** The phase plan with the goals of every phase and where he is now. */
export function Phases({ settings }: { settings: AppSettings }) {
  const { t, lang, date } = useI18n();
  const training = useTraining(settings);
  if (!training) return null;
  const current = phaseForWeek(plan, training.state.trainingWeek);
  const end = estimatedPhaseEnd(plan, training.state);
  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'today' })}>
        <IconBack /> {t('nav.today')}
      </a>
      <h1>{t('phases.title')}</h1>
      <p className="lead">{t('phases.lead')}</p>
      {plan.phases.map((p) => {
        const isCurrent = p.id === current.id;
        const done = p.weeks[1] !== null && p.weeks[1] < training.state.trainingWeek;
        return (
          <section key={p.id} className={`card phase-card ${isCurrent ? 'card-accent' : ''} ${done ? 'phase-done' : ''}`}>
            <p className="eyebrow">
              {p.weeks[1] === null ? t('phases.weeksFrom', { from: p.weeks[0] }) : t('phases.weeks', { from: p.weeks[0], to: p.weeks[1] })}
              {done && ` · ${t('phases.done')}`}
            </p>
            <h2>
              {t('phases.phase', { n: p.id })} · {text(p.name, lang)}
            </h2>
            <p className="muted">{text(p.focus, lang)}</p>
            <ul className="plain-list">
              {p.goals[lang].map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            {isCurrent && (
              <p className="phase-now">
                {t('phases.youAreHere', { n: training.state.trainingWeek })}
                {end && ` ${t('phases.estimatedEnd', { date: date(end, 'short') })}`}
              </p>
            )}
          </section>
        );
      })}
      <a className="btn btn-secondary" href={href({ name: 'test' })}>
        {t('phases.testNow')}
      </a>
      <a className="btn btn-secondary" href={href({ name: 'tests' })}>
        {t('tests.title')}
      </a>
      <p className="muted small">{t('phases.note')}</p>
    </main>
  );
}
