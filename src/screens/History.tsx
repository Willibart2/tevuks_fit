import { useState } from 'react';
import { exerciseName, getExercise, text } from '../data';
import type { AppSettings, SessionRecord } from '../db/db';
import { deleteSession, useSession } from '../db/sessions';
import { useSessionPhotos } from '../db/measurements';
import { PhotoAttach } from '../components/PhotoAttach';
import { useI18n } from '../i18n/useI18n';
import { formatTime } from '../i18n';
import { parseISODate } from '../logic/dates';
import { groupHistory, HISTORY_FILTERS, type HistoryFilter, type HistoryWeek } from '../logic/historyGroups';
import { workoutById } from '../player/engine';
import { useTraining } from '../player/training';
import { href } from '../router';
import { IconChevron } from '../components/Icons';
import { Sheet } from '../components/Sheet';
import { Calendar } from './Calendar';
import { Curves } from './Curves';

const WEEKS_PER_PAGE = 8;

/**
 * History grouped by week (collapsible) and day; walks of one day are one
 * line. Only the latest weeks are shown at first.
 */
export function History({ settings, tab }: { settings: AppSettings; tab?: string }) {
  const { t } = useI18n();
  const training = useTraining(settings);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [openWeeks, setOpenWeeks] = useState<Record<string, boolean>>({});
  const [limit, setLimit] = useState(WEEKS_PER_PAGE);
  const [detail, setDetail] = useState<string | null>(null);
  const [walkDay, setWalkDay] = useState<SessionRecord[] | null>(null);

  if (!training) return null;
  const view = tab === 'calendar' || tab === 'curves' ? tab : 'list';
  const tabs = (
    <div className="segmented" role="tablist" aria-label={t('history.title')}>
      {(['list', 'calendar', 'curves'] as const).map((v) => (
        <a
          key={v}
          role="tab"
          aria-selected={view === v}
          className={`seg-link ${view === v ? 'on' : ''}`}
          href={href({ name: 'history', tab: v === 'list' ? undefined : v })}
        >
          {t(`history.tab.${v}`)}
        </a>
      ))}
    </div>
  );
  if (view !== 'list') {
    return (
      <main className="screen">
        <h1>{t('history.title')}</h1>
        {tabs}
        {view === 'calendar' ? (
          <Calendar sessions={training.sessions} days={training.days} weekStart={training.state.weekStart} />
        ) : (
          <Curves settings={settings} sessions={training.sessions} />
        )}
      </main>
    );
  }
  const weeks = groupHistory(training.sessions, filter);
  const results = Object.fromEntries(training.state.history.map((h) => [h.weekStart, h]));
  const isOpen = (w: string) => openWeeks[w] ?? w === training.state.weekStart;

  return (
    <main className="screen">
      <h1>{t('history.title')}</h1>
      {tabs}
      <a className="btn btn-secondary" href={href({ name: 'backfill' })}>
        {t('backfill.title')}
      </a>
      <div className="chip-row filter-row" role="radiogroup" aria-label={t('history.filterLabel')}>
        {HISTORY_FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={filter === f}
            className={`chip ${filter === f ? 'chip-selected' : ''}`}
            onClick={() => setFilter(f)}
          >
            {t(`history.filter.${f}`)}
          </button>
        ))}
      </div>
      {weeks.length === 0 && <p className="muted">{t('history.empty')}</p>}
      {weeks.slice(0, limit).map((w) => (
        <WeekBlock
          key={w.weekStart}
          week={w}
          open={isOpen(w.weekStart)}
          current={w.weekStart === training.state.weekStart}
          result={results[w.weekStart]}
          trainingWeek={w.weekStart === training.state.weekStart ? training.state.trainingWeek : results[w.weekStart]?.trainingWeek}
          onToggle={() => setOpenWeeks({ ...openWeeks, [w.weekStart]: !isOpen(w.weekStart) })}
          onOpen={setDetail}
          onWalks={setWalkDay}
        />
      ))}
      {weeks.length > limit && (
        <button type="button" className="btn btn-secondary" onClick={() => setLimit(limit + WEEKS_PER_PAGE)}>
          {t('history.more')}
        </button>
      )}
      {detail && <SessionDetail id={detail} onClose={() => setDetail(null)} />}
      {walkDay && <WalkDay walks={walkDay} onClose={() => setWalkDay(null)} />}
    </main>
  );
}

function WeekBlock({
  week,
  open,
  current,
  result,
  trainingWeek,
  onToggle,
  onOpen,
  onWalks,
}: {
  week: HistoryWeek<SessionRecord>;
  open: boolean;
  current: boolean;
  result?: { result: 'done' | 'missed' | 'travel' };
  trainingWeek?: number;
  onToggle: () => void;
  onOpen: (id: string) => void;
  onWalks: (w: SessionRecord[]) => void;
}) {
  const { t, lang, date } = useI18n();
  const start = parseISODate(week.weekStart);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const status = current ? t('history.result.running') : result ? t(`history.result.${result.result}`) : '';
  const summary = [
    week.sessionCount > 0 ? t('history.sessions', { n: week.sessionCount }) : '',
    week.walkCount > 0 ? t('history.walks', { n: week.walkCount, min: week.walkMinutes }) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section className={`week-block ${open ? 'open' : ''}`}>
      <button type="button" className="week-toggle" aria-expanded={open} onClick={onToggle}>
        <span className="list-text">
          <span className="list-title">
            {trainingWeek ? `${t('history.trainingWeek', { n: trainingWeek })} · ` : ''}
            {date(start, 'dayMonth')} – {date(end, 'dayMonth')}
          </span>
          <span className="list-sub">{[status, summary].filter(Boolean).join(' · ')}</span>
        </span>
        <IconChevron className={`list-chevron chevron-${open ? 'up' : 'down'}`} />
      </button>
      {open && (
        <div className="week-days">
          {week.days.map((d) => (
            <div key={d.date} className="history-day">
              <p className="history-day-label">{date(parseISODate(d.date), 'day')}</p>
              <div className="list">
                {d.sessions.map((s) => {
                  const w = workoutById(s.workoutId);
                  const sub = [
                    formatTime(lang, s.startedAt),
                    s.ampel === 'red' ? t('history.redDay') : t(`history.status.${s.status}`),
                    s.backfilled ? t('history.backfilled') : '',
                    !s.mainDevice ? t('history.secondDevice') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <button key={s.id} type="button" className="list-item" onClick={() => onOpen(s.id)}>
                      <span className="list-text">
                        <span className="list-title">{w ? text(w.name, lang) : s.workoutId}</span>
                        <span className="list-sub">{sub}</span>
                      </span>
                      <IconChevron className="list-chevron" />
                    </button>
                  );
                })}
                {d.walks.length > 0 && (
                  <button type="button" className="list-item" onClick={() => onWalks(d.walks)}>
                    <span className="list-text">
                      <span className="list-title">{t('history.walksRow', { n: d.walks.length, min: d.walkMinutes })}</span>
                      <span className="list-sub">
                        {d.walks
                          .map((x) => `${formatTime(lang, x.startedAt)}${x.walk?.nordic ? ` (${t('walk.nordicShort')})` : ''}`)
                          .join(' · ')}
                      </span>
                    </span>
                    <IconChevron className="list-chevron" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function WalkDay({ walks, onClose }: { walks: SessionRecord[]; onClose: () => void }) {
  const { t, lang, date } = useI18n();
  const [list, setList] = useState(walks);
  return (
    <Sheet title={t('history.walksTitle', { date: date(parseISODate(walks[0].date), 'day') })} onClose={onClose}>
      <ul className="result-list">
        {list.map((w) => (
          <li key={w.id} className="walk-line">
            <span>
              <span className="result-name">
                {formatTime(lang, w.startedAt)} · {t('target.minutesFixed', { n: w.walk?.minutes ?? 0 })}
              </span>
              {w.walk?.nordic && <span className="result-values"> · {t('walk.nordicShort')}</span>}
            </span>
            <button
              type="button"
              className="link-btn danger"
              onClick={async () => {
                await deleteSession(w.id);
                const rest = list.filter((x) => x.id !== w.id);
                if (rest.length === 0) onClose();
                else setList(rest);
              }}
            >
              {t('history.deleteShort')}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function SessionDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, lang, num } = useI18n();
  const data = useSession(id);
  const photos = useSessionPhotos(id);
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
      {photos && photos.length > 0 && <PhotoAttach photos={photos} kind="display" date={s.date} sessionId={s.id} readOnly />}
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
