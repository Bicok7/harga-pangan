import { useEffect, useState } from 'react';

export type Route = 'ringkasan' | 'provinsi' | 'data';

// Hash routing dipilih supaya refresh di GitHub Pages tidak berakhir di halaman 404.
function parse(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split(/[?/]/)[0];
  if (path === 'provinsi' || path === 'data') return path;
  return 'ringkasan';
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parse(window.location.hash));

  useEffect(() => {
    const onChange = () => {
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export function navigate(route: Route) {
  window.location.hash = route === 'ringkasan' ? '/' : `/${route}`;
}
