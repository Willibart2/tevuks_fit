import { useLiveQuery } from 'dexie-react-hooks';
import { plan, text } from '../data';
import type { Measurement, PhotoRecord, TestRecord } from '../db/db';
import { db } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { parseISODate } from '../logic/dates';
import { formatClock } from '../logic/timer';
import { href } from '../router';
import { IconBack } from '../components/Icons';
import { PhotoAttach } from '../components/PhotoAttach';
import { STEP_KINDS } from './TestScreen';

const KIND_ORDER = Object.values(STEP_KINDS).flat();

/** All earlier 4-week tests with their values and photos, plus every posture and display photo. */
export function Tests() {
  const { t } = useI18n();
  const data = useLiveQuery(async () => {
    const [tests, measurements, photos] = await Promise.all([db.tests.toArray(), db.measurements.toArray(), db.photos.toArray()]);
    return {
      tests: tests.sort((a, b) => b.date.localeCompare(a.date)),
      measurements,
      photos: photos.sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, []);
  if (!data) return null;
  const posture = data.photos.filter((p) => p.kind === 'posture');
  const display = data.photos.filter((p) => p.kind === 'display');

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'history', tab: 'curves' })}>
        <IconBack /> {t('nav.history')}
      </a>
      <h1>{t('tests.title')}</h1>
      <a className="btn btn-primary" href={href({ name: 'test' })}>
        {t('phases.testNow')}
      </a>

      <h2>{t('tests.tests')}</h2>
      {data.tests.length === 0 && <p className="muted">{t('tests.noTests')}</p>}
      {data.tests.map((test) => (
        <TestCard
          key={test.id}
          test={test}
          values={data.measurements.filter((m) => m.testId === test.id)}
          photos={data.photos.filter((p) => p.testId === test.id)}
        />
      ))}

      <h2>{t('tests.posture')}</h2>
      {posture.length === 0 ? <p className="muted">{t('tests.noPhotos')}</p> : <PhotoGroups photos={posture} />}
      <a className="btn btn-secondary" href={href({ name: 'measure', kind: 'posture' })}>
        {t('measure.addPosture')}
      </a>

      <h2>{t('tests.display')}</h2>
      {display.length === 0 ? <p className="muted">{t('tests.noPhotos')}</p> : <PhotoGroups photos={display} />}
    </main>
  );
}

function TestCard({ test, values, photos }: { test: TestRecord; values: Measurement[]; photos: PhotoRecord[] }) {
  const { t, lang, num, date } = useI18n();
  const phase = plan.phases.find((p) => p.id === test.phaseId);
  const sorted = [...values].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  return (
    <section className="card">
      <h3>{date(parseISODate(test.date), 'long')}</h3>
      <p className="muted small">
        {[t('history.trainingWeek', { n: test.trainingWeek }), phase ? text(phase.name, lang) : '', test.completedAt ? '' : t('tests.unfinished')]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {sorted.length > 0 ? (
        <ul className="result-list">
          {sorted.map((m) => (
            <li key={m.id}>
              <span className="result-name">{t(`measure.kind.${m.kind}`)}</span>
              <span className="result-values">
                {m.kind === 'row2000Sec' ? formatClock(m.value * 1000) : `${num(m.value, 1)} ${t(`measure.unit.${m.kind}`)}`}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('tests.noValues')}</p>
      )}
      {photos.length > 0 && <PhotoAttach photos={photos} kind="posture" date={test.date} readOnly />}
    </section>
  );
}

/** Photos grouped by day, newest first. */
function PhotoGroups({ photos }: { photos: PhotoRecord[] }) {
  const { date } = useI18n();
  const days = [...new Set(photos.map((p) => p.date))];
  return (
    <>
      {days.map((d) => (
        <div key={d} className="history-day">
          <p className="history-day-label">{date(parseISODate(d), 'day')}</p>
          <PhotoAttach photos={photos.filter((p) => p.date === d)} kind={photos[0].kind} date={d} readOnly />
        </div>
      ))}
    </>
  );
}
