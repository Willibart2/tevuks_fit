import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useI18n } from '../i18n/useI18n';

/** Shows "Update available" with a reload button when a new version is deployed. */
export function UpdateBanner() {
  const { t } = useI18n();
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Look for a new version whenever the app comes back to the foreground, and hourly.
      const check = () => {
        if (navigator.onLine) registration.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const id = setTimeout(() => setOfflineReady(false), 6000);
    return () => clearTimeout(id);
  }, [offlineReady, setOfflineReady]);

  if (needRefresh) {
    return (
      <div className="banner banner-update" role="status">
        <span>{t('banner.update')}</span>
        <button className="btn btn-small" onClick={() => updateServiceWorker(true)}>
          {t('banner.reload')}
        </button>
      </div>
    );
  }
  if (offlineReady) {
    return (
      <div className="banner banner-info" role="status">
        <span>{t('banner.offlineReady')}</span>
      </div>
    );
  }
  return null;
}
