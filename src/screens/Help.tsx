import { plan } from '../data';
import { useI18n } from '../i18n/useI18n';
import { href } from '../router';
import { IconBack } from '../components/Icons';

const TOPICS = ['week', 'trainingWeeks', 'travel', 'progress', 'ampel'] as const;

/** "How it works": short explanations; numbers come from plan.json. */
export function Help({ topic }: { topic?: string }) {
  const { t } = useI18n();
  const p = {
    minStrength: plan.weekCompletion.minStrength,
    minOther: plan.weekCompletion.minOther,
    travelDays: plan.travelWeekMinDays,
    travelMin: plan.travelGoal.sessions[0],
    travelMax: plan.travelGoal.sessions[1],
    lightEvery: plan.lightWeekEvery,
    restartDays: plan.restart.afterDays,
    restartPct: Math.round(plan.restart.weightFactor * 100),
    quietHour: plan.quietBeforeHour,
  };
  const shown = topic && (TOPICS as readonly string[]).includes(topic) ? [topic] : [...TOPICS];
  return (
    <main className="screen">
      <a className="back-link" href={topic ? href({ name: 'help' }) : href({ name: 'settings' })}>
        <IconBack /> {topic ? t('help.title') : t('nav.settings')}
      </a>
      <h1>{t('help.title')}</h1>
      {shown.map((id) => (
        <section key={id} className="card help-card" id={`help-${id}`}>
          <h2>{t(`help.${id}Title`)}</h2>
          {t(`help.${id}Text`, p)
            .split('\n')
            .map((line) => (
              <p key={line}>{line}</p>
            ))}
        </section>
      ))}
      {topic && (
        <a className="btn btn-secondary" href={href({ name: 'help' })}>
          {t('help.all')}
        </a>
      )}
    </main>
  );
}
