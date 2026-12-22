'use client';
/**
 * Progress store. For now progress lives in this browser (localStorage), so the app works with
 * no account and no data connection. When accounts are added, the same records sync to the server.
 */
import { useSyncExternalStore } from 'react';
import type { Attempt } from './types';
import type { Try, Via } from './study';

const KEY = 'qb-progress-v1';
const LOG_MAX = 4000;
/** att holds the latest attempt at each question; log holds every try, oldest first. */
type State = { att: Record<string, Attempt>; log: Try[] };
const EMPTY: State = { att: {}, log: [] };
let state: State = EMPTY;
let loaded = false;
const subs = new Set<() => void>();
const toTry = (id: string, a: Attempt, via: Via): Try => ({ id, f: a.t ? a.e / a.t : 0, w: a.weight, at: a.at, via });

function read(): State {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s?.att) return EMPTY;
    // Progress saved before the history was added has only the latest attempts, so start the history from those.
    const log = s.log ?? Object.entries(s.att as State['att']).map(([id, a]) => toTry(id, a, 'q')).sort((a, b) => a.at - b.at);
    return { att: s.att, log };
  } catch { return EMPTY; }
}
function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  state = read();
  // Another tab may save progress too; pick up its changes instead of overwriting them later.
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    state = read(); subs.forEach((f) => f());
  });
}

export function saveAttempts(items: { id: string; a: Attempt }[], via: Via) {
  if (!items.length) return;
  load();
  state = {
    att: { ...state.att, ...Object.fromEntries(items.map(({ id, a }) => [id, a])) },
    log: [...state.log, ...items.map(({ id, a }) => toTry(id, a, via))].slice(-LOG_MAX),
  };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  subs.forEach((f) => f());
}
export const saveAttempt = (id: string, a: Attempt, via: Via = 'q') => saveAttempts([{ id, a }], via);

/** The record of an objective question answered in a set, check or mock paper. */
export const mcqAttempt = (sk: string, ok: boolean): Attempt => ({
  e: ok ? 1 : 0, t: 1, hints: 0, per: { [sk]: [ok ? 1 : 0, 1] }, lost: ok ? [] : ['Answer'], at: Date.now(), weight: 1, mode: 'mcq',
});

/** Clears everything the question bank saved on this device: progress, sets, plan and mock papers. */
export function resetProgress() {
  state = EMPTY;
  try { Object.keys(localStorage).filter((k) => k.startsWith('qb-')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
  subs.forEach((f) => f());
}

export function useProgress(): State {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => { load(); return state; },
    () => EMPTY,
  );
}

/** Small saved settings and results (plan, last check). Keys start with "qb-", so clearing progress removes them. */
export function readSaved<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}
export function writeSaved(key: string, v: unknown) {
  try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or blocked */ }
}
