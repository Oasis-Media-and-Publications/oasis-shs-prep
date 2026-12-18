'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useProgress } from '@/lib/store';

export type Row = { id: string; slug: string; paper: string; sk: string; stem: string; total: number };
const PAPER: Record<string, string> = { P1: 'Paper 1', A: 'Section A', B: 'Section B' };

/** Questions in a chapter, filterable by skill (?skill=CODE), with the student's last score. */
export default function QuestionList({ rows, skills }: { rows: Row[]; skills: Record<string, string> }) {
  const { att } = useProgress();
  const params = useSearchParams();
  const skill = params.get('skill');
  const shown = skill && skills[skill] ? rows.filter((r) => r.sk === skill) : rows;
  return (
    <>
      <p className="small">
        Skill:{' '}
        <Link href="?" className="tag" aria-current={!skill || undefined}>All</Link>
        {Object.entries(skills).map(([k, v]) => (
          <Link key={k} href={`?skill=${k}`} className="tag" aria-current={skill === k || undefined}>{v}</Link>
        ))}
      </p>
      <div className="list">
        {shown.map((r) => {
          const a = att[r.id];
          return (
            <Link key={r.id} href={`/q/${r.slug}`} className="card">
              {a && <span className="res">{Math.round(a.e * 10) / 10}/{a.t}</span>}
              <div className="id">{r.id}</div>
              <div className="st">{PAPER[r.paper]} · {r.total} mark{r.total > 1 ? 's' : ''} · {skills[r.sk]}</div>
              <div className="st">{r.stem}</div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
