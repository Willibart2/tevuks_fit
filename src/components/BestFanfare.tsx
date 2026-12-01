import { useEffect } from 'react';
import type { AppSettings } from '../db/db';
import { useExtras } from '../db/extras';
import { playCelebration } from '../lib/feedback';

/** Plays the fanfare once for a new best (after the workout, never during it). */
export function BestFanfare({ settings, sessionId }: { settings: AppSettings; sessionId: string }) {
  const extras = useExtras();
  const ready = extras !== undefined;
  useEffect(() => {
    if (!ready) return;
    const key = `best-played:${sessionId}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      /* storage blocked: play anyway */
    }
    void playCelebration({ sound: settings.sound, vibration: settings.vibration }, extras?.sound?.blob);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sessionId]);
  return null;
}
