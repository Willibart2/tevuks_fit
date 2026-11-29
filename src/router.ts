// Tiny hash router: works on GitHub Pages without server rewrites and offline.
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'exercises' }
  | { name: 'exercise'; id: string }
  | { name: 'history' }
  | { name: 'settings' }
  | { name: 'start'; id: string }
  | { name: 'play' }
  | { name: 'summary'; id: string }
  | { name: 'backfill' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split('?')[0];
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'exercises':
      return parts[1] ? { name: 'exercise', id: parts[1] } : { name: 'exercises' };
    case 'history':
      return { name: 'history' };
    case 'settings':
      return { name: 'settings' };
    case 'start':
      return parts[1] ? { name: 'start', id: parts[1] } : { name: 'today' };
    case 'play':
      return { name: 'play' };
    case 'summary':
      return parts[1] ? { name: 'summary', id: parts[1] } : { name: 'today' };
    case 'backfill':
      return { name: 'backfill' };
    default:
      return { name: 'today' };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'exercise':
      return `#/exercises/${encodeURIComponent(route.id)}`;
    case 'start':
      return `#/start/${encodeURIComponent(route.id)}`;
    case 'summary':
      return `#/summary/${encodeURIComponent(route.id)}`;
    default:
      return `#/${route.name}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
