import { useState } from 'react';
import { fun, text } from '../data';
import type { AppSettings } from '../db/db';
import { deleteExtra, setExtra, useExtras } from '../db/extras';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';
import { playCelebration, unlockAudio } from '../lib/feedback';
import { parseMessages } from '../logic/milestones';
import { Sheet } from '../components/Sheet';

const MAX_SOUND_BYTES = 3 * 1024 * 1024;

/** Surprises: birthday, victory song link, own sound, messages from the son. */
export function SettingsExtras({ settings }: { settings: AppSettings }) {
  const { t, num } = useI18n();
  const extras = useExtras();
  const [link, setLink] = useState(settings.victoryLink ?? '');
  const [msg, setMsg] = useState<string | null>(null);
  const messages = extras?.messages?.data as Record<string, unknown> | undefined;
  const linkOk = link === '' || /^https?:\/\/\S+$/.test(link.trim());

  return (
    <section className="card">
      <h2>{t('extras.title')}</h2>
      <p className="muted small">{t('extras.lead')}</p>

      <label className="field">
        <span>{t('extras.birthday')}</span>
        <input
          type="date"
          value={settings.birthday ? `2000-${settings.birthday}` : ''}
          onChange={(e) => void updateSettings({ birthday: e.target.value ? e.target.value.slice(5) : undefined })}
        />
      </label>

      <label className="field">
        <span>{t('extras.victoryLink')}</span>
        <input
          type="url"
          inputMode="url"
          placeholder="https://"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onBlur={() => linkOk && void updateSettings({ victoryLink: link.trim() || undefined })}
        />
      </label>
      {!linkOk && <p className="note">{t('extras.linkInvalid')}</p>}
      <p className="muted small">{t('extras.victoryHint')}</p>

      <div className="extras-row">
        <span>
          {t('extras.sound')}
          <span className="switch-sub">{extras?.sound ? t('extras.soundOwn') : t('extras.soundDefault')}</span>
        </span>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              unlockAudio();
              void playCelebration({ sound: true, vibration: settings.vibration }, extras?.sound?.blob);
            }}
          >
            {t('extras.play')}
          </button>
          <label className="btn btn-secondary file-btn">
            {t('extras.choose')}
            <input
              type="file"
              accept="audio/*"
              className="visually-hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                if (f.size > MAX_SOUND_BYTES) {
                  setMsg(t('extras.soundTooBig'));
                  return;
                }
                await setExtra('sound', { blob: f });
                setMsg(t('extras.soundSaved'));
              }}
            />
          </label>
        </div>
      </div>
      {extras?.sound && (
        <button type="button" className="link-btn danger" onClick={() => void deleteExtra('sound')}>
          {t('extras.soundRemove')}
        </button>
      )}

      <div className="extras-row">
        <span>
          {t('extras.messages')}
          <span className="switch-sub">
            {messages ? t('extras.messagesLoaded', { n: num(Object.keys(messages).length) }) : t('extras.messagesNone')}
          </span>
        </span>
        <label className="btn btn-secondary file-btn">
          {t('extras.messagesImport')}
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                await setExtra('messages', { data: parseMessages(await f.text()) });
                setMsg(t('extras.messagesSaved'));
              } catch {
                setMsg(t('extras.messagesInvalid'));
              }
            }}
          />
        </label>
      </div>
      {msg && <p className="note">{msg}</p>}
    </section>
  );
}

/** App icon + version. Five taps reveal a secret phrase. */
export function SecretLogo() {
  const { t, lang } = useI18n();
  const [taps, setTaps] = useState(0);
  const [phrase, setPhrase] = useState<string | null>(null);
  return (
    <div className="secret-logo">
      <button
        type="button"
        className="logo-btn"
        aria-label={t('settings.version', { v: __APP_VERSION__ })}
        onClick={() => {
          const n = taps + 1;
          if (n >= 5) {
            setPhrase(text(fun.phrases[Math.floor(Math.random() * fun.phrases.length)], lang));
            setTaps(0);
          } else setTaps(n);
        }}
      >
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={56} height={56} />
      </button>
      <p className="muted center">{t('settings.version', { v: __APP_VERSION__ })}</p>
      {phrase && (
        <Sheet title="🤫" onClose={() => setPhrase(null)}>
          <p className="big secret-phrase">{phrase}</p>
        </Sheet>
      )}
    </div>
  );
}
