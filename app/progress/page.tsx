import ProgressView, { type QMeta } from '@/components/ProgressView';
import { chapters } from '@/lib/content';

export const metadata = { title: 'My progress' };

export default function ProgressPage() {
  const meta: Record<string, QMeta> = {};
  for (const c of chapters())
    for (const q of c.q) meta[q.id] = { chapter: c.id, chapterTitle: `Ch ${c.ch} ${c.title}`, sk: q.sk, skill: c.skills[q.sk] ?? q.sk };
  return (
    <>
      <h2>My progress</h2>
      <ProgressView meta={meta} />
    </>
  );
}
