import Link from 'next/link';
import MockHistory from '@/components/MockHistory';
import { RULES } from '@/lib/mock';
import { fixedPapers, randomSets } from '@/lib/mocks';

export const metadata = { title: 'Mock papers' };

export default function MocksPage() {
  const papers = [
    ...fixedPapers().map((p) => ({ id: p.id, title: p.title, note: p.note ? `Free for everyone. The same paper as in ${p.note}, now timed and marked for you. Covers all three years.` : '' })),
    ...randomSets().map((r) => ({ id: r.id, title: r.title, note: `A new mix of questions from ${r.chapters.length} chapters each time.` })),
  ];
  return (
    <>
      <h2>Timed mock papers</h2>
      <p className="small">
        Sit a full paper under exam conditions. Paper 1 has {RULES.p1.count} objective questions in {RULES.p1.minutes} minutes and is marked for you.
        Paper 2 has {RULES.p2.sectionA} Section A questions and {RULES.p2.sectionB} Section B questions (answer any {RULES.p2.answerB}) in {RULES.p2.minutes / 60} hours; you write on paper, then mark your script against the WAEC-style marking scheme.
      </p>
      <div className="list mocks">
        {papers.map((p) => (
          <div key={p.id} className="card">
            <div className="id">Additional Mathematics · {p.title}</div>
            {p.note && <div className="st">{p.note}</div>}
            <div className="st">
              <Link href={`/mock/${p.id}?part=1`}>Paper 1</Link> · <Link href={`/mock/${p.id}?part=2`}>Paper 2</Link>
            </div>
          </div>
        ))}
      </div>
      <MockHistory />
    </>
  );
}
