import { describe, expect, it } from 'vitest';
import { markSent, mergeSaved, mergeTries, unsent, type State } from '@/lib/merge';
import { weekly, weeklyFromDays, dayNo } from '@/lib/study';
import type { Attempt } from '@/lib/types';

const att = (at: number, e = 1): Attempt => ({ e, t: 1, hints: 0, per: {}, lost: [], at, weight: 1, mode: 'mcq' });
const state: State = {
  att: { A: att(20) },
  log: [{ id: 'A', f: 0, w: 1, at: 10, via: 'q' }, { id: 'A', f: 1, w: 1, at: 20, via: 'daily' }],
};

describe('tries', () => {
  it('are sent once, with the full attempt for the latest', () => {
    const rows = unsent(state);
    expect(rows.map((r) => [r[1], r[5]?.at ?? null])).toEqual([[10, null], [20, 20]]);
    expect(unsent(markSent(state, rows))).toEqual([]);
  });
  it('from another device join in time order, and the newest attempt wins', () => {
    const m = mergeTries(state, [['A', 15, 'q', 0, 1, att(15, 0)], ['B', 5, 'q', 1, 1, att(5)], ['A', 20, 'daily', 1, 1, att(20)]], 0);
    expect(m.log.map((t) => [t.id, t.at])).toEqual([['B', 5], ['A', 10], ['A', 15], ['A', 20]]);
    expect(m.att.A.at).toBe(20);
    expect(m.att.B.at).toBe(5);
    expect(unsent(m).map((r) => r[1])).toEqual([10]);
  });
  it('from before a clear are dropped', () => {
    const m = mergeTries(state, [], 10);
    expect(m.log.map((t) => t.at)).toEqual([20]);
    expect(mergeTries(state, [], 20)).toEqual({ att: {}, log: [] });
  });
});

describe('saved items', () => {
  it('take the account copy unless changed here since the last sync', () => {
    expect(mergeSaved('qb-years-v1', null, undefined, 2)).toBe('2');
    expect(mergeSaved('qb-years-v1', '1', '1', 2)).toBe('2');
    expect(mergeSaved('qb-years-v1', '3', '1', 2)).toBe('3');
    expect(mergeSaved('qb-years-v1', '3', undefined, 2)).toBe('2');
  });
  it('keep mock results from both devices', () => {
    const [a, b] = [{ at: 1, part: 'p1' }, { at: 2, part: 'p1' }];
    expect(JSON.parse(mergeSaved('qb-mocks-v1', JSON.stringify([b]), undefined, [a]))).toEqual([b, a]);
    expect(mergeSaved('qb-mocks-v1', JSON.stringify([b]), undefined, [b, a])).toBe(JSON.stringify([b, a]));
  });
});

it('weekly figures from daily totals match those from the full history', () => {
  const now = Date.UTC(2027, 0, 10, 12), log = [0, 3, 8, 8, 30].map((d, i) => ({ id: 'A', f: i % 2, w: 1, at: now - d * 864e5, via: 'q' as const }));
  const days = log.map((t): [number, number, number, number] => [dayNo(t.at), 1, t.f * t.w, t.w]);
  expect(weeklyFromDays(days, now)).toEqual(weekly(log, now));
});
