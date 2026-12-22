'use client';
/**
 * Accounts: sign-in, and copying progress between this device and the student's account.
 * The device always keeps its own copy, so everything still works offline and without an account.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { accountsOpen, SUPABASE_KEY, SUPABASE_URL } from './account-config';
import { markSent, mergeSaved, mergeTries, SAVED_KEYS, unsent, type Row, type SavedRow } from './merge';
import { getProgress, resetProgress, savedReplaced, setProgress, whenChanged } from './store';

const KEY = 'oa-account', STASH = 'oa-stash';
/** The account this device is linked to. base holds each saved item as last shared; clear is a wipe not yet sent. */
type Acct = { id: string; name: string; cursor: number; rev: number; cleared: number; base: Record<string, string>; clear?: number };
export type Status = 'idle' | 'syncing' | 'saved' | 'offline' | 'signin' | 'failed';
export type Profile = { name: string; year: number | null; school: string | null };
export type ParentLink = { token: string; label: string; opened_at: string | null };
export type Me = { id: string; admin: boolean; profile: Profile | null; links: ParentLink[] };

type View = { acct: Acct | null; status: Status };
let view: View = { acct: null, status: 'idle' };
let loaded = false;
const subs = new Set<() => void>();
const NONE: View = { acct: null, status: 'idle' };
const set = (v: Partial<View>) => { view = { ...view, ...v }; subs.forEach((f) => f()); };
const readAcct = (): Acct | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  view = { ...view, acct: readAcct() };
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) set({ acct: readAcct() }); });
}
function keep(acct: Acct | null) {
  try { if (acct) localStorage.setItem(KEY, JSON.stringify(acct)); else localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  set({ acct });
}
export function useAccount(): View {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => { load(); return view; }, () => NONE);
}

/** The Supabase library is only downloaded by people who sign in, open a parent link or run the site. */
let client: Promise<SupabaseClient> | null = null;
export function supabase() {
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } }));
  client.catch(() => { client = null; }); // offline: try the download again next time
  return client;
}
export class ApiError extends Error { constructor(message: string, readonly code: string) { super(message); } }
export async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await (await supabase()).rpc(fn, args);
  if (error) throw new ApiError(error.message, error.code);
  return data as T;
}
/** A message for the person when a call fails. */
export const explain = () => (navigator.onLine === false ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Check your connection, then try again.');

export async function signIn() {
  const { error } = await (await supabase()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/account` } });
  if (error) throw error;
}
/** The signed-in person, or null. */
export async function whoAmI(): Promise<Me | null> {
  const { data, error } = await (await supabase()).auth.getSession();
  if (error) throw error;
  return data.session ? call<Me>('me') : null;
}

const allSaved = () => Object.keys(localStorage).filter((k) => k.startsWith('qb-'));

/** Links this device to an account. Progress already on the device joins the account, or is set aside until sign-out. */
export async function link(me: Me, join: boolean) {
  load();
  if (view.acct && view.acct.id !== me.id) resetProgress(); // belongs to another account
  else if (!view.acct && !join) {
    const aside = JSON.stringify(Object.fromEntries(allSaved().map((k) => [k, localStorage.getItem(k)])));
    localStorage.setItem(STASH, aside);
    resetProgress();
  }
  const name = me.profile!.name;
  if (view.acct?.id === me.id) keep({ ...view.acct, name });
  else {
    const p = getProgress();
    setProgress({ ...p, log: p.log.map(({ s: _, ...t }) => t) });
    keep({ id: me.id, name, cursor: 0, rev: 0, cleared: 0, base: {} });
  }
  await sync();
}
export const deviceHasProgress = () => getProgress().log.length > 0;

/** Work on this device that the account does not have yet. */
export function waiting() {
  const { acct } = view;
  return acct ? getProgress().log.filter((t) => !t.s).length + changedSaves(acct).length + (acct.clear ? 1 : 0) : 0;
}
const changedSaves = (acct: Acct) => SAVED_KEYS.filter((k) => { const v = localStorage.getItem(k); return v != null && v !== acct.base[k]; });

export function clearProgress() {
  load();
  resetProgress();
  if (view.acct) { keep({ ...view.acct, clear: Date.now(), base: {} }); void sync(); }
}

/** Removes the account's progress from this device and brings back what was there before. */
function unlink() {
  keep(null);
  resetProgress();
  try {
    const aside: Record<string, string> = JSON.parse(localStorage.getItem(STASH) || '{}');
    localStorage.removeItem(STASH);
    for (const [k, v] of Object.entries(aside)) localStorage.setItem(k, v);
    if (aside['qb-progress-v1']) setProgress(JSON.parse(aside['qb-progress-v1']));
    savedReplaced();
  } catch { /* storage blocked */ }
  set({ status: 'idle' });
}
export async function signOut() {
  await (await supabase()).auth.signOut({ scope: 'local' });
  unlink();
}
export async function deleteAccount() {
  await call('delete_my_account');
  await signOut();
}

type Reply = { cleared_at: number; tries: Row[]; cursor: number; more: boolean; saves: SavedRow[] };

/** One exchange with the account. Items in send replace the account's copies. */
async function exchange(id: string, send: string[]) {
  const start = view.acct!;
  const tries = unsent(getProgress());
  const raw = Object.fromEntries(send.map((k) => [k, localStorage.getItem(k)!]));
  const r = await call<Reply>('sync', {
    p_cursor: start.cursor, p_save_rev: start.rev, p_tries: tries, p_clear: start.clear ?? 0,
    p_saves: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, JSON.parse(v)])),
  });
  const acct = view.acct;
  if (acct?.id !== id) throw new ApiError('signed out', 'gone');
  // If the student cleared progress while this was on its way, that clear is still to be sent.
  const clear = acct.clear === start.clear ? undefined : acct.clear;
  const base = { ...acct.base };
  let replaced = false;
  if (clear === undefined) {
    if (r.cleared_at > acct.cleared && !start.clear) {
      // Cleared on another device: the plan and results here go too.
      for (const k of SAVED_KEYS) if (base[k] !== undefined) { localStorage.removeItem(k); delete base[k]; replaced = true; }
    }
    setProgress(mergeTries(markSent(getProgress(), tries), r.tries, r.cleared_at));
    for (const [k, data] of r.saves) {
      if (k in raw) { base[k] = raw[k]; continue; }
      const now = localStorage.getItem(k), next = mergeSaved(k, now, base[k], data);
      base[k] = JSON.stringify(data);
      if (next !== now) { localStorage.setItem(k, next); replaced = true; }
    }
  }
  keep({ ...acct, cursor: r.cursor, rev: Math.max(acct.rev, ...r.saves.map((x) => x[2])), cleared: r.cleared_at, base, clear });
  if (replaced) savedReplaced();
  return r.more;
}

let running: Promise<void> | null = null;
/** Sends new work to the account and fetches work done on other devices. */
export function sync(): Promise<void> {
  load();
  if (!accountsOpen || !view.acct) return Promise.resolve();
  running ??= run(view.acct.id).finally(() => { running = null; });
  return running;
}
async function run(id: string) {
  set({ status: 'syncing' });
  try {
    const { data } = await (await supabase()).auth.getSession();
    if (data.session?.user.id !== id) { set({ status: navigator.onLine === false ? 'offline' : 'signin' }); return; }
    // Fetch before sending saved items, so a newer plan or mock result from another device is not overwritten.
    for (let i = 0, more = true; (more || unsent(getProgress(), 1).length) && i < 20; i++) more = await exchange(id, []);
    const send = changedSaves(view.acct!);
    if (send.length) await exchange(id, send);
    set({ status: 'saved' });
  } catch (e) {
    if (view.acct?.id === id) set({ status: e instanceof ApiError && e.code ? 'failed' : 'offline' });
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Starts syncing: when the site opens, soon after new work, when the student leaves, and when the connection returns. */
export function startSync() {
  if (!accountsOpen) return;
  void sync();
  whenChanged(() => { if (!view.acct) return; clearTimeout(timer); timer = setTimeout(() => void sync(), 10_000); });
  window.addEventListener('online', () => void sync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' || waiting()) void sync(); });
}
