'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { mcqAttempt, readSaved, saveAttempts, writeSaved } from '@/lib/store';
import type { Pool, PoolQ, Via } from '@/lib/study';

/** ans: option chosen, -1 for "I don't know", null for blank. */
export type Run = { ids: string[]; ans: (number | null)[]; checked: boolean[]; i: number; stage: 'run' | 'done'; start: number; minutes?: number; timeUp?: boolean; tag?: string };
export const newRun = (qs: PoolQ[], extra: Partial<Run> = {}): Run => ({ ids: qs.map((q) => q.id), ans: qs.map(() => null), checked: qs.map(() => false), i: 0, stage: 'run', start: Date.now(), ...extra });

/** A run that is saved on the device, so a student can leave and come back to it. `ready` is false until it has been read. */
export function useRun(key: string) {
  const [run, set] = useState<Run | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { set(readSaved<Run>(key)); setReady(true); }, [key]);
  return { run, ready, setRun: (r: Run | null) => { set(r); writeSaved(key, r); } };
}

const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * Runs a set of objective questions, one at a time. With mode "each", every answer is marked at once
 * with its worked solution; with mode "end", marking waits until the student submits.
 */
export default function SetRunner({ pool, run, setRun, via, mode, allowSkip, onFinish, children }: {
  pool: Pool; run: Run; setRun: (r: Run | null) => void; via: Via; mode: 'each' | 'end'; allowSkip?: boolean;
  onFinish?: (items: { q: PoolQ; ok: boolean; answered: boolean }[]) => void; children: (r: { score: number; total: number }) => ReactNode;
}) {
  const qs = useMemo(() => { const m = new Map(pool.q.map((q) => [q.id, q])); return run.ids.map((id) => m.get(id)); }, [pool, run.ids]);
  const [now, setNow] = useState(() => Date.now());
  const timed = run.minutes != null && run.stage === 'run';
  const left = run.minutes != null ? Math.max(0, Math.round(run.minutes * 60 - (now - run.start) / 1000)) : 0;
  useEffect(() => {
    if (!timed) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [timed]);

  const complete = qs.every(Boolean);
  const finish = (timeUp = false) => {
    if (run.stage !== 'run' || !complete) return;
    const items = qs.map((q, i) => ({ q: q!, ok: run.ans[i] === q!.k, answered: run.ans[i] != null }));
    // Blank answers say nothing about the skill, so they are not recorded. "I don't know" is.
    if (mode === 'end') saveAttempts(items.filter((x) => x.answered).map((x) => ({ id: x.q.id, a: mcqAttempt(x.q.sk, x.ok) })), via);
    onFinish?.(items);
    setRun({ ...run, stage: 'done', timeUp });
    window.scrollTo(0, 0);
  };
  useEffect(() => { if (timed && left === 0) finish(true); }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!complete) {
    // The questions were changed since this set was started, so it cannot be continued.
    return <div className="box"><p>This set has been updated since you started it.</p><button className="btn" onClick={() => setRun(null)}>Start a new one</button></div>;
  }
  const score = qs.filter((q, i) => run.ans[i] === q!.k).length;
  if (run.stage === 'done') return <>{run.timeUp && <p><strong>Time is up.</strong> Your answers were submitted.</p>}{children({ score, total: qs.length })}</>;

  const { i } = run, q = qs[i]!, chosen = run.ans[i], checked = run.checked[i], last = i === qs.length - 1;
  const answered = run.ans.filter((a) => a != null).length;
  const set = (list: (number | null)[], v: number) => list.map((x, j) => (j === i ? v : x));
  const go = (to: number) => { setRun({ ...run, i: to }); window.scrollTo(0, 0); };
  const check = () => {
    if (chosen == null || checked) return;
    saveAttempts([{ id: q.id, a: mcqAttempt(q.sk, chosen === q.k) }], via);
    setRun({ ...run, checked: run.checked.map((x, j) => j === i || x) });
  };
  const submit = () => {
    const blank = qs.length - answered;
    if (blank && !window.confirm(`You have left ${blank} question${blank > 1 ? 's' : ''} blank. Submit now?`)) return;
    finish();
  };

  return (
    <div className="run">
      <div className="timer">
        <span>Question <b>{i + 1}</b> of {qs.length}</span>
        {run.minutes != null && <strong role="timer" className={left < 60 ? 'low' : ''}>{fmt(left)}</strong>}
      </div>
      <div className="meter" aria-hidden><i style={{ width: `${(100 * (mode === 'each' ? run.checked.filter(Boolean).length : answered)) / qs.length}%` }} /></div>
      <Html className="stem" html={q.stem} />
      <div className="opts" role="radiogroup" aria-label="Options">
        {q.o.map((o, j) => {
          const cls = checked ? (j === q.k ? 'ok' : j === chosen ? 'no' : '') : j === chosen ? 'sel' : '';
          return (
            <button key={j} type="button" role="radio" aria-checked={j === chosen} className={`opt ${cls}`} disabled={checked} onClick={() => setRun({ ...run, ans: set(run.ans, j) as Run['ans'] })}>
              <b>{'ABCD'[j]}</b><span dangerouslySetInnerHTML={{ __html: o }} />
            </button>
          );
        })}
        {allowSkip && (
          <button type="button" role="radio" aria-checked={chosen === -1} className={`opt ${chosen === -1 ? 'sel' : ''}`} onClick={() => setRun({ ...run, ans: set(run.ans, -1) as Run['ans'] })}>
            <b>?</b><span>I don&apos;t know this yet</span>
          </button>
        )}
      </div>
      <div aria-live="polite">
        {checked && <div className="box"><h3>{chosen === q.k ? 'Correct' : `Not quite. The answer is ${'ABCD'[q.k]}.`}</h3><Html html={q.sol} /></div>}
      </div>
      <div className="act">
        {i > 0 && <button className="btn ghost" onClick={() => go(i - 1)}>Back</button>}
        {mode === 'each' && !checked && <button className="btn" disabled={chosen == null} onClick={check}>Check answer</button>}
        {!last && (mode === 'end' || checked) && <button className="btn" onClick={() => go(i + 1)}>{mode === 'end' && chosen == null ? 'Skip for now' : 'Next'}</button>}
        {last && mode === 'each' && checked && <button className="btn" onClick={() => finish()}>See my score</button>}
        {mode === 'end' && (last || answered === qs.length) && <button className="btn" onClick={submit}>Submit</button>}
      </div>
    </div>
  );
}

/** Every question in a finished set, with the right answer and the worked solution. */
export function Review({ pool, run }: { pool: Pool; run: Run }) {
  const m = new Map(pool.q.map((q) => [q.id, q]));
  return (
    <>
      <h3>Your answers</h3>
      <ol className="paper">
        {run.ids.map((id, i) => {
          const q = m.get(id);
          if (!q) return null;
          const a = run.ans[i], ok = a === q.k;
          return (
            <li key={id}>
              <Html html={q.stem} />
              <p className={ok ? 'good' : 'bad'}><b>{ok ? 'Correct' : a == null ? 'Not answered' : 'Not quite'}</b> · Answer {'ABCD'[q.k]}: <span dangerouslySetInnerHTML={{ __html: q.o[q.k] }} /></p>
              {!ok && a != null && a >= 0 && <p className="small">You chose {'ABCD'[a]}: <span dangerouslySetInnerHTML={{ __html: q.o[a] }} /></p>}
              <details open={!ok}><summary>Worked solution</summary><Html html={q.sol} /></details>
            </li>
          );
        })}
      </ol>
    </>
  );
}
