import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Answer, Chapter, Checkpoint } from '@/lib/types';
import { markWritten, totalOf } from '@/lib/engine';

const chapters: Chapter[] = fs.readdirSync('content').filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8')));

const correct = (c: Checkpoint): Answer => {
  switch (c.t) {
    case 'v': case 'e': return c.a;
    case 'c': return c.a;
    case 'k': return c.a;
    case 'm': return c.a;
    case 'r': return String((c.lo + c.hi) / 2);
    case 'g': return c.a.flat();
  }
};

describe('content', () => {
  it('has unique question ids', () => {
    const ids = chapters.flatMap((c) => c.q.map((q) => q.id.toLowerCase()));
    expect(new Set(ids).size).toBe(ids.length);
  });
  for (const ch of chapters) {
    describe(ch.id, () => {
      for (const q of ch.q) {
        it(`${q.id} is well formed and correct answers earn full marks`, () => {
          expect(ch.skills[q.sk], 'skill').toBeTruthy();
          if (q.p === 'P1') {
            expect(q.o).toHaveLength(4);
            expect(q.k).toBeGreaterThanOrEqual(0);
            expect(q.k).toBeLessThan(4);
            q.o.forEach((o, i) => { if (i !== q.k) expect(o[1], `feedback on option ${i}`).toBeTruthy(); });
          } else {
            expect(totalOf(q)).toBe(ch.marks[q.p]);
            const r = markWritten(q, q.c.map(correct));
            expect(r.e).toBe(r.t);
          }
        });
      }
    });
  }
});
