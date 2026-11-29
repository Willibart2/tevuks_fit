import { exerciseCues, exerciseName, getExercise, text } from '../data';
import { useI18n } from '../i18n/useI18n';
import { formatTarget } from '../logic/format';
import { href } from '../router';
import { IconBack, IconChevron, IconLock } from '../components/Icons';
import { VideoButtons } from '../components/VideoButtons';

export function ExerciseDetail({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const ex = getExercise(id);

  if (!ex) {
    return (
      <main className="screen">
        <a className="back-link" href={href({ name: 'exercises' })}>
          <IconBack /> {t('common.back')}
        </a>
        <p>{t('exercises.noResults')}</p>
      </main>
    );
  }

  const cues = exerciseCues(ex, lang);
  const alternatives = ex.alternatives.map(getExercise).filter((x) => x !== undefined);

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'exercises' })}>
        <IconBack /> {t('nav.exercises')}
      </a>
      <p className="eyebrow">{t(`group.${ex.group}`)}</p>
      <h1>{exerciseName(ex, lang)}</h1>
      {ex.locked && (
        <p className="badge badge-block">
          <IconLock /> {t('exercises.lockedHint')}
        </p>
      )}

      <div className="facts">
        <span className="fact">{formatTarget(ex, t)}</span>
        {ex.restSec ? <span className="fact">{t('exercises.rest', { sec: ex.restSec })}</span> : null}
        {ex.tempo ? (
          <span className="fact" title={t('exercises.tempoHint')}>
            {t('exercises.tempo', { tempo: ex.tempo })}
          </span>
        ) : null}
      </div>

      <VideoButtons videos={ex.videos} />

      <section className="card">
        <h2>{t('exercises.technique')}</h2>
        <ul className="cues">
          {cues.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        {ex.note && <p className="muted">{text(ex.note, lang)}</p>}
      </section>

      {ex.variants && ex.variants.length > 0 && (
        <section className="card">
          <h2>{t('exercises.variants')}</h2>
          <ol className="variants">
            {ex.variants.map((v) => (
              <li key={v.id}>{exerciseName(v, lang)}</li>
            ))}
          </ol>
        </section>
      )}

      <section className="card">
        <h2>{t('exercises.equipment')}</h2>
        {ex.equipment.length === 0 && !ex.optionalEquipment?.length ? (
          <p>{t('exercises.noEquipment')}</p>
        ) : (
          <p>
            {[
              ...ex.equipment.map((e) => t(`equipment.${e}`)),
              ...(ex.optionalEquipment ?? []).map((e) => `${t(`equipment.${e}`)} (${t('exercises.optional')})`),
            ].join(' · ')}
          </p>
        )}
      </section>

      <section className="card">
        <h2>{t('exercises.performance')}</h2>
        <p className="muted">{t('exercises.noEntries')}</p>
      </section>

      {alternatives.length > 0 && (
        <section className="group">
          <h2>{t('exercises.alternatives')}</h2>
          <div className="list">
            {alternatives.map((alt) => (
              <a key={alt.id} className="list-item" href={href({ name: 'exercise', id: alt.id })}>
                <span className="list-text">
                  <span className="list-title">{exerciseName(alt, lang)}</span>
                </span>
                <IconChevron className="list-chevron" />
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
