import { useSyncExternalStore } from 'react';

// Hash routes: WeChat signs JSSDK calls against the URL without its hash, so the entry URL must stay the same.

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', emit);
  window.addEventListener('hashchange', emit);
}

const current = () => (typeof window === 'undefined' ? '/' : window.location.hash.slice(1) || '/');

/** Kept in history.state: the page this entry was opened from. Absent on the page people arrived on. */
const cameFrom = () => (history.state as { from?: string } | null)?.from;

export function navigate(path: string, { replace = false } = {}) {
  if (path === current()) return;
  if (replace) history.replaceState(history.state, '', `#${path}`);
  else history.pushState({ from: current() }, '', `#${path}`);
  emit();
}

/** Returns to wherever this page was opened from, or to `fallback` when people arrived on it directly. */
export function goBack(fallback: string) {
  if (cameFrom()) history.back();
  else navigate(fallback, { replace: true });
}

/** Goes to one particular page, without leaving a second copy of it in the history. */
export function goTo(path: string) {
  if (cameFrom() === path) history.back();
  else navigate(path, { replace: true });
}

export interface Route {
  path: string;
  parts: string[];
  query: URLSearchParams;
}

export function useRoute(): Route {
  const raw = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    current,
    () => '/',
  );
  const [path = '/', search = ''] = raw.split('?');
  return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(search) };
}
