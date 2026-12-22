'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useProgress, writeSaved } from '@/lib/store';
import { bookLink, pickCheck, scoreCheck, type AreaScore } from '@/lib/study';
import SetRunner, { newRun, useRun } from './SetRunner';
import { Choice, PoolWait, usePool, useYears, YEAR_OPTIONS } from './usePool';

const verdict = (a: AreaScore) => (a.ok / a.n < 0.5 ? 'Study this first' : a.ok < a.n ? 'Needs practice' : 'Looks good');

/** The weak-topic check: objective questions from every area, then a list of what to study first. */
export default function Check() {
  const { pool, failed } = usePool();
  const { log } = useProgress();
  const [years, setYears] = useYears();
  const [size, setSize] = useState(30);
  const { run, ready, setRun } = useRun('qb-run-check');
  if (!pool || !ready) return <PoolWait failed={failed} />;

  if (!run) {
    const inYears = new Set(pool.ch.filter((c) => c.year <= years).map((c) => c.id));
    return (
      <>
        <p>Answer questions from every topic area and see what to study first. There is no timer, and you can stop and come back.</p>
        <Choice label="Which years have you covered?" value={years} options={YEAR_OPTIONS} onChange={setYears} />
        <Choice label="How many questions?" value={size} options={[[30, '30 questions'], [15, '15, a quicker look']]} onChange={setSize} />
        <p className="small">Have paper and a pencil ready. If you don&apos;t know an answer, say so instead of guessing: it makes your result more useful.</p>
        <button className="btn" onClick={() => setRun(newRun(pickCheck(pool.q.filter((q) => inYears.has(q.ch)), size, log, Date.now())))}>Start the check</button>
      </>
    );
  }
  const byId = new Map(pool.q.map((q) => [q.id, q])), title = new Map(pool.ch.map((c) => [c.id, c]));
  return (
    <SetRunner pool={pool} run={run} setRun={setRun} via="check" mode="end" allowSkip onFinish={() => writeSaved('qb-check-v1', { at: Date.now() })}>
      {({ score, total }) => {
        const areas = scoreCheck(run.ids.flatMap((id, i) => (run.ans[i] == null ? [] : [{ ch: byId.get(id)!.ch, ok: run.ans[i] === byId.get(id)!.k }])));
        const weak = areas.filter((a) => a.ok < a.n);
        return (
          <>
            <div className="total">{score} / {total}</div>
            <p>{weak.length ? <>Start with <b>{weak[0].title}</b>. The areas below are in the order to study them.</> : areas.length ? 'You got everything right. Try a full mock paper next.' : 'You did not answer any questions, so there is no result yet.'}</p>
            {areas.map((a) => (
              <section key={a.id} className="area">
                <h3>{a.title}</h3>
                <p className="small">{a.ok} of {a.n} right · {verdict(a)}</p>
                <div className="meter" aria-hidden><i style={{ width: `${(100 * a.ok) / a.n}%`, background: a.ok / a.n < 0.5 ? 'var(--bad)' : a.ok < a.n ? 'var(--gold)' : 'var(--ok)' }} /></div>
                {a.chapters.length > 0 && (
                  <ul className="todo">
                    {a.chapters.map((id) => {
                      const c = title.get(id)!;
                      return <li key={id}><span>Year {c.year}, Chapter {c.ch}: {c.title}</span> <a href={bookLink(id)}>Read</a> <Link href={`/c/${id}`}>Practise</Link></li>;
                    })}
                  </ul>
                )}
              </section>
            ))}
            <p className="small">Each area had only two or three questions, so treat this as a first guide. It gets more accurate as you practise. The questions you missed will come back in your daily ten.</p>
            <div className="act"><Link className="btn" href="/study/plan">Make my study plan</Link><button className="btn ghost" onClick={() => setRun(null)}>Take a new check</button></div>
          </>
        );
      }}
    </SetRunner>
  );
}
