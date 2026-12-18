'use client';
/**
 * Progress store. For now progress lives in this browser (localStorage), so the app works with
 * no account and no data connection. When accounts are added, the same records sync to the server.
 */
import { useSyncExternalStore } from 'react';
import type { Attempt } from './types';

const KEY = 'qb-progress-v1';
type State = { att: Record<string, Attempt> };
let state: State = { att: {} };
let loaded = false;
const subs = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try { state = JSON.parse(localStorage.getItem(KEY) || '') || state; } catch { /* first visit */ }
}

export function saveAttempt(id: string, a: Attempt) {
  load();
  state = { att: { ...state.att, [id]: a } };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  subs.forEach((f) => f());
}

export function resetProgress() {
  state = { att: {} };
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  subs.forEach((f) => f());
}

const EMPTY: State = { att: {} };
export function useProgress(): State {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => { load(); return state; },
    () => EMPTY,
  );
}
