import { useMemo, useState } from 'react';
import { exerciseName, exercises, mobilityVideos, text } from '../data';
import { EXERCISE_GROUPS, type Exercise } from '../data/types';
import { useI18n } from '../i18n/useI18n';
import { formatTarget, searchKey } from '../logic/format';
import { href } from '../router';
import { IconChevron, IconLock, IconPlay, IconSearch } from '../components/Icons';

function matches(ex: Exercise, q: string): boolean {
  if (!q) return true;
  const hay = searchKey([ex.id, ex.name.en, ex.name.de, ...(ex.variants?.flatMap((v) => [v.name.en, v.name.de]) ?? [])].join(' '));
  return q.split(' ').every((word) => hay.includes(word));
}

export function Exercises() {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState('');
  const q = searchKey(query);

  const groups = useMemo(
    () =>
      EXERCISE_GROUPS.map((group) => ({
        group,
        items: exercises
          .filter((e) => e.group === group && matches(e, q))
          // unlocked first, locked ("later") at the end of each group
          .sort((a, b) => Number(!!a.locked) - Number(!!b.locked)),
      })).filter((g) => g.items.length > 0),
    [q],
  );

  return (
    <main className="screen">
      <h1>{t('exercises.title')}</h1>
      <label className="search">
        <IconSearch />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('exercises.search')}
          aria-label={t('exercises.search')}
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      {groups.length === 0 && <p className="muted">{t('exercises.noResults')}</p>}

      {groups.map(({ group, items }) => (
        <section key={group} className="group">
          <h2>{t(`group.${group}`)}</h2>
          {group === 'mobility' && !q && (
            <div className="list">
              {mobilityVideos.map((v) => (
                <a key={v.id} className="list-item" href={v.url} target="_blank" rel="noopener noreferrer">
                  <span className="list-icon">
                    <IconPlay />
                  </span>
                  <span className="list-text">
                    <span className="list-title">{text(v.title, lang)}</span>
                    <span className="list-sub">
                      {t('exercises.minutes', { n: v.minutes })} · {t(`mobilityType.${v.type}`)}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          )}
          <div className="list">
            {items.map((ex) => (
              <a key={ex.id} className={`list-item ${ex.locked ? 'locked' : ''}`} href={href({ name: 'exercise', id: ex.id })}>
                <span className="list-text">
                  <span className="list-title">{exerciseName(ex, lang)}</span>
                  <span className="list-sub">
                    {ex.locked ? (
                      <span className="badge">
                        <IconLock /> {t('exercises.later')}
                      </span>
                    ) : (
                      formatTarget(ex, t)
                    )}
                  </span>
                </span>
                <IconChevron className="list-chevron" />
              </a>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
