import { journey, text } from '../data';
import { useI18n } from '../i18n/useI18n';
import { journeyPosition, totalRowMeters } from '../logic/milestones';
import { useSessions } from '../db/sessions';
import { href } from '../router';
import { IconBack } from '../components/Icons';

const W = 340;
const PAD = 26;
const LON: [number, number] = [20.9, 25.8];
const LAT: [number, number] = [54.5, 56.1];
const K = Math.cos((55.3 * Math.PI) / 180);
const H = Math.round(((LAT[1] - LAT[0]) / ((LON[1] - LON[0]) * K)) * (W - 2 * PAD) + 2 * PAD);
const px = (lon: number) => PAD + ((lon - LON[0]) / (LON[1] - LON[0])) * (W - 2 * PAD);
const py = (lat: number) => PAD + (1 - (lat - LAT[0]) / (LAT[1] - LAT[0])) * (H - 2 * PAD);

/** Rowing meters as a journey through Lithuania (SPEC Easter Eggs). */
export function Journey() {
  const { t, lang, num } = useI18n();
  const sessions = useSessions();
  if (!sessions) return null;
  const meters = totalRowMeters(sessions);
  const pos = journeyPosition(journey, meters);
  const stops = journey.stops;
  const loop = [...stops, stops[0]];
  const kmOf = (i: number) => (i === stops.length ? journey.loopKm : stops[i].km);

  // Current point between the last and the next stop.
  const li = stops.indexOf(pos.last);
  const next = loop[li + 1];
  const f = Math.min(1, Math.max(0, (pos.inLap - pos.last.km) / Math.max(1, kmOf(li + 1) - pos.last.km)));
  const cx = px(pos.last.lon + (next.lon - pos.last.lon) * f);
  const cy = py(pos.last.lat + (next.lat - pos.last.lat) * f);
  const done = [...loop.slice(0, li + 1).map((s) => `${px(s.lon)},${py(s.lat)}`), `${cx},${cy}`].join(' ');

  return (
    <main className="screen">
      <a className="back-link" href={href({ name: 'history', tab: 'curves' })}>
        <IconBack /> {t('nav.history')}
      </a>
      <h1>{t('journey.title')}</h1>
      <p className="lead">{t('journey.lead')}</p>

      <section className="card journey-card">
        <p className="journey-total">
          <span className="big">{num(Math.floor(pos.km))} km</span>
          {pos.lap > 0 && <span className="muted"> · {t('journey.laps', { count: pos.lap })}</span>}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} className="journey-map" role="img" aria-label={t('journey.mapLabel', { city: pos.last.name, next: pos.next.name })}>
          <polyline points={loop.map((s) => `${px(s.lon)},${py(s.lat)}`).join(' ')} className="journey-route" />
          <polyline points={done} className="journey-done" />
          {stops.map((s) => {
            const reached = s.km <= pos.inLap || pos.lap > 0;
            const left = s.lon < 22;
            return (
              <g key={s.id}>
                <circle cx={px(s.lon)} cy={py(s.lat)} r={s.big ? 6 : 4.5} className={reached ? 'journey-stop on' : 'journey-stop'} />
                <text
                  x={px(s.lon) + (left ? 9 : 0)}
                  y={py(s.lat) + (left ? 4 : s.id === 'trakai' || s.id === 'raseiniai' ? 17 : -10)}
                  textAnchor={left ? 'start' : 'middle'}
                  className="journey-label"
                >
                  {s.name}
                </text>
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r="8" className="journey-me" />
        </svg>
        <p>
          {t('journey.next', { km: num(Math.max(0, Math.ceil(pos.toNextKm))), city: pos.next.name })}
        </p>
      </section>

      <ul className="result-list journey-list">
        {stops.slice(1).map((s) => {
          const reached = s.km <= pos.inLap || pos.lap > 0;
          return (
            <li key={s.id} className={reached ? 'reached' : ''}>
              <span className="result-name">
                {reached ? '✓ ' : ''}
                {s.name} · {num(s.km)} km
              </span>
              <span className="result-values">{text(s.fact, lang)}</span>
            </li>
          );
        })}
        <li className={pos.lap > 0 ? 'reached' : ''}>
          <span className="result-name">
            {pos.lap > 0 ? '✓ ' : ''}
            {stops[0].name} · {num(journey.loopKm)} km
          </span>
          <span className="result-values">{t('journey.home')}</span>
        </li>
      </ul>
      <p className="muted small">{t('journey.note')}</p>
    </main>
  );
}
