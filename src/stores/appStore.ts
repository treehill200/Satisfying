import { useSyncExternalStore } from 'react';

/** Global app state persisted to localStorage. */

export type Theme = 'light' | 'dark' | 'auto';
export type Quality = 'low' | 'balanced' | 'high' | 'auto';

export interface AppState {
  theme: Theme;
  quality: Quality;
  calmMode: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  captions: boolean;
  favorites: string[];
  recents: string[];
  playCounts: Record<string, number>;
  interactions: number;
  toySettings: Record<string, Record<string, number | string | boolean>>;
  completedChallenges: string[];
}

const KEY = 'sl:app';

function load(): AppState {
  const base: AppState = {
    theme: 'auto',
    quality: 'auto',
    calmMode: false,
    reducedMotion: false,
    highContrast: false,
    captions: false,
    favorites: [],
    recents: [],
    playCounts: {},
    interactions: 0,
    toySettings: {},
    completedChallenges: [],
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return base;
}

let state: AppState = load();
const listeners = new Set<() => void>();

let saveTimer: number | undefined;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* storage full/blocked */ }
  }, 250);
}

export function setApp(partial: Partial<AppState>) {
  state = { ...state, ...partial };
  persist();
  listeners.forEach((f) => f());
}

export function getApp(): AppState {
  return state;
}

export function useApp(): AppState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    () => state
  );
}

export function toggleFavorite(id: string) {
  const favs = state.favorites.includes(id)
    ? state.favorites.filter((f) => f !== id)
    : [...state.favorites, id];
  setApp({ favorites: favs });
}

export function recordPlay(id: string) {
  const recents = [id, ...state.recents.filter((r) => r !== id)].slice(0, 12);
  const playCounts = { ...state.playCounts, [id]: (state.playCounts[id] ?? 0) + 1 };
  setApp({ recents, playCounts });
}

let interactionBuffer = 0;
let interactionTimer: number | undefined;
export function recordInteraction() {
  interactionBuffer++;
  clearTimeout(interactionTimer);
  interactionTimer = window.setTimeout(() => {
    setApp({ interactions: state.interactions + interactionBuffer });
    interactionBuffer = 0;
  }, 400);
}

export function saveToySettings(id: string, settings: Record<string, number | string | boolean>) {
  setApp({ toySettings: { ...state.toySettings, [id]: settings } });
}

export function completeChallenge(id: string) {
  if (state.completedChallenges.includes(id)) return;
  setApp({ completedChallenges: [...state.completedChallenges, id] });
}

/** Resolved theme taking `auto` + system preference into account. */
export function resolveTheme(t: Theme): 'light' | 'dark' {
  if (t !== 'auto') return t;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Quality multiplier used by toys for particle counts etc. */
export function resolveQuality(q: Quality): number {
  if (q === 'low') return 0.4;
  if (q === 'balanced') return 0.7;
  if (q === 'high') return 1;
  // Auto: crude device heuristic.
  const cores = navigator.hardwareConcurrency ?? 4;
  const mobile = /Mobi|Android/i.test(navigator.userAgent);
  if (mobile) return cores >= 8 ? 0.7 : 0.5;
  return cores >= 8 ? 1 : 0.75;
}

export function prefersReducedMotion(): boolean {
  return (
    state.reducedMotion ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

export function localStorageUsage(): string {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      total += k.length + (localStorage.getItem(k)?.length ?? 0);
    }
    return `${(total / 1024).toFixed(1)} KB`;
  } catch {
    return 'unavailable';
  }
}
