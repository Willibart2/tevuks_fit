import { useI18n } from '../i18n/useI18n';

export function History() {
  const { t } = useI18n();
  return (
    <main className="screen">
      <h1>{t('history.title')}</h1>
      <section className="card">
        <p>{t('history.comingSoon')}</p>
      </section>
    </main>
  );
}
