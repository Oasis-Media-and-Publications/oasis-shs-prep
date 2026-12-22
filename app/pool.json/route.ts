import { chapters } from '@/lib/content';
import { FIXED_PAPER_SKILLS } from '@/lib/areas';
import type { Pool } from '@/lib/study';

export const dynamic = 'force-static';

/** All Additional Mathematics objective questions in one file. The study tools load it once and it is cached for offline use. */
export function GET() {
  const am = chapters().filter((c) => c.subject === 'am');
  const pool: Pool = {
    ch: am.map((c) => ({ id: c.id, year: c.year, ch: c.ch, title: c.title, skills: c.skills })),
    q: am.flatMap((c) => c.q.flatMap((q) => (q.p === 'P1'
      ? [{ id: q.id, ch: c.id, sk: q.sk, dok: q.dok ?? 1, stem: q.stem, o: q.o.map((x) => x[0]), k: q.k, sol: q.sol }] : []))),
    of: {
      ...Object.fromEntries(am.flatMap((c) => c.q.map((q) => [q.id, c.id]))),
      ...Object.fromEntries(Object.entries(FIXED_PAPER_SKILLS).map(([id, v]) => [id, v.split(':')[0]])),
    },
  };
  return Response.json(pool);
}
