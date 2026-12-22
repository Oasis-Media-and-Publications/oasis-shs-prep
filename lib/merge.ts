/** Joins progress from this device with progress from the account. Pure functions. */
import type { Attempt } from './types';
import type { Try, Via } from './study';

/** att holds the latest attempt at each question; log holds every try, oldest first. */
export type State = { att: Record<string, Attempt>; log: Try[] };
/** A try as it travels: question, time, where it was answered, share of marks, weight, and the full attempt. */
export type Row = [id: string, at: number, via: Via, f: number, w: number, detail: Attempt | null];
/** A saved item from the account: key, value, revision. */
export type SavedRow = [key: string, data: unknown, rev: number];

export const LOG_MAX = 4000;
export const SAVED_KEYS = ['qb-plan-v1', 'qb-sessions-v1', 'qb-years-v1', 'qb-check-v1', 'qb-mocks-v1'];
const tryKey = (id: string, at: number) => `${id}@${at}`;

/** Tries the account does not have yet. Only a question's latest try still has its full attempt. */
export function unsent({ att, log }: State, max = 500): Row[] {
  return log.filter((t) => !t.s).slice(0, max).map((t) => {
    const a = att[t.id]?.at === t.at ? att[t.id] : null;
    return [t.id, t.at, t.via, t.f, t.w, a && JSON.stringify(a).length <= 4500 ? a : null];
  });
}

export function markSent(s: State, sent: Row[]): State {
  const keys = new Set(sent.map((r) => tryKey(r[0], r[1])));
  return { ...s, log: s.log.map((t) => (keys.has(tryKey(t.id, t.at)) ? { ...t, s: 1 } : t)) };
}

/** Adds tries made on other devices and drops everything up to the time progress was last cleared. */
export function mergeTries(s: State, rows: Row[], cleared: number): State {
  const by = new Map(s.log.filter((t) => t.at > cleared).map((t) => [tryKey(t.id, t.at), t]));
  const att = Object.fromEntries(Object.entries(s.att).filter(([, a]) => a.at > cleared));
  for (const [id, at, via, f, w, detail] of rows) {
    by.set(tryKey(id, at), { id, f, w, at, via, s: 1 });
    if (detail && at > (att[id]?.at ?? 0)) att[id] = detail;
  }
  return { att, log: [...by.values()].sort((a, b) => a.at - b.at).slice(-LOG_MAX) };
}

type Mock = { at: number; part: string };
/**
 * Decides what a saved item becomes when the account has a newer copy. base is the copy this device last
 * shared with the account. Mock results from both are kept; otherwise a change made here wins, and it is sent next.
 */
export function mergeSaved(key: string, local: string | null, base: string | undefined, remote: unknown): string {
  const theirs = JSON.stringify(remote);
  if (local == null || local === base) return theirs;
  if (key === 'qb-mocks-v1' && Array.isArray(remote)) {
    const seen = new Map([...(JSON.parse(local) as Mock[]), ...(remote as Mock[])].map((m) => [`${m.at}${m.part}`, m]));
    const all = [...seen.values()].sort((a, b) => b.at - a.at).slice(0, 50);
    return all.length === remote.length ? theirs : JSON.stringify(all);
  }
  return base === undefined ? theirs : local;
}
