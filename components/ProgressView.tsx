'use client';
import Link from 'next/link';
import { resetProgress, useProgress } from '@/lib/store';
import { weekly } from '@/lib/study';

export type QMeta = { chapter: string; chapterTitle: string; sk: string; skill: string; href?: string; name?: string };

/** Weakness map (score per skill, weakest first) and an error log of marks lost. */
export default function ProgressView({ meta }: { meta: Record<string, QMeta> }) {
  const { att, log } = useProgress();
  const ids = Object.keys(att).filter((id) => meta[id]);
  if (!ids.length) return <p>You haven&apos;t answered any questions yet. Start with the <Link href="/study/check">weak-topic check</Link>, or <Link href="/practice">choose a chapter</Link>.</p>;

  const bySkill = new Map<string, { m: QMeta; e: number; t: number; n: number; first: number; firstW: number }>();
  const firstTry = new Map<string, (typeof log)[number]>();
  for (const t of log) if (!firstTry.has(t.id)) firstTry.set(t.id, t);
  for (const id of ids) {
    const m = meta[id], a = att[id], k = `${m.chapter}/${m.sk}`;
    const r = bySkill.get(k) ?? { m, e: 0, t: 0, n: 0, first: 0, firstW: 0 };
    r.e += a.e * a.weight; r.t += a.t; r.n += 1;
    const f = firstTry.get(id) ?? { f: a.e / a.t, w: a.weight };
    r.first += f.f * f.w * a.t; r.firstW += a.t;
    bySkill.set(k, r);
  }
  const skills = [...bySkill.values()].sort((x, y) => x.e / x.t - y.e / y.t);
  const errors = ids.filter((id) => att[id].lost.length).sort((x, y) => att[y].at - att[x].at);

  const weeks = weekly(log, Date.now());
  const weekName = (ago: number) => (ago === 0 ? 'Last 7 days' : ago === 1 ? 'The week before' : `${ago} weeks ago`);

  return (
    <>
      <div className="act"><Link className="btn" href="/study/daily">Today&apos;s ten questions</Link><Link className="btn ghost" href="/study/plan">My study plan</Link></div>
      <h3>Your weeks</h3>
      <div className="bars">
        {weeks.map((w) => (
          <div key={w.ago} className="bar">
            <div className="lab">{weekName(w.ago)} <span>{w.pct}% from {w.n} question{w.n > 1 ? 's' : ''}</span></div>
            <div className="tr" aria-hidden><div className="fi" style={{ width: `${w.pct}%`, background: 'var(--brand)' }} /></div>
          </div>
        ))}
        {!weeks.length && <p>No questions answered in the last six weeks.</p>}
      </div>
      <h3>Skills, weakest first</h3>
      <div className="list">
        {skills.map(({ m, e, t, n, first, firstW }) => {
          const pct = Math.round((100 * e) / t), was = Math.round((100 * first) / firstW);
          return (
            <Link key={m.chapter + m.sk} href={`/c/${m.chapter}?skill=${m.sk}`} className="card">
              <span className="res">{pct}%</span>
              <div className="id">{m.skill}</div>
              <div className="st">{m.chapterTitle} · {n} question{n > 1 ? 's' : ''}{pct > was ? ` · up from ${was}% on first try` : ''}</div>
              <div className="meter" aria-hidden><i style={{ width: `${pct}%`, background: pct < 50 ? 'var(--bad)' : pct < 75 ? 'var(--gold)' : 'var(--ok)' }} /></div>
            </Link>
          );
        })}
      </div>
      <h3>Where you lost marks</h3>
      {errors.length ? (
        <ul>
          {errors.map((id) => (
            <li key={id}><Link href={meta[id].href ?? `/q/${id.toLowerCase()}`}>{meta[id].name ?? id}</Link>: {att[id].mode === 'mcq' ? meta[id].skill : !meta[id].href ? att[id].lost.join('; ') : <span dangerouslySetInnerHTML={{ __html: att[id].lost.join('; ') }} />}</li>
          ))}
        </ul>
      ) : <p>No marks lost so far.</p>}
      <p><button className="btn ghost" onClick={() => { if (window.confirm('Clear all your progress on this device? This includes your study plan and mock papers.')) resetProgress(); }}>Clear my progress</button></p>
    </>
  );
}
