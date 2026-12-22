import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AREAS, areaOf, FIXED_PAPER_SKILLS } from '@/lib/areas';
import { buildPlan, dayNo, dueMistakes, finishedChapters, itemKey, levels, pickCheck, pickDaily, pickSet, scoreCheck, sessionsFor, weekly, type PoolQ, type Try } from '@/lib/study';
import type { Chapter } from '@/lib/types';

const am: Chapter[] = fs.readdirSync('content').filter((f) => f.startsWith('am-') && f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8')));
const pool: PoolQ[] = am.flatMap((c) => c.q.flatMap((q) => (q.p === 'P1' ? [{ id: q.id, ch: c.id, sk: q.sk, dok: q.dok ?? 1, stem: q.stem, o: q.o.map((x) => x[0]), k: q.k, sol: q.sol }] : [])));
const chs = am.map((c) => ({ id: c.id, year: c.year, ch: c.ch, title: c.title, skills: c.skills }));
const of = new Map(pool.map((q) => [q.id, q.ch]));
const NOW = Date.UTC(2027, 0, 10, 12), DAY = 864e5;
const t = (id: string, f: number, daysAgo: number, w = 1): Try => ({ id, f, w, at: NOW - daysAgo * DAY, via: 'q' });

describe('topic areas', () => {
  it('put every chapter in exactly one area', () => {
    expect(AREAS.flatMap((a) => a.chapters).sort()).toEqual(am.map((c) => c.id).sort());
  });
  it('map every question in the fixed papers to a real chapter and skill', () => {
    for (const f of fs.readdirSync('content/mocks')) {
      const p = JSON.parse(fs.readFileSync(`content/mocks/${f}`, 'utf8'));
      for (const q of [...p.p1, ...p.p2]) {
        const [c, sk] = (FIXED_PAPER_SKILLS[q.id] ?? '').split(':');
        expect(am.find((x) => x.id === c)?.skills[sk], q.id).toBeTruthy();
      }
    }
  });
});

describe('weak-topic check', () => {
  it('covers every area evenly with no repeats', () => {
    const qs = pickCheck(pool, 30, [], 7);
    expect(new Set(qs.map((q) => q.id)).size).toBe(30);
    for (const a of AREAS) expect([2, 3]).toContain(qs.filter((q) => areaOf(q.ch) === a.id).length);
  });
  it('avoids questions already seen when it is taken again', () => {
    const first = pickCheck(pool, 30, [], 1);
    const log = first.map((q) => t(q.id, 1, 0));
    const again = pickCheck(pool, 30, log, 2);
    expect(again.filter((q) => first.includes(q))).toHaveLength(0);
  });
  it('lists the weakest area first, with the chapters missed', () => {
    const r = scoreCheck([{ ch: 'am-y1-c13', ok: true }, { ch: 'am-y1-c04', ok: false }, { ch: 'am-y1-c05', ok: true }, { ch: 'am-y1-c17', ok: false }, { ch: 'am-y2-c09', ok: false }]);
    expect(r.map((a) => a.id)).toEqual(['stats', 'logs', 'vectors']);
    expect(r[0].chapters).toEqual(['am-y1-c17', 'am-y2-c09']);
  });
});

describe('practice sets', () => {
  it('return what there is when the pool is too small', () => {
    expect(pickSet(pool.filter((q) => q.ch === 'am-y1-c01'), 20, [], 3)).toHaveLength(6);
  });
  it('prefer unseen questions', () => {
    const one = pool.filter((q) => q.ch === 'am-y1-c01');
    const seen = one.slice(0, 3).map((q) => t(q.id, 1, 1));
    expect(pickSet(one, 3, seen, 5).some((q) => seen.some((s) => s.id === q.id))).toBe(false);
  });
});

describe('daily ten', () => {
  const [a, b, c, d] = pool.map((q) => q.id);
  it('brings missed questions back after 1, 3, 7 and 21 days', () => {
    expect(dueMistakes([t(a, 0, 0)], NOW)).toEqual([]);
    expect(dueMistakes([t(a, 0, 1)], NOW)).toEqual([a]);
    expect(dueMistakes([t(a, 0, 4), t(a, 1, 2)], NOW)).toEqual([]);
    expect(dueMistakes([t(a, 0, 4), t(a, 1, 3)], NOW)).toEqual([a]);
    expect(dueMistakes([t(b, 1, 30)], NOW)).toEqual([]);
    expect(dueMistakes([t(c, 0, 99), t(c, 1, 90), t(c, 1, 80), t(c, 1, 60), t(c, 1, 30)], NOW)).toEqual([]);
    expect(dueMistakes([t(d, 1, 9), t(d, 0, 5)], NOW)).toEqual([d]);
  });
  it('gives ten different questions, at most six of them old mistakes, and the same ten all day', () => {
    const log = pool.slice(0, 20).map((q) => t(q.id, 0, 2));
    const lv = levels(log, (id) => of.get(id));
    const qs = pickDaily(pool, log, lv, NOW);
    expect(new Set(qs.map((q) => q.id)).size).toBe(10);
    expect(qs.filter((q) => log.some((x) => x.id === q.id))).toHaveLength(6);
    expect(pickDaily(pool, log, lv, NOW + 36e5)).toEqual(qs);
  });
  it('still finds ten when every question has just been answered', () => {
    const log = pool.map((q) => t(q.id, 1, 0));
    expect(pickDaily(pool, log, levels(log, (id) => of.get(id)), NOW)).toHaveLength(10);
  });
});

describe('study plan', () => {
  const plan = (perWeek: number, days: number, log: Try[] = [], chapters = chs) =>
    buildPlan({ today: 100, exam: 100 + days, chapters, perWeek, levels: levels(log, (id) => of.get(id)) });
  it('accounts for every chapter once, keeps to the weekly limit and ends the day before the exam', () => {
    for (const [pw, days] of [[3, 105], [5, 100], [14, 105], [5, 9], [5, 1], [10, 300]]) {
      const p = plan(pw, days);
      const placed = new Set(p.weeks.flatMap((w) => w.items.map((x) => x.id)));
      expect([...placed, ...p.left].sort()).toEqual(chs.map((c) => c.id).sort());
      for (const w of p.weeks) expect(w.items.reduce((s, x) => s + x.sessions, 0)).toBeLessThanOrEqual(pw);
      expect(p.weeks.at(-1)!.to).toBe(100 + days - 1);
      expect(p.weeks.at(-1)!.mock).toBe(true);
      for (const id of placed) expect(p.weeks.flatMap((w) => w.items).filter((x) => x.id === id).reduce((s, x) => s + x.sessions, 0)).toBe(sessionsFor());
    }
  });
  it('puts a weak chapter first and a strong one last', () => {
    const q = (ch: string) => pool.filter((x) => x.ch === ch);
    const log = [...q('am-y1-c13').map((x) => t(x.id, 0, 1)), ...q('am-y1-c01').map((x) => t(x.id, 1, 1))];
    const order = plan(14, 300, log).weeks.flatMap((w) => w.items.map((x) => x.id));
    expect(order[0]).toBe('am-y1-c13');
    expect(order.at(-1)).toBe('am-y1-c01');
  });
  it('puts an earlier chapter before a weak one that builds on it', () => {
    const log = pool.filter((x) => x.ch === 'am-y2-c07').map((x) => t(x.id, 0, 1));
    const order = plan(14, 300, log).weeks.flatMap((w) => w.items.map((x) => x.id));
    expect(order.slice(0, 2)).toEqual(['am-y1-c13', 'am-y2-c07']);
  });
  it('counts a chapter as finished only when its last part is ticked', () => {
    const p = plan(2, 105);
    const w = p.weeks.filter((x) => x.items.some((i) => i.id === 'am-y1-c01')), key = (x: typeof w[0]) => itemKey(x, x.items.find((i) => i.id === 'am-y1-c01')!);
    expect(w.length).toBe(2);
    expect(finishedChapters(p, [key(w[0])])).toEqual([]);
    expect(finishedChapters(p, [key(w[1])])).toEqual(['am-y1-c01']);
  });
});

it('sums up each week of work', () => {
  expect(weekly([t('x', 1, 0), t('y', 0, 6), t('z', 1, 7), t('old', 1, 60)], NOW)).toEqual([{ ago: 1, n: 1, pct: 100 }, { ago: 0, n: 2, pct: 50 }]);
  expect(dayNo(NOW)).toBeGreaterThan(20000);
});
