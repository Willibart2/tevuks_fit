import { useState } from 'react';
import { plan } from '../data';
import type { Lang } from '../data/types';
import { updateSettings, requestPersistentStorage } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { LanguagePicker } from '../components/LanguagePicker';

type Step = 'language' | 'device' | 'start';

/** First start: language, main device, start date of training week 1. */
export function Onboarding() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState<Step>('language');
  const [startDate, setStartDate] = useState(plan.startDate);

  const setLang = (l: Lang) => updateSettings({ lang: l });

  const finish = async () => {
    const persisted = await requestPersistentStorage();
    await updateSettings({ startDate: startDate || plan.startDate, onboarded: true, storagePersisted: persisted });
    window.location.hash = '#/today';
  };

  return (
    <main className="screen onboarding">
      <img className="onboarding-logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={96} height={96} />
      {step === 'language' && (
        <>
          <h1>{t('onboarding.welcomeTitle')}</h1>
          <p className="lead">{t('onboarding.welcomeText')}</p>
          <h2>{t('onboarding.chooseLanguage')}</h2>
          <LanguagePicker value={lang} onChange={setLang} />
          <button className="btn btn-primary" onClick={() => setStep('device')}>
            {t('common.continue')}
          </button>
        </>
      )}
      {step === 'device' && (
        <>
          <h1>{t('onboarding.mainDeviceTitle')}</h1>
          <p className="lead">{t('onboarding.mainDeviceText')}</p>
          <div className="choice-list">
            <button
              className="btn btn-primary"
              onClick={async () => {
                await updateSettings({ isMainDevice: true });
                setStep('start');
              }}
            >
              {t('onboarding.mainDeviceYes')}
            </button>
            <button
              className="btn btn-secondary"
              onClick={async () => {
                await updateSettings({ isMainDevice: false });
                setStep('start');
              }}
            >
              {t('onboarding.mainDeviceNo')}
            </button>
          </div>
        </>
      )}
      {step === 'start' && (
        <>
          <h1>{t('onboarding.startDateTitle')}</h1>
          <p className="lead">{t('onboarding.startDateText')}</p>
          <label className="field">
            <span className="visually-hidden">{t('settings.startDate')}</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} lang={lang} />
          </label>
          <button className="btn btn-primary" onClick={finish}>
            {t('onboarding.start')}
          </button>
        </>
      )}
    </main>
  );
}
