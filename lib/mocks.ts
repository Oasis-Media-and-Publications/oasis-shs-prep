import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { MockPaper } from './mock';
import { chapters } from './content';

const DIR = path.join(process.cwd(), 'content', 'mocks');

/** Fixed practice papers (from the textbook), then random papers drawn from the bank, one per subject and year. */
export function fixedPapers(): MockPaper[] {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()
    .map((f) => {
      const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
      return { id: d.id, title: d.title, note: d.source, free: !!d.free, p1: d.p1, p2: d.p2 } as MockPaper;
    });
}

export function randomSets() {
  const out: { id: string; title: string; chapters: ReturnType<typeof chapters> }[] = [];
  const am = chapters().filter((c) => c.subject === 'am');
  for (const y of [...new Set(am.map((c) => c.year))]) {
    out.push({ id: `am-y${y}-random`, title: `Year ${y} mock`, chapters: am.filter((c) => c.year === y) });
  }
  if (new Set(am.map((c) => c.year)).size > 1) out.push({ id: 'am-all-random', title: 'Full-course mock', chapters: am });
  return out;
}
