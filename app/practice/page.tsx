import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Practice' };
import Link from 'next/link';
import ChapterGrid from '@/components/ChapterGrid';
import { chapters, SUBJECTS, type SubjectKey } from '@/lib/content';

export default function Home() {
  const all = chapters();
  const subjects = (Object.keys(SUBJECTS) as SubjectKey[]).filter((s) => all.some((c) => c.subject === s));
  return (
    <>
      <h2>Practice: choose a chapter</h2>
      <p className="small">Questions follow the WASSCE paper format and are marked line by line with method (M), accuracy (A) and independent (B) marks. For a quick mixed set of objective questions, use <Link href="/study/set">practice sets</Link>.</p>
      {subjects.map((s) => {
        const chs = all.filter((c) => c.subject === s);
        const years = [...new Set(chs.map((c) => c.year))];
        return (
          <section key={s}>
            <h2>{SUBJECTS[s].name}</h2>
            {years.map((y) => (
              <div key={y}>
                <h3>Year {y}</h3>
                <ChapterGrid
                  chapters={chs.filter((c) => c.year === y).map((c) => ({
                    id: c.id, label: `Chapter ${c.ch}`, title: c.title, ids: c.q.map((q) => q.id),
                  }))}
                />
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
