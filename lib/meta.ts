import 'server-only';
import { FIXED_PAPER_SKILLS } from './areas';
import { chapters } from './content';
import { fixedPapers } from './mocks';

export type QMeta = { chapter: string; chapterTitle: string; sk: string; skill: string; href?: string; name?: string };

/** The chapter and skill of every question, for the progress pages. */
export function questionMeta() {
  const meta: Record<string, QMeta> = {};
  for (const c of chapters())
    for (const q of c.q) meta[q.id] = { chapter: c.id, chapterTitle: `Ch ${c.ch} ${c.title}`, sk: q.sk, skill: c.skills[q.sk] ?? q.sk };
  // The fixed sample paper's questions have no page of their own, so they link back to the paper.
  for (const p of fixedPapers())
    for (const q of [...p.p1, ...p.p2]) {
      const [cid, sk] = (FIXED_PAPER_SKILLS[q.id] ?? '').split(':');
      const c = chapters().find((x) => x.id === cid);
      if (c) meta[q.id] = { chapter: c.id, chapterTitle: `Ch ${c.ch} ${c.title}`, sk, skill: c.skills[sk], href: `/mock/${p.id}?part=${'sec' in q ? 2 : 1}`, name: `${p.title}, ${'sec' in q ? 'Paper 2' : 'Paper 1'} question ${q.id.split('-').pop()!.replace(/^0/, '')}` };
    }
  return meta;
}
