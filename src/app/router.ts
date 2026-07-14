import { useSyncExternalStore } from 'react';

/** Tiny hash router: #/ , #/library , #/toy/:id , #/diagnostics */

export interface Route {
  page: 'home' | 'library' | 'toy' | 'diagnostics';
  toyId?: string;
}

function parse(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('toy/')) return { page: 'toy', toyId: h.slice(4).split('?')[0] };
  if (h === 'library') return { page: 'library' };
  if (h === 'diagnostics') return { page: 'diagnostics' };
  return { page: 'home' };
}

let current = parse();
const listeners = new Set<() => void>();

window.addEventListener('hashchange', () => {
  current = parse();
  listeners.forEach((f) => f());
});

export function useRoute(): Route {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    () => current
  );
}

export function navigate(to: string) {
  location.hash = to;
}

export const toyUrl = (id: string) => `#/toy/${id}`;
