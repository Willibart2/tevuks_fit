import { useI18n } from '../i18n/useI18n';
import { href, type Route } from '../router';
import { IconChart, IconDumbbell, IconSettings, IconToday } from './Icons';

const ITEMS = [
  { route: { name: 'today' } as Route, key: 'nav.today', Icon: IconToday, match: ['today', 'start', 'summary', 'choose', 'phases', 'test'] },
  { route: { name: 'exercises' } as Route, key: 'nav.exercises', Icon: IconDumbbell, match: ['exercises', 'exercise'] },
  { route: { name: 'history' } as Route, key: 'nav.history', Icon: IconChart, match: ['history', 'backfill', 'measure'] },
  { route: { name: 'settings' } as Route, key: 'nav.settings', Icon: IconSettings, match: ['settings', 'help'] },
];

export function BottomNav({ current }: { current: Route }) {
  const { t } = useI18n();
  return (
    <nav className="bottom-nav" aria-label="Navigation">
      {ITEMS.map(({ route, key, Icon, match }) => {
        const active = match.includes(current.name);
        return (
          <a key={key} href={href(route)} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
            <Icon />
            <span>{t(key)}</span>
          </a>
        );
      })}
    </nav>
  );
}
