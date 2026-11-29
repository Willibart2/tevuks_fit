import type { AppSettings } from '../db/db';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { LanguagePicker } from '../components/LanguagePicker';

export function Settings({ settings }: { settings: AppSettings }) {
  const { t, lang } = useI18n();
  return (
    <main className="screen">
      <h1>{t('settings.title')}</h1>

      <section className="card">
        <h2>{t('settings.language')}</h2>
        <LanguagePicker value={settings.lang} onChange={(l) => updateSettings({ lang: l })} />
      </section>

      <section className="card">
        <h2>{t('settings.mainDevice')}</h2>
        <p className="muted">{t('settings.mainDeviceHint')}</p>
        <label className="switch-row">
          <span>{t('settings.isMainDevice')}</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={settings.isMainDevice}
            onChange={(e) => updateSettings({ isMainDevice: e.target.checked })}
          />
        </label>
      </section>

      <section className="card">
        <h2>{t('settings.startDate')}</h2>
        <label className="field">
          <span className="visually-hidden">{t('settings.startDate')}</span>
          <input
            type="date"
            value={settings.startDate}
            lang={lang}
            onChange={(e) => e.target.value && updateSettings({ startDate: e.target.value })}
          />
        </label>
      </section>

      <section className="card">
        <h2>{t('settings.storage')}</h2>
        <p>{settings.storagePersisted ? t('settings.storagePersisted') : t('settings.storageNotPersisted')}</p>
        <p className="muted">{t('settings.privacy')}</p>
      </section>

      <p className="muted center">{t('settings.version', { v: __APP_VERSION__ })}</p>
    </main>
  );
}
