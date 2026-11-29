import { useI18n } from '../../i18n/useI18n';

/** Top bar of the player: end, title, pause and a segmented progress bar. */
export function PlayerTop({
  title,
  progress,
  paused,
  onPause,
  onEnd,
}: {
  title: string;
  progress?: ('done' | 'current' | 'todo' | 'skipped')[];
  paused: boolean;
  onPause?: () => void;
  onEnd: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="player-top">
      <div className="player-top-row">
        <button type="button" className="pill-btn" onClick={onEnd}>
          {t('player.end')}
        </button>
        <span className="player-title">{title}</span>
        {onPause ? (
          <button type="button" className={`pill-btn ${paused ? 'pill-on' : ''}`} onClick={onPause}>
            {paused ? t('player.resume') : t('player.pause')}
          </button>
        ) : (
          <span className="pill-spacer" />
        )}
      </div>
      {progress && (
        <div className="progress-segments" aria-hidden="true">
          {progress.map((p, i) => (
            <span key={i} className={`seg seg-${p}`} />
          ))}
        </div>
      )}
    </div>
  );
}
