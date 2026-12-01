// Tiny hash router: works on GitHub Pages without server rewrites and offline.
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'exercises' }
  | { name: 'exercise'; id: string }
  | { name: 'history'; tab?: string }
  | { name: 'settings' }
  | { name: 'start'; id: string }
  | { name: 'play' }
  | { name: 'summary'; id: string }
  | { name: 'backfill' }
  | { name: 'choose' }
  | { name: 'phases' }
  | { name: 'help'; topic?: string }
  | { name: 'measure'; kind?: string }
  | { name: 'test' }
  | { name: 'tests' }
  | { name: 'journey' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split('?')[0];
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'exercises':
      return parts[1] ? { name: 'exercise', id: parts[1] } : { name: 'exercises' };
    case 'history':
      return { name: 'history', tab: parts[1] };
    case 'measure':
      return { name: 'measure', kind: parts[1] };
    case 'test':
      return { name: 'test' };
    case 'tests':
      return { name: 'tests' };
    case 'journey':
      return { name: 'journey' };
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
    case 'choose':
      return { name: 'choose' };
    case 'phases':
      return { name: 'phases' };
    case 'help':
      return { name: 'help', topic: parts[1] };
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
    case 'help':
      return route.topic ? `#/help/${route.topic}` : '#/help';
    case 'history':
      return route.tab ? `#/history/${route.tab}` : '#/history';
    case 'measure':
      return route.kind ? `#/measure/${route.kind}` : '#/measure';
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
