import { useState } from 'react';
import { exerciseName, getExercise, text } from '../data';
import { deleteSession, useSession, useSessions } from '../db/sessions';
import { useI18n } from '../i18n/useI18n';
import { locale } from '../i18n';
import { parseISODate } from '../logic/dates';
import { workoutById } from '../player/engine';
import { href } from '../router';
import { IconChevron } from '../components/Icons';
import { Sheet } from '../components/Sheet';

export function History() {
  const { t, lang, date } = useI18n();
  const sessions = useSessions();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <main className="screen">
      <h1>{t('history.title')}</h1>
      <a className="btn btn-secondary" href={href({ name: 'backfill' })}>
        {t('backfill.title')}
      </a>
      <p className="muted small history-note">{t('history.comingSoon')}</p>
      {sessions && sessions.length === 0 && <p className="muted">{t('history.empty')}</p>}
      {sessions && sessions.length > 0 && (
        <div className="list">
          {sessions.map((s) => {
            const w = workoutById(s.workoutId);
            const sub = [
              `${date(parseISODate(s.date), 'short')}, ${new Date(s.startedAt).toLocaleTimeString(locale(lang), { hour: '2-digit', minute: '2-digit' })}`,
              s.walk ? t('target.minutesFixed', { n: s.walk.minutes }) + (s.walk.nordic ? ` · ${t('walk.nordicShort')}` : '') : t(`history.status.${s.status}`),
              s.backfilled ? t('history.backfilled') : '',
              !s.mainDevice ? t('history.secondDevice') : '',
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <button key={s.id} type="button" className="list-item" onClick={() => setOpen(s.id)}>
                <span className="list-text">
                  <span className="list-title">{w ? text(w.name, lang) : s.workoutId}</span>
                  <span className="list-sub">{sub}</span>
                </span>
                <IconChevron className="list-chevron" />
              </button>
            );
          })}
        </div>
      )}
      {open && <SessionDetail id={open} onClose={() => setOpen(null)} />}
    </main>
  );
}

function SessionDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, lang, num } = useI18n();
  const data = useSession(id);
  const [confirm, setConfirm] = useState(false);
  if (!data?.session) return null;
  const s = data.session;
  const w = workoutById(s.workoutId);
  const byEx = new Map<string, typeof data.sets>();
  for (const x of data.sets) byEx.set(x.exerciseId, [...(byEx.get(x.exerciseId) ?? []), x]);
  return (
    <Sheet title={w ? text(w.name, lang) : ''} onClose={onClose}>
      <ul className="result-list">
        {[...byEx.entries()].map(([exId, list]) => (
          <li key={exId}>
            <span className="result-name">{exerciseName(getExercise(exId)!, lang)}</span>
            <span className="result-values">
              {list.map((x) => `${x.reps ?? x.seconds ?? x.meters ?? '–'}${x.weightKg !== undefined ? ` × ${num(x.weightKg)} kg` : ''}`).join(' · ')}
            </span>
          </li>
        ))}
        {s.cardio && (
          <li>
            <span className="result-name">{t('summary.cardioValues')}</span>
            <span className="result-values">
              {[
                s.cardio.actualMin ? t('target.minutesFixed', { n: s.cardio.actualMin }) : '',
                s.cardio.meters ? `${num(s.cardio.meters)} m` : '',
                s.cardio.avgHr ? `♥ ${s.cardio.avgHr}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </li>
        )}
        {s.effort && (
          <li>
            <span className="result-name">{t('summary.effort')}</span>
            <span className="result-values">{s.effort}/10</span>
          </li>
        )}
        {s.note && (
          <li>
            <span className="result-name">{t('summary.note')}</span>
            <span className="result-values">{s.note}</span>
          </li>
        )}
      </ul>
      {confirm ? (
        <div className="choice-list">
          <p>{t('history.deleteConfirm')}</p>
          <button
            type="button"
            className="btn btn-secondary danger"
            onClick={async () => {
              await deleteSession(id);
              onClose();
            }}
          >
            {t('history.delete')}
          </button>
        </div>
      ) : (
        <button type="button" className="link-btn danger" onClick={() => setConfirm(true)}>
          {t('history.delete')}
        </button>
      )}
    </Sheet>
  );
}
