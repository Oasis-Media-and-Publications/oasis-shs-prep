'use client';
import Link from 'next/link';
import { dueMistakes, isoDay, pickDaily } from '@/lib/study';
import SetRunner, { newRun, Review, useRun } from './SetRunner';
import { Choice, PoolWait, useLevels, usePool, useYears, YEAR_OPTIONS } from './usePool';

/** Ten questions a day: past mistakes that are due again, then questions from weak chapters. */
export default function Daily() {
  const { pool, failed } = usePool();
  const { log, lv } = useLevels(pool);
  const [years, setYears] = useYears();
  const { run: saved, ready, setRun } = useRun('qb-run-daily');
  if (!pool || !ready) return <PoolWait failed={failed} />;
  const today = isoDay(Date.now());
  // Yesterday's finished set makes way for today's. An unfinished one can still be completed.
  const run = saved && (saved.tag === today || saved.stage === 'run') ? saved : null;

  if (!run) {
    const inYears = new Set(pool.ch.filter((c) => c.year <= years).map((c) => c.id));
    const ids = new Set(pool.q.map((q) => q.id));
    const due = dueMistakes(log, Date.now()).filter((id) => ids.has(id));
    // Mistakes always come back, even from a year the student has since switched off.
    const qs = pool.q.filter((q) => inYears.has(q.ch) || due.includes(q.id));
    return (
      <>
        <p>{due.length ? <><b>{Math.min(6, due.length)}</b> of today&apos;s ten are questions you missed before. The rest come from your weakest chapters.</> : 'Ten questions from your weakest chapters. Any you miss will come back tomorrow, then less and less often once you get them right.'}</p>
        <Choice label="Which years have you covered?" value={years} options={YEAR_OPTIONS} onChange={setYears} />
        <button className="btn" onClick={() => setRun(newRun(pickDaily(qs, log, lv, Date.now()), { tag: today }))}>Start today&apos;s ten</button>
      </>
    );
  }
  return (
    <SetRunner pool={pool} run={run} setRun={setRun} via="daily" mode="each">
      {({ score, total }) => (
        <>
          <div className="total">{score} / {total}</div>
          <p>{score < total ? 'The ones you missed will come back tomorrow.' : 'All correct.'} Your next ten will be ready tomorrow.</p>
          <div className="act"><Link className="btn" href="/study/set">Do a practice set</Link><Link className="btn ghost" href="/progress">My progress</Link></div>
          <Review pool={pool} run={run} />
        </>
      )}
    </SetRunner>
  );
}
