import { useEffect, useState } from 'react';
import type { PhotoRecord } from '../db/db';
import { addPhoto, deletePhoto } from '../db/measurements';
import { useI18n } from '../i18n/useI18n';
import { shrinkPhoto } from '../lib/photo';
import { Sheet } from './Sheet';

/** Object URL for a stored photo blob (revoked on unmount). */
export function usePhotoUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function PhotoThumb({ photo, onOpen }: { photo: PhotoRecord; onOpen: () => void }) {
  const url = usePhotoUrl(photo.blob);
  const { t } = useI18n();
  return (
    <button type="button" className="photo-thumb" onClick={onOpen} aria-label={t('photo.open')}>
      {url && <img src={url} alt="" />}
    </button>
  );
}

function PhotoView({ photo, onClose, onDelete }: { photo: PhotoRecord; onClose: () => void; onDelete: () => void }) {
  const url = usePhotoUrl(photo.blob);
  const { t, date } = useI18n();
  return (
    <Sheet title={`${t('photo.title')} · ${date(new Date(`${photo.date}T12:00:00`), 'long')}`} onClose={onClose}>
      {url && <img className="photo-full" src={url} alt={t('photo.title')} />}
      <button type="button" className="link-btn danger" onClick={onDelete}>
        {t('photo.delete')}
      </button>
    </Sheet>
  );
}

/** "Add photo": opens camera or gallery; the photo is shrunk and stored on the device. */
export function PhotoAttach({
  photos,
  kind,
  date,
  sessionId,
  testId,
  label,
  readOnly,
}: {
  photos: PhotoRecord[] | undefined;
  kind: PhotoRecord['kind'];
  date: string;
  sessionId?: string;
  testId?: string;
  label?: string;
  /** Only show the photos (no "add" button). */
  readOnly?: boolean;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<PhotoRecord | null>(null);
  return (
    <div className="photo-attach">
      <div className="photo-row">
        {(photos ?? []).map((p) => (
          <PhotoThumb key={p.id} photo={p} onOpen={() => setOpen(p)} />
        ))}
        {!readOnly && (
        <label className={`photo-add ${busy ? 'busy' : ''}`}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
          <span>{busy ? t('photo.saving') : (label ?? t('photo.add'))}</span>
          <input
            type="file"
            accept="image/*"
            className="visually-hidden"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setBusy(true);
              setError(false);
              try {
                const { blob, width, height } = await shrinkPhoto(file);
                await addPhoto({ date, kind, sessionId, testId, blob, width, height });
              } catch {
                setError(true);
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        )}
      </div>
      {error && <p className="muted small">{t('photo.error')}</p>}
      {open && (
        <PhotoView
          photo={open}
          onClose={() => setOpen(null)}
          onDelete={async () => {
            await deletePhoto(open.id);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}
