// Tiny hash router: works on GitHub Pages without server rewrites and offline.
import { useEffect, useState } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'exercises' }
  | { name: 'exercise'; id: string }
  | { name: 'history' }
  | { name: 'settings' };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'exercises':
      return parts[1] ? { name: 'exercise', id: parts[1] } : { name: 'exercises' };
    case 'history':
      return { name: 'history' };
    case 'settings':
      return { name: 'settings' };
    default:
      return { name: 'today' };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'exercise':
      return `#/exercises/${encodeURIComponent(route.id)}`;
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
