import { useEffect } from 'react';
import { useSettings, updateSettings, requestPersistentStorage } from './db/settings';
import { I18nProvider, useI18n } from './i18n/useI18n';
import { useRoute } from './router';
import { BottomNav } from './components/BottomNav';
import { UpdateBanner } from './components/UpdateBanner';
import { Onboarding } from './screens/Onboarding';
import { Today } from './screens/Today';
import { Exercises } from './screens/Exercises';
import { ExerciseDetail } from './screens/ExerciseDetail';
import { History } from './screens/History';
import { Settings } from './screens/Settings';
import type { AppSettings } from './db/db';

export function App() {
  const settings = useSettings();

  useEffect(() => {
    if (settings) document.documentElement.lang = settings.lang;
  }, [settings?.lang]);

  // Re-check storage protection: some browsers grant it only after installing the app.
  useEffect(() => {
    if (settings?.onboarded && !settings.storagePersisted) {
      void (async () => {
        if (await requestPersistentStorage()) await updateSettings({ storagePersisted: true });
      })();
    }
  }, [settings?.onboarded, settings?.storagePersisted]);

  if (!settings) return <div className="splash" aria-busy="true" />;

  return (
    <I18nProvider lang={settings.lang}>
      <UpdateBanner />
      {settings.onboarded ? <Shell settings={settings} /> : <Onboarding />}
    </I18nProvider>
  );
}

function Shell({ settings }: { settings: AppSettings }) {
  const { t } = useI18n();
  const route = useRoute();
  return (
    <div className="shell">
      {!settings.isMainDevice && (
        <div className="banner banner-warn" role="note">
          {t('banner.secondDevice')}
        </div>
      )}
      {route.name === 'today' && <Today settings={settings} />}
      {route.name === 'exercises' && <Exercises />}
      {route.name === 'exercise' && <ExerciseDetail id={route.id} />}
      {route.name === 'history' && <History />}
      {route.name === 'settings' && <Settings settings={settings} />}
      <BottomNav current={route} />
    </div>
  );
}
