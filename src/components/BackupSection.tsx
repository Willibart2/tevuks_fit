import { useState } from 'react';
import type { AppSettings } from '../db/db';
import { backupFileName, exportBackup, importBackup, parseBackup, summarizeBackup, type BackupFile } from '../db/backup';
import { updateSettings } from '../db/settings';
import { useI18n } from '../i18n/useI18n';

/** Builds the backup file and hands it to the phone: share sheet if possible, else a download. */
export async function saveBackupFile(share: boolean): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const data = await exportBackup(undefined, __APP_VERSION__);
  const name = backupFileName();
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  if (share) {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        await updateSettings({ lastBackupAt: Date.now() });
        return 'shared';
      } catch {
        return 'cancelled';
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await updateSettings({ lastBackupAt: Date.now() });
  return 'downloaded';
}

export const canShareFiles = () => {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'x.json', { type: 'application/json' })] });
  } catch {
    return false;
  }
};

export function BackupSection({ settings }: { settings: AppSettings }) {
  const { t, date, num } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const share = canShareFiles();

  const doExport = async (viaShare: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await saveBackupFile(viaShare);
      if (r !== 'cancelled') setMsg(t(r === 'shared' ? 'backup.shared' : 'backup.downloaded'));
    } catch {
      setMsg(t('backup.error'));
    } finally {
      setBusy(false);
    }
  };

  const summary = pending ? summarizeBackup(pending) : null;
  return (
    <section className="card" id="backup">
      <h2>{t('backup.title')}</h2>
      <p className="muted">{t('backup.lead')}</p>
      <p className="small">
        {settings.lastBackupAt ? t('backup.last', { date: date(new Date(settings.lastBackupAt), 'long') }) : t('backup.never')}
      </p>
      <div className="choice-list">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void doExport(share)}>
          {share ? t('backup.share') : t('backup.save')}
        </button>
        {share && (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void doExport(false)}>
            {t('backup.save')}
          </button>
        )}
        <label className="btn btn-secondary file-btn">
          {t('backup.import')}
          <input
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setMsg(null);
              try {
                setPending(parseBackup(await f.text()));
              } catch (err) {
                setMsg(t(`backup.err.${(err as Error).message}`));
              }
            }}
          />
        </label>
      </div>
      {msg && <p className="note">{msg}</p>}
      {pending && summary && (
        <div className="card card-accent">
          <p className="big">{t('backup.confirmTitle')}</p>
          <p>
            {t('backup.contains', {
              date: date(new Date(summary.exportedAt), 'long'),
              sessions: num(summary.sessions),
              photos: num(summary.photos),
              measurements: num(summary.measurements),
            })}
          </p>
          <p className="note">{t('backup.replaceWarning')}</p>
          <div className="choice-list">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await importBackup(pending);
                  window.location.hash = '#/today';
                  window.location.reload();
                } catch {
                  setMsg(t('backup.error'));
                  setBusy(false);
                }
              }}
            >
              {t('backup.importConfirm')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setPending(null)}>
              {t('backup.cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
