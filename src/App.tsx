import { useEffect } from 'react';
import { useSettings, updateSettings, requestPersistentStorage } from './db/settings';
import { useActive } from './db/sessions';
import { signalClick, unlockAudio } from './lib/feedback';
import { href } from './router';
import { workoutById, type Active } from './player/engine';
import { text } from './data';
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
import { WorkoutStart } from './screens/WorkoutStart';
import { Play } from './screens/play/Play';
import { Summary } from './screens/Summary';
import { Backfill } from './screens/Backfill';
import { Choose } from './screens/Choose';
import { Phases } from './screens/Phases';
import { Help } from './screens/Help';
import { Measure } from './screens/Measure';
import { TestScreen } from './screens/TestScreen';
import { Tests } from './screens/Tests';
import { Journey } from './screens/Journey';
import { updateDay } from './db/days';
import { db } from './db/db';
import { toISODate } from './logic/dates';
import type { AppSettings } from './db/db';

export function App() {
  const settings = useSettings();

  useEffect(() => {
    if (settings) document.documentElement.lang = settings.lang;
  }, [settings?.lang]);

  // Appearance: light (default), dark or like the phone.
  useEffect(() => {
    const theme = settings?.theme ?? 'light';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    meta?.setAttribute('content', dark ? '#171310' : '#FBF7F2');
  }, [settings?.theme]);

  // Soft click on important buttons (only with sound on).
  useEffect(() => {
    if (!settings?.sound && !settings?.vibration) return;
    const prefs = { sound: !!settings?.sound, vibration: false };
    const onDown = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest('.btn, .step-btn, .segmented-2 button, .pill-btn, .tile-button, .chip');
      if (!el) return;
      unlockAudio();
      signalClick(prefs);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [settings?.sound, settings?.vibration]);

  // Remember where he is today (for travel weeks), once per day the app is opened.
  useEffect(() => {
    if (!settings?.onboarded) return;
    const today = toISODate(new Date());
    void db.dayLog.get(today).then((d) => {
      if (!d?.location) void updateDay(today, { location: settings.location });
    });
  }, [settings?.onboarded, settings?.location]);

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
  const { t, lang } = useI18n();
  const route = useRoute();
  const { data: running } = useActive<Active>();
  const inWorkout = route.name === 'play';
  return (
    <div className={`shell ${inWorkout ? 'shell-player' : ''}`}>
      {!settings.isMainDevice && (
        <div className="banner banner-warn" role="note">
          {t('banner.secondDevice')}
        </div>
      )}
      {running && route.name !== 'play' && (
        <a className="banner banner-running" href={href({ name: 'play' })}>
          <span>{t('banner.running', { name: text(workoutById(running.workoutId)?.name, lang) })}</span>
          <span className="btn btn-small">{t('today.resume')}</span>
        </a>
      )}
      {route.name === 'today' && <Today settings={settings} />}
      {route.name === 'exercises' && <Exercises />}
      {route.name === 'exercise' && <ExerciseDetail id={route.id} />}
      {route.name === 'history' && <History settings={settings} tab={route.tab} />}
      {route.name === 'settings' && <Settings settings={settings} />}
      {route.name === 'start' && <WorkoutStart workoutId={route.id} settings={settings} />}
      {route.name === 'play' && <Play settings={settings} />}
      {route.name === 'summary' && <Summary id={route.id} settings={settings} />}
      {route.name === 'backfill' && <Backfill settings={settings} />}
      {route.name === 'choose' && <Choose settings={settings} />}
      {route.name === 'phases' && <Phases settings={settings} />}
      {route.name === 'help' && <Help topic={route.topic} />}
      {route.name === 'measure' && <Measure settings={settings} kind={route.kind} />}
      {route.name === 'test' && <TestScreen settings={settings} />}
      {route.name === 'tests' && <Tests />}
      {route.name === 'journey' && <Journey />}
      {!inWorkout && <BottomNav current={route} />}
    </div>
  );
}
