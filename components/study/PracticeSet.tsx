'use client';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AREAS } from '@/lib/areas';
import { RULES } from '@/lib/mock';
import { useProgress } from '@/lib/store';
import { pickSet } from '@/lib/study';
import SetRunner, { newRun, Review, useRun } from './SetRunner';
import { Choice, PoolWait, usePool } from './usePool';

/** Minutes for n questions at the pace of the real Paper 1. */
const minutesFor = (n: number) => Math.ceil((n * RULES.p1.minutes) / RULES.p1.count);

/** Practice sets of 5, 10 or 20 objective questions, by year, topic area or chapter, with an optional timer. */
export default function PracticeSet() {
  const { pool, failed } = usePool();
  const { log } = useProgress();
  const asked = useSearchParams().get('from');
  const [from, setFrom] = useState(asked ?? 'all');
  const [size, setSize] = useState(10);
  const [timed, setTimed] = useState(0);
  const { run, ready, setRun } = useRun('qb-run-set');
  if (!pool || !ready) return <PoolWait failed={failed} />;

  if (!run) {
    const area = AREAS.find((a) => a.id === from);
    const qs = pool.q.filter((q) => {
      if (area) return area.chapters.includes(q.ch);
      const y = /^y([123])$/.exec(from)?.[1];
      return y ? q.ch.startsWith(`am-y${y}-`) : from === 'all' || q.ch === from;
    });
    const n = Math.min(size, qs.length);
    return (
      <>
        <label className="pick">Questions from
          <select value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="all">All three years, mixed</option>
            {[1, 2, 3].map((y) => <option key={y} value={`y${y}`}>Year {y}, mixed</option>)}
            <optgroup label="One topic area">{AREAS.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</optgroup>
            {[1, 2, 3].map((y) => (
              <optgroup key={y} label={`One Year ${y} chapter`}>
                {pool.ch.filter((c) => c.year === y).map((c) => <option key={c.id} value={c.id}>Chapter {c.ch}: {c.title}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <Choice label="How many questions?" value={size} options={[[5, '5'], [10, '10'], [20, '20']]} onChange={setSize} />
        <Choice label="Timer" value={timed} options={[[0, 'No timer'], [1, `Timed, ${minutesFor(n)} minutes`]]} onChange={setTimed} />
        <p className="small">
          {n < size && <>There are only {qs.length} questions here so far, so this set will have {n}. </>}
          {timed ? 'You see the answers when you submit or when time runs out, as in Paper 1.' : 'Each answer is marked as you go, with its worked solution.'}
        </p>
        <button className="btn" disabled={!n} onClick={() => setRun(newRun(pickSet(qs, size, log, Date.now()), timed ? { minutes: minutesFor(n) } : {}))}>Start</button>
      </>
    );
  }
  return (
    <SetRunner pool={pool} run={run} setRun={setRun} via="set" mode={run.minutes ? 'end' : 'each'}>
      {({ score, total }) => (
        <>
          <div className="total">{score} / {total}</div>
          <div className="act"><button className="btn" onClick={() => setRun(null)}>Start another set</button></div>
          <Review pool={pool} run={run} />
        </>
      )}
    </SetRunner>
  );
}
