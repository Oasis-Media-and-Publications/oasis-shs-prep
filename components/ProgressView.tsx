'use client';
import Link from 'next/link';
import { resetProgress, useProgress } from '@/lib/store';

export type QMeta = { chapter: string; chapterTitle: string; sk: string; skill: string };

/** Weakness map (score per skill, weakest first) and an error log of marks lost. */
export default function ProgressView({ meta }: { meta: Record<string, QMeta> }) {
  const { att } = useProgress();
  const ids = Object.keys(att).filter((id) => meta[id]);
  if (!ids.length) return <p>You haven&apos;t answered any questions yet. <Link href="/practice">Choose a chapter</Link> to start.</p>;

  const bySkill = new Map<string, { m: QMeta; e: number; t: number; n: number }>();
  for (const id of ids) {
    const m = meta[id], a = att[id], k = `${m.chapter}/${m.sk}`;
    const r = bySkill.get(k) ?? { m, e: 0, t: 0, n: 0 };
    r.e += a.e * a.weight; r.t += a.t; r.n += 1;
    bySkill.set(k, r);
  }
  const skills = [...bySkill.values()].sort((x, y) => x.e / x.t - y.e / y.t);
  const errors = ids.filter((id) => att[id].lost.length).sort((x, y) => att[y].at - att[x].at);

  return (
    <>
      <h3>Skills, weakest first</h3>
      <div className="list">
        {skills.map(({ m, e, t, n }) => {
          const pct = Math.round((100 * e) / t);
          return (
            <Link key={m.chapter + m.sk} href={`/c/${m.chapter}?skill=${m.sk}`} className="card">
              <span className="res">{pct}%</span>
              <div className="id">{m.skill}</div>
              <div className="st">{m.chapterTitle} · {n} question{n > 1 ? 's' : ''}</div>
              <div className="meter" aria-hidden><i style={{ width: `${pct}%`, background: pct < 50 ? 'var(--bad)' : pct < 75 ? 'var(--gold)' : 'var(--ok)' }} /></div>
            </Link>
          );
        })}
      </div>
      <h3>Where you lost marks</h3>
      {errors.length ? (
        <ul>
          {errors.map((id) => (
            <li key={id}><Link href={`/q/${id.toLowerCase()}`}>{id}</Link>: {att[id].lost.join('; ')}</li>
          ))}
        </ul>
      ) : <p>No marks lost so far.</p>}
      <p><button className="btn ghost" onClick={() => { if (window.confirm('Clear all your progress on this device?')) resetProgress(); }}>Clear my progress</button></p>
    </>
  );
}
