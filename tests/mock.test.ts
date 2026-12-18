import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Chapter } from '@/lib/types';
import { randomPaper, RULES, schemeTotal, type MockPaper } from '@/lib/mock';

const chapters: Chapter[] = fs.readdirSync('content').filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8'))).filter((c) => c.subject === 'am');

const fixed = fs.existsSync('content/mocks') ? fs.readdirSync('content/mocks') : [];
describe.skipIf(!fixed.length)('fixed mock papers', () => {
  for (const f of fixed) {
    const p: MockPaper = JSON.parse(fs.readFileSync(`content/mocks/${f}`, 'utf8'));
    it(`${p.id} follows the WASSCE blueprint and its schemes add up`, () => {
      expect(p.p1).toHaveLength(RULES.p1.count);
      p.p1.forEach((q) => { expect(q.o).toHaveLength(4); expect(q.k).toBeGreaterThanOrEqual(0); });
      expect(p.p2.filter((q) => q.sec === 'A')).toHaveLength(RULES.p2.sectionA);
      expect(p.p2.filter((q) => q.sec === 'B')).toHaveLength(RULES.p2.sectionB);
      p.p2.forEach((q) => expect(schemeTotal(q.scheme), q.id).toBe(q.marks));
    });
  }
});

describe('random papers', () => {
  it('draws a full paper with no repeats, the same for the same seed', () => {
    const a = randomPaper('t', 't', chapters.filter((c) => c.year === 1), 42);
    const b = randomPaper('t', 't', chapters.filter((c) => c.year === 1), 42);
    expect(a.p1).toHaveLength(40);
    expect(new Set(a.p1.map((q) => q.id)).size).toBe(40);
    expect(a.p2.filter((q) => q.sec === 'A')).toHaveLength(8);
    expect(a.p2.filter((q) => q.sec === 'B')).toHaveLength(7);
    a.p2.forEach((q) => expect(schemeTotal(q.scheme)).toBe(q.marks));
    expect(a.p1.map((q) => q.id)).toEqual(b.p1.map((q) => q.id));
  });
});
