import { useEffect, useMemo } from 'react';
import { journey, text } from '../data';
import type { AppSettings } from '../db/db';
import { useI18n } from '../i18n/useI18n';
import { playCelebration } from '../lib/feedback';
import type { Milestone } from '../logic/milestones';
import { href } from '../router';

const CONFETTI_COLORS = ['var(--accent)', 'var(--chart-2)', '#e2b93b', '#4f9d69', '#d9773f'];

/** Falling confetti, pure CSS (hidden when the phone asks for less motion). */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  const list = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: (i * 97) % 100,
        delay: ((i * 37) % 60) / 100,
        dur: 1.6 + ((i * 53) % 90) / 100,
        rot: (i * 47) % 360,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 3 === 0,
      })),
    [pieces],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {list.map((c, i) => (
        <span
          key={i}
          className={`confetti-piece ${c.round ? 'round' : ''}`}
          style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, rotate: `${c.rot}deg` }}
        />
      ))}
    </div>
  );
}

/** Basketball dropping through a hoop (week goal reached). */
function Basketball() {
  return (
    <svg className="anim-basket" viewBox="0 0 120 120" width="140" height="140" aria-hidden="true">
      <rect x="30" y="8" width="60" height="38" rx="3" fill="none" stroke="var(--muted)" strokeWidth="3" />
      <rect x="48" y="24" width="24" height="16" fill="none" stroke="var(--muted)" strokeWidth="2" />
      <g className="ball">
        <circle cx="60" cy="40" r="11" fill="#d9773f" stroke="#7a3a12" strokeWidth="1.5" />
        <path d="M49 40h22M60 29v22M52 32c5 4 5 12 0 16M68 32c-5 4-5 12 0 16" stroke="#7a3a12" strokeWidth="1.3" fill="none" />
      </g>
      <ellipse cx="60" cy="52" rx="16" ry="3.5" fill="none" stroke="var(--accent)" strokeWidth="3.5" />
      <path d="M45 53l5 18h20l5-18M50 56l6 15M70 56l-6 15M60 54v17" stroke="var(--muted)" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

/** A round beer coaster (alcohol-free days collection); pattern varies with n. */
export function Coaster({ n, size = 56 }: { n: number; size?: number }) {
  const hue = (n * 47) % 360;
  const pattern = n % 4;
  return (
    <svg className="coaster" viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
      <circle cx="30" cy="30" r="28" fill={`hsl(${hue} 55% 88%)`} stroke={`hsl(${hue} 45% 40%)`} strokeWidth="2.5" />
      <circle cx="30" cy="30" r="22" fill="none" stroke={`hsl(${hue} 45% 40%)`} strokeWidth="1" strokeDasharray={pattern === 0 ? '3 3' : undefined} />
      {pattern === 1 && <path d="M30 14l4 10h10l-8 6 3 10-9-6-9 6 3-10-8-6h10z" fill={`hsl(${hue} 45% 40%)`} />}
      {pattern === 2 && <path d="M18 30h24M30 18v24" stroke={`hsl(${hue} 45% 40%)`} strokeWidth="3" strokeLinecap="round" />}
      {pattern === 3 && <path d="M20 34c4-8 16-8 20 0M22 26h2M36 26h2" stroke={`hsl(${hue} 45% 40%)`} strokeWidth="2.5" strokeLinecap="round" fill="none" />}
      <text x="30" y={pattern === 0 ? 35 : 54} textAnchor="middle" fontSize={pattern === 0 ? 14 : 8} fontWeight="700" fill={`hsl(${hue} 45% 30%)`}>
        {n}
      </text>
    </svg>
  );
}

function Pin() {
  return (
    <svg className="anim-pin" viewBox="0 0 60 80" width="70" height="92" aria-hidden="true">
      <path d="M30 4C16 4 6 14 6 28c0 18 24 46 24 46s24-28 24-46C54 14 44 4 30 4z" fill="var(--accent)" />
      <circle cx="30" cy="28" r="9" fill="var(--surface)" />
    </svg>
  );
}

export function Celebration({
  milestone,
  settings,
  message,
  sound,
  onNext,
  last,
}: {
  milestone: Milestone;
  settings: AppSettings;
  message?: string;
  sound?: Blob;
  onNext: () => void;
  last: boolean;
}) {
  const { t, lang } = useI18n();
  useEffect(() => {
    void playCelebration({ sound: settings.sound, vibration: settings.vibration }, sound);
    // Once per milestone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [milestone.id]);

  const stop = milestone.city ? journey.stops.find((s) => s.id === milestone.city) : undefined;
  const title = (() => {
    switch (milestone.kind) {
      case 'sessions':
        return milestone.n === 1 ? t('celebrate.firstSession') : t('celebrate.sessions', { n: milestone.n ?? 0 });
      case 'phase':
        return t('celebrate.phase', { n: milestone.n ?? 0 });
      case 'weight10':
        return t('celebrate.weight10');
      case 'city':
        return milestone.city === 'vilnius' ? t('celebrate.lap', { n: milestone.n ?? 1 }) : t('celebrate.city', { city: stop?.name ?? '' });
      case 'coasters':
        return t('celebrate.coasters', { n: milestone.n ?? 0 });
      case 'week':
        return t('celebrate.week');
      case 'birthday':
        return t('celebrate.birthday');
      case 'anniversary':
        return t('celebrate.anniversary', { count: milestone.n ?? 1 });
    }
  })();
  const sub = milestone.kind === 'city' && stop ? text(stop.fact, lang) : t(`celebrate.sub.${milestone.kind}`);
  const link = milestone.big && settings.victoryLink && /^https?:\/\//.test(settings.victoryLink) ? settings.victoryLink : undefined;

  return (
    <div className="celebration-backdrop" role="dialog" aria-modal="true" aria-labelledby="celebration-title">
      {milestone.kind !== 'week' && milestone.kind !== 'city' && <Confetti />}
      <div className="celebration card">
        <div className="celebration-art">
          {milestone.kind === 'week' ? (
            <Basketball />
          ) : milestone.kind === 'city' ? (
            <Pin />
          ) : milestone.kind === 'coasters' ? (
            <Coaster n={milestone.n ?? 7} size={96} />
          ) : (
            <span className="celebration-trophy" aria-hidden="true">
              {milestone.kind === 'birthday' ? '🎂' : milestone.kind === 'anniversary' ? '🎉' : '🏆'}
            </span>
          )}
        </div>
        <h2 id="celebration-title" className="celebration-title">
          {title}
        </h2>
        <p className="lead">{sub}</p>
        {message && (
          <blockquote className="son-message">
            <span className="son-label">{t('celebrate.messageFrom')}</span>
            {message}
          </blockquote>
        )}
        {link && (
          <a className="btn btn-secondary" href={link} target="_blank" rel="noopener noreferrer">
            {t('celebrate.victorySong')}
          </a>
        )}
        {milestone.kind === 'city' && (
          <a className="btn btn-secondary" href={href({ name: 'journey' })} onClick={onNext}>
            {t('celebrate.toMap')}
          </a>
        )}
        <button type="button" className="btn btn-primary btn-xl" onClick={onNext} autoFocus>
          {last ? t('celebrate.close') : t('celebrate.next')}
        </button>
      </div>
    </div>
  );
}
