import { isRealVideoUrl, text } from '../data';
import type { Video } from '../data/types';
import { useI18n } from '../i18n/useI18n';
import { IconPlay } from './Icons';

/** One big "Video" button, or "Video 1 / 2 / 3" when there are several. Hidden without real links. */
export function VideoButtons({ videos, compact = false }: { videos: Video[]; compact?: boolean }) {
  const { t, lang } = useI18n();
  const real = videos.filter((v) => isRealVideoUrl(v.url));
  if (real.length === 0) return null;
  return (
    <div className={`video-buttons ${compact ? 'video-buttons-compact' : ''}`}>
      {real.map((v, i) => {
        const label = v.label ? text(v.label, lang) : real.length === 1 ? t('exercises.videoSingle') : t('exercises.video', { n: i + 1 });
        return (
          <a
            key={v.url}
            className="btn btn-video"
            href={v.url}
            target="_blank"
            rel="noopener noreferrer"
            title={t('exercises.opensYoutube')}
          >
            <IconPlay />
            <span>{label}</span>
          </a>
        );
      })}
    </div>
  );
}
