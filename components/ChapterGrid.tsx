'use client';
import Link from 'next/link';
import { useProgress } from '@/lib/store';

export type ChapterCard = { id: string; label: string; title: string; ids: string[] };

/** Chapter cards with a progress meter: share of the chapter's questions answered, and the score so far. */
export default function ChapterGrid({ chapters }: { chapters: ChapterCard[] }) {
  const { att } = useProgress();
  return (
    <div className="chapters">
      {chapters.map((c) => {
        const done = c.ids.filter((id) => att[id]);
        const e = done.reduce((s, id) => s + att[id].e * att[id].weight, 0);
        const t = done.reduce((s, id) => s + att[id].t, 0);
        return (
          <Link key={c.id} href={`/c/${c.id}`} className="card">
            <div className="id">{c.label}: {c.title}</div>
            <div className="st">
              {done.length} of {c.ids.length} questions tried{t ? ` · ${Math.round((100 * e) / t)}%` : ''}
            </div>
            <div className="meter" aria-hidden><i style={{ width: `${(100 * done.length) / c.ids.length}%` }} /></div>
          </Link>
        );
      })}
    </div>
  );
}
